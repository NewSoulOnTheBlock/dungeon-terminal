import { randomUUID } from "node:crypto";
import { eq, and } from "drizzle-orm";
import { db } from "../db/client";
import {
  characters,
  characterStats,
  dungeonRuns,
  rooms,
  enemyInstances,
  combatSessions,
} from "../db/schema";
import { generateDungeon } from "@engine/dungeon/generate";
import { getEnemyDefinition } from "@engine/enemies/library";
import { getClassDefinition } from "@engine/classes";
import { proficiencyBonusForLevel } from "@engine/stats";
import type { AbilityScoreKey, AbilityScores, CharacterClass, SkillKey } from "@engine/types";

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && (err as { code: unknown }).code === "23505";
}

export type CharacterSnapshot = {
  id: string;
  userId: string;
  name: string;
  class: CharacterClass;
  species: string;
  background: string;
  feat: string;
  skillProficiencies: SkillKey[];
  level: number;
  xp: number;
  gold: number;
  abilityScores: AbilityScores;
  proficiencyBonus: number;
  savingThrowProficiencies: [AbilityScoreKey, AbilityScoreKey];
  armor: number;
  maxHp: number;
  currentHp: number;
  maxMana: number;
  currentMana: number;
};

export async function loadCharacter(characterId: string): Promise<CharacterSnapshot | null> {
  const character = await db.query.characters.findFirst({ where: eq(characters.id, characterId) });
  if (!character) return null;
  const stats = await db.query.characterStats.findFirst({ where: eq(characterStats.characterId, characterId) });
  if (!stats) return null;

  const classDef = getClassDefinition(character.class);

  return {
    id: character.id,
    userId: character.userId,
    name: character.name,
    class: character.class,
    species: character.species,
    background: character.background,
    feat: character.feat,
    skillProficiencies: character.skillProficiencies as SkillKey[],
    level: character.level,
    xp: character.xp,
    gold: character.gold,
    abilityScores: {
      strength: stats.strength,
      dexterity: stats.dexterity,
      constitution: stats.constitution,
      intelligence: stats.intelligence,
      wisdom: stats.wisdom,
      charisma: stats.charisma,
    },
    proficiencyBonus: proficiencyBonusForLevel(character.level),
    savingThrowProficiencies: classDef.savingThrowProficiencies,
    armor: stats.armor,
    maxHp: stats.maxHp,
    currentHp: stats.currentHp,
    maxMana: stats.maxMana,
    currentMana: stats.currentMana,
  };
}

export type DungeonRunRow = typeof dungeonRuns.$inferSelect;
export type RoomRow = typeof rooms.$inferSelect;
export type EnemyInstanceRow = typeof enemyInstances.$inferSelect;
export type CombatSessionRow = typeof combatSessions.$inferSelect;

// Generates and persists a fresh dungeon (rooms + their enemy spawns) for a
// character with no active run, or returns their existing one. Rooms are
// stored with jsonb `exits` keyed by the engine's local `indexInDungeon`
// rather than DB row ids — navigation resolves the target room by
// (dungeonRunId, indexInDungeon) at move time, so generation is a single
// bulk insert with no id-remapping pass.
export async function ensureActiveDungeonRun(character: CharacterSnapshot): Promise<DungeonRunRow> {
  const existing = await db.query.dungeonRuns.findFirst({
    where: and(eq(dungeonRuns.characterId, character.id), eq(dungeonRuns.status, "active")),
  });
  if (existing) return existing;

  const seed = `${character.id}-${randomUUID()}`;
  const generated = generateDungeon(seed);

  let run: DungeonRunRow;
  try {
    [run] = await db
      .insert(dungeonRuns)
      .values({ characterId: character.id, seed, status: "active", flags: {} })
      .returning();
  } catch (err) {
    // Lost a race to a concurrent call that also saw "no active run" and
    // inserted first (e.g. two WS connections opening near-simultaneously —
    // React dev-mode's double effect firing can trigger exactly this). The
    // one_active_per_character DB constraint (schema.ts) turns that into a
    // catchable unique-violation here instead of silently leaving two
    // "active" runs with divergent room state. Use the winner's run.
    if (isUniqueViolation(err)) {
      const winner = await db.query.dungeonRuns.findFirst({
        where: and(eq(dungeonRuns.characterId, character.id), eq(dungeonRuns.status, "active")),
      });
      if (winner) return winner;
    }
    throw err;
  }

  const insertedRooms = await db
    .insert(rooms)
    .values(
      generated.rooms.map((r) => ({
        dungeonRunId: run.id,
        indexInDungeon: r.indexInDungeon,
        kind: r.kind,
        description: r.description,
        exits: r.exits,
        discovered: r.discovered,
        state: r.state,
      })),
    )
    .returning();

  for (const generatedRoom of generated.rooms) {
    if (!generatedRoom.enemyType) continue;
    const roomRow = insertedRooms.find((r) => r.indexInDungeon === generatedRoom.indexInDungeon);
    if (!roomRow) continue;
    const def = getEnemyDefinition(generatedRoom.enemyType);
    await db.insert(enemyInstances).values({
      roomId: roomRow.id,
      enemyType: generatedRoom.enemyType,
      currentHp: def.maxHp,
      maxHp: def.maxHp,
      status: "alive",
    });
  }

  const entranceRoom = insertedRooms.find((r) => r.indexInDungeon === generated.entranceIndex)!;
  const [updatedRun] = await db
    .update(dungeonRuns)
    .set({ currentRoomId: entranceRoom.id })
    .where(eq(dungeonRuns.id, run.id))
    .returning();

  return updatedRun;
}

export async function getRoom(roomId: string): Promise<RoomRow | undefined> {
  return db.query.rooms.findFirst({ where: eq(rooms.id, roomId) });
}

export async function getRoomByIndex(dungeonRunId: string, indexInDungeon: number): Promise<RoomRow | undefined> {
  return db.query.rooms.findFirst({
    where: and(eq(rooms.dungeonRunId, dungeonRunId), eq(rooms.indexInDungeon, indexInDungeon)),
  });
}

export async function getRoomsForRun(dungeonRunId: string): Promise<RoomRow[]> {
  return db.query.rooms.findMany({ where: eq(rooms.dungeonRunId, dungeonRunId) });
}

export async function getEnemyInRoom(roomId: string): Promise<EnemyInstanceRow | undefined> {
  return db.query.enemyInstances.findFirst({ where: eq(enemyInstances.roomId, roomId) });
}

export async function getActiveCombat(characterId: string): Promise<CombatSessionRow | undefined> {
  return db.query.combatSessions.findFirst({
    where: and(eq(combatSessions.characterId, characterId), eq(combatSessions.status, "active")),
  });
}

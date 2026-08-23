import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { combatSessions, enemyInstances, dungeonRuns } from "../db/schema";
import { getEnemyInRoom, getActiveCombat, getRoomByIndex, type CharacterSnapshot, type DungeonRunRow, type RoomRow } from "./state";
import { resolveAbility, applyDamage, type CombatantSnapshot, type AbilityOutcome } from "@engine/combat/resolve";
import { chooseEnemyAction } from "@engine/combat/ai";
import { getEnemyDefinition } from "@engine/enemies/library";
import { getClassDefinition, getBasicAttack } from "@engine/classes";
import { abilityModifier } from "@engine/stats";
import { rollLoot } from "@engine/items/loot";
import { estimateEnemyKillSol } from "@engine/economy/reward-estimate";
import { randomInt } from "@engine/rng";
import type { AbilityDefinition, EnemyDefinition } from "@engine/types";
import { setCurrentHp, setCurrentMana, applyGold, applyXpAndMaybeLevelUp } from "./character-mutations";
import { grantRolledItemToCharacter } from "./items";
import { logRewardEvent } from "./rewards";
import { healthBar, formatAttackLine, formatSaveLine } from "./format";
import { narrateEncounterIntro, narrateVictory } from "../dm/narrate";

const rng = () => Math.random();

function characterToCombatant(character: CharacterSnapshot): CombatantSnapshot {
  return {
    name: character.name,
    abilityScores: character.abilityScores,
    armorClass: character.armor,
    proficiencyBonus: character.proficiencyBonus,
    savingThrowProficiencies: character.savingThrowProficiencies,
  };
}

function enemyToCombatant(def: EnemyDefinition): CombatantSnapshot {
  return {
    name: def.name,
    abilityScores: def.abilityScores,
    armorClass: def.armorClass,
    proficiencyBonus: def.proficiencyBonus,
    savingThrowProficiencies: def.savingThrowProficiencies,
  };
}

function formatOutcomeLines(targetName: string, result: AbilityOutcome): string[] {
  if (result.kind === "attack_roll") return formatAttackLine(targetName, result.outcome);
  return formatSaveLine(targetName, result.outcome);
}

// Called whenever the player enters a room. If it holds a living enemy and
// there's no active combat_session yet, opens one and returns the encounter
// intro text. Returns null if there's nothing to fight.
export async function maybeStartCombat(characterId: string, room: RoomRow): Promise<string[] | null> {
  const enemyInstance = await getEnemyInRoom(room.id);
  if (!enemyInstance || enemyInstance.status !== "alive") return null;

  const existingCombat = await getActiveCombat(characterId);
  if (existingCombat) return null;

  const def = getEnemyDefinition(enemyInstance.enemyType);
  await db.insert(combatSessions).values({ characterId, enemyInstanceId: enemyInstance.id, status: "active", turnNumber: 0, log: [] });

  const lines: string[] = [];
  if (def.tier === "boss") {
    lines.push(`${def.name.toUpperCase()} HAS AWAKENED`, "");
  }
  const description = await narrateEncounterIntro({
    baseDescription: def.description,
    enemyName: def.name,
    isBoss: def.tier === "boss",
  });
  lines.push(description, "", `${def.name.toUpperCase()} HP: ${enemyInstance.currentHp}/${enemyInstance.maxHp}`);
  return lines;
}

type CombatContext = {
  combat: typeof combatSessions.$inferSelect;
  enemyInstance: typeof enemyInstances.$inferSelect;
};

async function getCombatContext(characterId: string): Promise<CombatContext | null> {
  const combat = await getActiveCombat(characterId);
  if (!combat) return null;
  const enemyInstance = await db.query.enemyInstances.findFirst({ where: eq(enemyInstances.id, combat.enemyInstanceId) });
  if (!enemyInstance) return null;
  return { combat, enemyInstance };
}

async function grantVictoryRewards(character: CharacterSnapshot, enemyKey: string): Promise<string[]> {
  const def = getEnemyDefinition(enemyKey);
  const lines: string[] = ["", `${def.name.toUpperCase()} DEFEATED.`];

  const victoryFlavor = await narrateVictory({ enemyName: def.name, isBoss: def.tier === "boss" });
  if (victoryFlavor) lines.push(victoryFlavor);

  lines.push("", `XP +${def.xpValue}`);

  const gold = randomInt(rng, def.goldMin, def.goldMax);
  if (gold > 0) {
    lines.push(`GOLD +${gold}`);
    await applyGold(character.id, character.gold, gold);
  }

  const levelResult = await applyXpAndMaybeLevelUp(character, def.xpValue);
  if (levelResult.levelsGained > 0) {
    lines.push("", `YOU REACHED LEVEL ${levelResult.newLevel}.`, "Your wounds close. You feel stronger.");
  }

  // Loot doesn't drop every kill — common enemies rarely carry anything worth
  // taking; rarer tiers are worth fighting specifically for.
  const dropChance: Record<string, number> = { common: 0.15, uncommon: 0.3, rare: 0.5, elite: 0.7, boss: 1 };
  if (rng() < (dropChance[def.tier] ?? 0.2)) {
    const item = rollLoot(def.lootTable, def.name, rng);
    await grantRolledItemToCharacter(character.id, item);
    lines.push("", "LOOT:", item.name);
  }

  const solEstimate = estimateEnemyKillSol(def.tier);
  const source = def.tier === "boss" ? "boss_kill" : "enemy_kill";
  await logRewardEvent(character.id, source, def.key, def.xpValue, gold, solEstimate);
  if (solEstimate > 0) {
    lines.push("", `ESTIMATED REWARD: ${solEstimate} SOL`, "REWARD STATUS: PENDING");
  }

  return lines;
}

async function endCombatDefeat(character: CharacterSnapshot, run: DungeonRunRow): Promise<string[]> {
  const entrance = await getRoomByIndex(run.id, 0);

  await setCurrentHp(character.id, 1);
  if (entrance) {
    await db.update(dungeonRuns).set({ currentRoomId: entrance.id }).where(eq(dungeonRuns.id, run.id));
  }

  // Without this, the combat_session stays "active" after the player is
  // relocated to the entrance, letting them keep fighting the same enemy
  // instance from a different room on their next command.
  const activeCombat = await getActiveCombat(character.id);
  if (activeCombat) {
    await db.update(combatSessions).set({ status: "lost", endedAt: new Date() }).where(eq(combatSessions.id, activeCombat.id));
  }

  return [
    "",
    "Everything goes dark.",
    "",
    "You wake up back at the entrance, alive by a margin you don't want to think about.",
  ];
}

// A single combat command resolves the player's action AND, if the enemy
// survives, its retaliation — one full round per command, matching the
// back-and-forth of the spec's example combat log rather than a separate
// "enemy's turn" step the player has to wait through.
async function resolveEnemyRetaliation(
  character: CharacterSnapshot,
  run: DungeonRunRow,
  enemyInstance: typeof enemyInstances.$inferSelect,
  defending: boolean,
): Promise<{ lines: string[]; characterDefeated: boolean }> {
  const def = getEnemyDefinition(enemyInstance.enemyType);
  const action = chooseEnemyAction(def, enemyInstance.currentHp, rng);
  const enemyCombatant = enemyToCombatant(def);
  const playerCombatant = characterToCombatant(character);

  const result = resolveAbility(enemyCombatant, playerCombatant, action.ability, rng);
  const lines: string[] = [];
  if (action.enraged) lines.push(`${def.name} is enraged.`);
  lines.push(`${def.name} uses ${action.ability.name}.`, ...formatOutcomeLines(character.name, result));

  let damage = result.outcome.damage;
  if (defending && damage > 0) {
    damage = Math.round(damage * 0.5);
    lines.push("Your guard softens the blow.");
  }

  const newHp = applyDamage(character.currentHp, damage);
  await setCurrentHp(character.id, newHp);

  if (newHp <= 0) {
    lines.push(...(await endCombatDefeat(character, run)));
    return { lines, characterDefeated: true };
  }

  return { lines, characterDefeated: false };
}

async function resolvePlayerAction(
  character: CharacterSnapshot,
  run: DungeonRunRow,
  room: RoomRow,
  abilityKey: "basic_attack" | "class_ability",
  defending: boolean,
): Promise<string[]> {
  const context = await getCombatContext(character.id);
  if (!context) return ["There's nothing to fight here."];
  const { combat, enemyInstance } = context;

  const def = getEnemyDefinition(enemyInstance.enemyType);
  const classDef = getClassDefinition(character.class);
  const ability: AbilityDefinition = abilityKey === "class_ability" ? classDef.ability : getBasicAttack(classDef);

  if (ability.manaCost > character.currentMana) {
    return [`You don't have enough mana for ${ability.name}.`];
  }

  const playerCombatant = characterToCombatant(character);
  const enemyCombatant = enemyToCombatant(def);

  const rerollForHigher = character.feat === "savage_attacker" && ability.mode === "attack_roll";
  const result = resolveAbility(playerCombatant, enemyCombatant, ability, rng, rerollForHigher);
  const lines: string[] = [`You use ${ability.name}.`, ...formatOutcomeLines(def.name, result)];

  if (ability.manaCost > 0) {
    await setCurrentMana(character.id, character.currentMana - ability.manaCost);
  }

  const newEnemyHp = applyDamage(enemyInstance.currentHp, result.outcome.damage);
  await db.update(enemyInstances).set({ currentHp: newEnemyHp }).where(eq(enemyInstances.id, enemyInstance.id));
  await db.update(combatSessions).set({ turnNumber: combat.turnNumber + 1 }).where(eq(combatSessions.id, combat.id));

  if (newEnemyHp <= 0) {
    await db.update(enemyInstances).set({ status: "defeated" }).where(eq(enemyInstances.id, enemyInstance.id));
    await db.update(combatSessions).set({ status: "won", endedAt: new Date() }).where(eq(combatSessions.id, combat.id));

    if (def.tier === "boss") {
      await db.update(dungeonRuns).set({ status: "completed" }).where(eq(dungeonRuns.id, run.id));
      lines.push(...(await grantVictoryRewards(character, def.key)));
      lines.push("", "The dungeon exhales. Somewhere below, another one is already forming.");
    } else {
      lines.push(...(await grantVictoryRewards(character, def.key)));
    }
    return lines;
  }

  lines.push("", `${def.name.toUpperCase()}`, healthBar(newEnemyHp, enemyInstance.maxHp) + ` HP: ${newEnemyHp}/${enemyInstance.maxHp}`);

  const retaliation = await resolveEnemyRetaliation(character, run, { ...enemyInstance, currentHp: newEnemyHp }, defending);
  lines.push("", ...retaliation.lines);

  return lines;
}

export async function handleAttack(character: CharacterSnapshot, run: DungeonRunRow, room: RoomRow): Promise<string[]> {
  const context = await getCombatContext(character.id);
  if (!context) return ["There's nothing here to attack."];
  return resolvePlayerAction(character, run, room, "basic_attack", false);
}

export async function handleDefend(character: CharacterSnapshot, run: DungeonRunRow, room: RoomRow): Promise<string[]> {
  const context = await getCombatContext(character.id);
  if (!context) return ["There's nothing to defend against right now."];

  const { enemyInstance } = context;
  const lines = ["You raise your guard."];
  const retaliation = await resolveEnemyRetaliation(character, run, enemyInstance, true);
  lines.push(...retaliation.lines);
  return lines;
}

export async function handleCast(character: CharacterSnapshot, run: DungeonRunRow, room: RoomRow, target: string): Promise<string[]> {
  const context = await getCombatContext(character.id);
  if (!context) return ["There's nothing to cast that at."];

  const classDef = getClassDefinition(character.class);
  if (!classDef.ability.name.toLowerCase().includes(target.toLowerCase()) && target.length > 0) {
    return [`You don't know a spell called "${target}".`];
  }

  return resolvePlayerAction(character, run, room, "class_ability", false);
}

export async function handleFlee(character: CharacterSnapshot, run: DungeonRunRow, room: RoomRow): Promise<string[]> {
  const context = await getCombatContext(character.id);
  if (!context) return ["There's nothing to flee from."];
  const { combat, enemyInstance } = context;

  const def = getEnemyDefinition(enemyInstance.enemyType);
  const playerDexMod = abilityModifier(character.abilityScores.dexterity);
  const enemyDexMod = abilityModifier(def.abilityScores.dexterity);
  const escapeChance = 0.5 + (playerDexMod - enemyDexMod) * 0.05;
  const success = rng() < Math.max(0.1, Math.min(0.9, escapeChance));

  if (success) {
    await db.update(combatSessions).set({ status: "fled", endedAt: new Date() }).where(eq(combatSessions.id, combat.id));
    return ["You break away and put distance between yourself and the fight."];
  }

  const lines = ["You try to flee, but there's no opening."];
  const retaliation = await resolveEnemyRetaliation(character, run, enemyInstance, false);
  lines.push(...retaliation.lines);
  return lines;
}

import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { characters, characterStats } from "../db/schema";
import { applyXp, computeMaxHp, computeMaxMana } from "@engine/stats";
import { getClassDefinition } from "@engine/classes";
import { getSpecies } from "@engine/species";
import type { CharacterSnapshot } from "./state";

export async function setCurrentHp(characterId: string, hp: number): Promise<void> {
  await db.update(characterStats).set({ currentHp: Math.max(0, hp) }).where(eq(characterStats.characterId, characterId));
}

export async function setCurrentMana(characterId: string, mana: number): Promise<void> {
  await db.update(characterStats).set({ currentMana: Math.max(0, mana) }).where(eq(characterStats.characterId, characterId));
}

export async function applyGold(characterId: string, currentGold: number, delta: number): Promise<void> {
  await db.update(characters).set({ gold: Math.max(0, currentGold + delta) }).where(eq(characters.id, characterId));
}

export type XpApplicationResult = {
  levelsGained: number;
  newLevel: number;
};

// Applies XP, and on level-up recomputes HP/mana for the new level and
// fully heals — matches the classic "ding" moment where a level-up resets
// you to full rather than leaving you at whatever HP you happened to have
// mid-fight. Ability scores do NOT change on level-up (real 5e rule — only
// Ability Score Improvement feats change them, not implemented as a
// level-up flow yet), so only derived HP/mana are recomputed here.
export async function applyXpAndMaybeLevelUp(character: CharacterSnapshot, xpAwarded: number): Promise<XpApplicationResult> {
  const { level, xp, levelsGained } = applyXp(character.level, character.xp, xpAwarded);

  if (levelsGained === 0) {
    await db.update(characters).set({ xp }).where(eq(characters.id, character.id));
    return { levelsGained: 0, newLevel: character.level };
  }

  const classDef = getClassDefinition(character.class);
  const species = getSpecies(character.species);

  const maxHp = computeMaxHp(classDef, level, character.abilityScores.constitution)
    + (species.hpBonusAtCreation ?? 0)
    + (species.hpBonusPerLevel ?? 0) * (level - 1);
  const maxMana = computeMaxMana(classDef, level, character.abilityScores[classDef.primaryAbility[0]]);

  await db.update(characters).set({ level, xp }).where(eq(characters.id, character.id));
  await db
    .update(characterStats)
    .set({ maxHp, currentHp: maxHp, maxMana, currentMana: maxMana })
    .where(eq(characterStats.characterId, character.id));

  return { levelsGained, newLevel: level };
}

import type { ClassDefinition } from "./types";

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;

// Real 5e Character Advancement table (SRD). Index i = the cumulative XP
// needed to be level i+1. Total XP is tracked cumulatively (not "XP within
// the current level") — level is always derived from it, matching how 5e
// actually tracks XP.
export const XP_THRESHOLDS = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
  85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];

export function levelForTotalXp(totalXp: number): number {
  let level = 1;
  for (let i = 0; i < XP_THRESHOLDS.length; i++) {
    if (totalXp >= XP_THRESHOLDS[i]) level = i + 1;
    else break;
  }
  return level;
}

export function xpForNextLevel(currentLevel: number): number | null {
  if (currentLevel >= XP_THRESHOLDS.length) return null; // level 20 is the cap
  return XP_THRESHOLDS[currentLevel];
}

// +2 at levels 1-4, +3 at 5-8, +4 at 9-12, +5 at 13-16, +6 at 17-20 — the
// real SRD Proficiency Bonus progression.
export function proficiencyBonusForLevel(level: number): number {
  return 2 + Math.floor((level - 1) / 4);
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function applyXp(
  currentLevel: number,
  currentTotalXp: number,
  xpAwarded: number,
): { level: number; xp: number; levelsGained: number } {
  const xp = currentTotalXp + xpAwarded;
  const level = levelForTotalXp(xp);
  return { level, xp, levelsGained: level - currentLevel };
}

// Level 1 HP = max hit die + CON modifier. Each level after that adds the
// class's fixed (average) hit die value + CON modifier — the SRD's "Fixed
// Hit Points by Class" rule, used instead of rolling for determinism.
export function computeMaxHp(classDef: ClassDefinition, level: number, constitutionScore: number): number {
  const conMod = abilityModifier(constitutionScore);
  const level1Hp = classDef.hitDie + conMod;
  const additionalLevels = level - 1;
  return level1Hp + additionalLevels * (classDef.fixedHpPerLevel + conMod);
}

// Not a real 5e resource (5e uses discrete spell slots) — kept as this
// game's existing simplified mana pool, now driven by a real ability score.
// Classes with no spellcasting-adjacent ability (Warrior, Rogue) have all
// three mana constants at 0, so this always returns 0 for them.
export function computeMaxMana(classDef: ClassDefinition, level: number, primaryAbilityScore: number): number {
  if (classDef.manaBase === 0 && classDef.manaPerAbility === 0 && classDef.manaGrowthPerLevel === 0) return 0;
  const mod = abilityModifier(primaryAbilityScore);
  return classDef.manaBase + mod * classDef.manaPerAbility + (level - 1) * classDef.manaGrowthPerLevel;
}

import { describe, it, expect } from "vitest";
import { abilityModifier, proficiencyBonusForLevel, levelForTotalXp, xpForNextLevel, applyXp, computeMaxHp, computeMaxMana, XP_THRESHOLDS } from "./stats";
import { getClassDefinition } from "./classes";

describe("abilityModifier", () => {
  it("matches the standard 5e modifier table", () => {
    expect(abilityModifier(10)).toBe(0);
    expect(abilityModifier(11)).toBe(0);
    expect(abilityModifier(8)).toBe(-1);
    expect(abilityModifier(15)).toBe(2);
    expect(abilityModifier(20)).toBe(5);
  });
});

describe("proficiencyBonusForLevel", () => {
  it("follows the real SRD Character Advancement table", () => {
    expect(proficiencyBonusForLevel(1)).toBe(2);
    expect(proficiencyBonusForLevel(4)).toBe(2);
    expect(proficiencyBonusForLevel(5)).toBe(3);
    expect(proficiencyBonusForLevel(8)).toBe(3);
    expect(proficiencyBonusForLevel(9)).toBe(4);
    expect(proficiencyBonusForLevel(17)).toBe(6);
    expect(proficiencyBonusForLevel(20)).toBe(6);
  });
});

describe("levelForTotalXp", () => {
  it("returns level 1 below the level 2 threshold", () => {
    expect(levelForTotalXp(0)).toBe(1);
    expect(levelForTotalXp(299)).toBe(1);
  });

  it("returns the correct level at and above a threshold", () => {
    expect(levelForTotalXp(300)).toBe(2);
    expect(levelForTotalXp(6500)).toBe(5);
  });
});

describe("applyXp", () => {
  it("does not level up when total XP is short of the next threshold", () => {
    const result = applyXp(1, 0, 100);
    expect(result.level).toBe(1);
    expect(result.levelsGained).toBe(0);
    expect(result.xp).toBe(100);
  });

  it("levels up when total XP crosses a threshold", () => {
    const result = applyXp(1, 0, 300);
    expect(result.level).toBe(2);
    expect(result.levelsGained).toBe(1);
    expect(result.xp).toBe(300);
  });

  it("can cross multiple level thresholds from a single large XP award", () => {
    const result = applyXp(1, 0, XP_THRESHOLDS[3] + 5); // enough for level 4
    expect(result.level).toBe(4);
    expect(result.levelsGained).toBe(3);
  });
});

describe("xpForNextLevel", () => {
  it("returns null at the level cap", () => {
    expect(xpForNextLevel(20)).toBeNull();
  });

  it("returns the next threshold otherwise", () => {
    expect(xpForNextLevel(1)).toBe(300);
  });
});

describe("computeMaxHp", () => {
  it("level 1 HP is hit die max plus CON modifier", () => {
    const fighter = getClassDefinition("warrior");
    const hp = computeMaxHp(fighter, 1, 14); // CON 14 -> +2 mod
    expect(hp).toBe(fighter.hitDie + 2);
  });

  it("each additional level adds the fixed per-level value plus CON modifier", () => {
    const fighter = getClassDefinition("warrior");
    const level1 = computeMaxHp(fighter, 1, 14);
    const level2 = computeMaxHp(fighter, 2, 14);
    expect(level2).toBe(level1 + fighter.fixedHpPerLevel + 2);
  });
});

describe("computeMaxMana", () => {
  it("is always 0 for classes with no mana scaling (Warrior)", () => {
    const fighter = getClassDefinition("warrior");
    expect(computeMaxMana(fighter, 5, 18)).toBe(0);
  });

  it("scales with the primary ability modifier for casters (Mage)", () => {
    const wizard = getClassDefinition("mage");
    const lowInt = computeMaxMana(wizard, 1, 10);
    const highInt = computeMaxMana(wizard, 1, 18);
    expect(highInt).toBeGreaterThan(lowInt);
  });
});

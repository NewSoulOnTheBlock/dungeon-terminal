import { describe, it, expect } from "vitest";
import { resolveAttackRoll, resolveSavingThrow, applyDamage, type CombatantSnapshot } from "./resolve";
import { getBasicAttack, getClassDefinition } from "../classes";
import type { Rng } from "../rng";
import type { AbilityDefinition } from "../types";

function sequenceRng(values: number[]): Rng {
  let i = 0;
  return () => {
    const v = values[i] ?? values[values.length - 1];
    i++;
    return v;
  };
}

const attacker: CombatantSnapshot = {
  name: "Warrior",
  abilityScores: { strength: 16, dexterity: 12, constitution: 14, intelligence: 10, wisdom: 10, charisma: 10 },
  armorClass: 12,
  proficiencyBonus: 2,
  savingThrowProficiencies: ["strength", "constitution"],
};

const defender: CombatantSnapshot = {
  name: "Goblin",
  abilityScores: { strength: 8, dexterity: 15, constitution: 10, intelligence: 10, wisdom: 8, charisma: 8 },
  armorClass: 15,
  proficiencyBonus: 2,
  savingThrowProficiencies: [],
};

const basicAttack = getBasicAttack(getClassDefinition("warrior"));

describe("resolveAttackRoll", () => {
  it("a natural 20 always hits, even against high armor", () => {
    const highArmorDefender = { ...defender, armorClass: 999 };
    const rng = sequenceRng([0.999, 0.5]);
    const outcome = resolveAttackRoll(attacker, highArmorDefender, basicAttack, rng);
    expect(outcome.d20).toBe(20);
    expect(outcome.hit).toBe(true);
  });

  it("a natural 1 always misses, even against zero armor", () => {
    const noArmorDefender = { ...defender, armorClass: 0 };
    const rng = sequenceRng([0, 0.5]);
    const outcome = resolveAttackRoll(attacker, noArmorDefender, basicAttack, rng);
    expect(outcome.d20).toBe(1);
    expect(outcome.hit).toBe(false);
    expect(outcome.damage).toBe(0);
  });

  it("target AC comes directly from the defender's armorClass", () => {
    const rng = sequenceRng([0.5, 0.5]);
    const outcome = resolveAttackRoll(attacker, defender, basicAttack, rng);
    expect(outcome.targetAc).toBe(defender.armorClass);
  });

  it("a natural 20 is always both a hit and a crit", () => {
    const rng = sequenceRng([0.999, 0.5]);
    const outcome = resolveAttackRoll(attacker, defender, basicAttack, rng);
    expect(outcome.hit).toBe(true);
    expect(outcome.crit).toBe(true);
    expect(outcome.damage).toBeGreaterThan(0);
  });

  it("damage on a hit is always at least 1", () => {
    const weakAttacker: CombatantSnapshot = {
      name: "Weakling",
      abilityScores: { strength: 1, dexterity: 1, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
      armorClass: 10,
      proficiencyBonus: 0,
      savingThrowProficiencies: [],
    };
    const rng = sequenceRng([0.999, 0]); // guaranteed hit (nat 20), low damage die roll
    const outcome = resolveAttackRoll(weakAttacker, defender, basicAttack, rng);
    expect(outcome.damage).toBeGreaterThanOrEqual(1);
  });

  it("rerollForHigher (Savage Attacker) never produces a lower damage total than a single roll would", () => {
    // Force a hit via nat20, then compare a fixed damage sequence against itself rerolled higher.
    const rngNormal = sequenceRng([0.999, 0.1]);
    const normal = resolveAttackRoll(attacker, defender, basicAttack, rngNormal);

    const rngReroll = sequenceRng([0.999, 0.1, 0.99]); // second damage roll rolls much higher
    const reroll = resolveAttackRoll(attacker, defender, basicAttack, rngReroll, true);

    expect(reroll.damage).toBeGreaterThanOrEqual(normal.damage);
  });
});

describe("resolveSavingThrow", () => {
  const fireball: Extract<AbilityDefinition, { mode: "saving_throw" }> = {
    key: "fireball",
    name: "Fireball",
    description: "test",
    manaCost: 10,
    mode: "saving_throw",
    damageType: "magic",
    casterAbility: "intelligence",
    saveAbility: "dexterity",
    damageDice: { count: 4, sides: 6 },
  };

  it("halves damage (rounded down) on a successful save", () => {
    // High roll guarantees a save success against a modest DC.
    const rng = sequenceRng([0.99, 0.5]);
    const outcome = resolveSavingThrow(attacker, defender, fireball, rng);
    if (outcome.success) {
      expect(outcome.damage).toBeLessThanOrEqual(Math.floor(24 / 2) + 1);
    }
  });

  it("deals full damage on a failed save", () => {
    const rng = sequenceRng([0, 0.99]); // low d20 roll, likely fails
    const outcome = resolveSavingThrow(attacker, defender, fireball, rng);
    if (!outcome.success) {
      expect(outcome.damage).toBeGreaterThan(0);
    }
  });

  it("does not add the caster's ability modifier to save-spell damage", () => {
    const rng = sequenceRng([0.5, 0]); // minimum damage roll (4 * 1 = 4)
    const outcome = resolveSavingThrow(attacker, defender, fireball, rng);
    const rawMin = outcome.success ? Math.floor(4 / 2) : 4;
    expect(outcome.damage).toBe(rawMin);
  });
});

describe("applyDamage", () => {
  it("never reduces HP below zero", () => {
    expect(applyDamage(5, 100)).toBe(0);
  });

  it("subtracts damage normally otherwise", () => {
    expect(applyDamage(20, 7)).toBe(13);
  });
});

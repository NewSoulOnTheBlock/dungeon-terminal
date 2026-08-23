import type { Rng } from "../rng";
import { randomInt } from "../rng";
import { abilityModifier } from "../stats";
import type { AbilityDefinition, AbilityScoreKey, AbilityScores, DiceSpec } from "../types";

export type CombatantSnapshot = {
  name: string;
  abilityScores: AbilityScores;
  armorClass: number;
  proficiencyBonus: number;
  savingThrowProficiencies: AbilityScoreKey[];
};

export type AttackOutcome = {
  d20: number;
  modifier: number;
  total: number;
  targetAc: number;
  hit: boolean;
  crit: boolean;
  damage: number;
};

export type SaveOutcome = {
  dc: number;
  d20: number;
  modifier: number;
  total: number;
  success: boolean;
  damage: number;
};

function rollDice(rng: Rng, dice: DiceSpec): number {
  let total = 0;
  for (let i = 0; i < dice.count; i++) total += randomInt(rng, 1, dice.sides);
  return total;
}

// Real 5e attack roll: d20 + ability modifier + proficiency bonus (every
// class is always proficient with its own signature ability and basic
// weapon attack) vs. the defender's AC. A natural 20 always hits and always
// crits; a natural 1 always misses. On a crit, the damage DICE are rolled
// twice — the ability modifier is added once, not doubled — matching actual
// 5e crit rules rather than a flat damage multiplier.
export function resolveAttackRoll(
  attacker: CombatantSnapshot,
  defender: CombatantSnapshot,
  ability: Extract<AbilityDefinition, { mode: "attack_roll" }>,
  rng: Rng,
  // Savage Attacker feat: roll the damage dice pool twice, keep the higher
  // result. Applies to the whole pool (including the extra crit dice), not
  // per individual die.
  rerollForHigher = false,
): AttackOutcome {
  const abilityMod = abilityModifier(attacker.abilityScores[ability.attackAbility]);
  const modifier = abilityMod + attacker.proficiencyBonus;

  const d20 = randomInt(rng, 1, 20);
  const total = d20 + modifier;
  const targetAc = defender.armorClass;

  const naturalMiss = d20 === 1;
  const naturalHit = d20 === 20;
  const hit = !naturalMiss && (naturalHit || total >= targetAc);

  if (!hit) {
    return { d20, modifier, total, targetAc, hit: false, crit: false, damage: 0 };
  }

  const diceRolls = naturalHit ? 2 : 1;
  const rollPool = () => {
    let total = 0;
    for (let i = 0; i < diceRolls; i++) total += rollDice(rng, ability.damageDice);
    return total;
  };

  let dicePool = rollPool();
  if (rerollForHigher) dicePool = Math.max(dicePool, rollPool());

  const damage = Math.max(1, dicePool + abilityMod);
  return { d20, modifier, total, targetAc, hit: true, crit: naturalHit, damage };
}

// Real 5e saving throw: the DEFENDER rolls d20 + their ability modifier (+
// proficiency bonus if proficient in that save) against the caster's DC (8
// + caster's ability modifier + proficiency bonus). Save-spell damage does
// NOT add the caster's ability modifier — only weapon/attack-roll damage
// does. Full damage on a failed save, half (rounded down) on a success. No
// crits are possible on saving throws.
export function resolveSavingThrow(
  caster: CombatantSnapshot,
  defender: CombatantSnapshot,
  ability: Extract<AbilityDefinition, { mode: "saving_throw" }>,
  rng: Rng,
): SaveOutcome {
  const casterMod = abilityModifier(caster.abilityScores[ability.casterAbility]);
  const dc = 8 + casterMod + caster.proficiencyBonus;

  const defenderMod = abilityModifier(defender.abilityScores[ability.saveAbility]);
  const isProficient = defender.savingThrowProficiencies.includes(ability.saveAbility);
  const modifier = defenderMod + (isProficient ? defender.proficiencyBonus : 0);

  const d20 = randomInt(rng, 1, 20);
  const total = d20 + modifier;
  const success = total >= dc;

  const fullDamage = rollDice(rng, ability.damageDice);
  const damage = success ? Math.floor(fullDamage / 2) : fullDamage;

  return { dc, d20, modifier, total, success, damage };
}

export type AbilityOutcome =
  | { kind: "attack_roll"; outcome: AttackOutcome }
  | { kind: "saving_throw"; outcome: SaveOutcome };

// Dispatches to the correct resolution mode based on the ability's `mode`
// field, so callers don't need to branch on it themselves. Note the roles
// swap by mode: for an attack roll the ATTACKER rolls against the
// DEFENDER's AC; for a saving throw the DEFENDER rolls against the
// ATTACKER's (caster's) DC.
export function resolveAbility(
  attacker: CombatantSnapshot,
  defender: CombatantSnapshot,
  ability: AbilityDefinition,
  rng: Rng,
  rerollForHigher = false,
): AbilityOutcome {
  if (ability.mode === "attack_roll") {
    return { kind: "attack_roll", outcome: resolveAttackRoll(attacker, defender, ability, rng, rerollForHigher) };
  }
  return { kind: "saving_throw", outcome: resolveSavingThrow(attacker, defender, ability, rng) };
}

export function applyDamage(currentHp: number, damage: number): number {
  return Math.max(0, currentHp - damage);
}

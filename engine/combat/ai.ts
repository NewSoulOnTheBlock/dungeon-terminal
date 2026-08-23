import type { Rng } from "../rng";
import type { AbilityDefinition, EnemyDefinition } from "../types";

export const ENRAGE_HP_THRESHOLD = 0.5;
export const ENRAGE_USE_CHANCE_BONUS = 0.25;
export const ENRAGE_BONUS_DAMAGE_DICE = 1;

// A generic claw/bite/weapon swing for any enemy without a special ability,
// or when their special ability doesn't trigger this turn. Strength-based,
// since most of the bestiary are melee brutes.
export const ENEMY_BASIC_ATTACK: Extract<AbilityDefinition, { mode: "attack_roll" }> = {
  key: "basic_attack",
  name: "Attack",
  description: "A straightforward strike.",
  manaCost: 0,
  mode: "attack_roll",
  damageType: "physical",
  attackAbility: "strength",
  damageDice: { count: 1, sides: 6 },
};

export type EnemyAction = {
  ability: AbilityDefinition;
  enraged: boolean;
};

// Simple per-turn AI: an enemy with a special ability rolls to use it each
// turn, falling back to a basic attack otherwise. Below half HP, any enemy
// with an ability "enrages" — its ability becomes more likely and hits
// harder. This is the MVP's stand-in for boss phases: the Lich King enrages
// like everything else, just with a much bigger ability to enrage into.
export function chooseEnemyAction(enemy: EnemyDefinition, currentHp: number, rng: Rng): EnemyAction {
  const hpRatio = currentHp / enemy.maxHp;
  const enraged = hpRatio <= ENRAGE_HP_THRESHOLD;

  if (!enemy.ability) {
    return { ability: ENEMY_BASIC_ATTACK, enraged };
  }

  const useChance = enraged ? enemy.ability.useChance + ENRAGE_USE_CHANCE_BONUS : enemy.ability.useChance;

  if (rng() >= useChance) {
    return { ability: ENEMY_BASIC_ATTACK, enraged };
  }

  if (!enraged) {
    return { ability: enemy.ability, enraged };
  }

  return {
    ability: {
      ...enemy.ability,
      damageDice: { count: enemy.ability.damageDice.count + ENRAGE_BONUS_DAMAGE_DICE, sides: enemy.ability.damageDice.sides },
    },
    enraged,
  };
}

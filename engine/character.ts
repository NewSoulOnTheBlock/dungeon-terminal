import { computeMaxHp, computeMaxMana, abilityModifier } from "./stats";
import { getClassDefinition } from "./classes";
import { getSpecies } from "./species";
import type { AbilityScores, CharacterClass, SkillKey } from "./types";

export type NewCharacterInput = {
  name: string;
  class: CharacterClass;
  speciesKey: string;
  backgroundKey: string;
  abilityScores: AbilityScores; // final scores, after background's ability bonus is applied
  skillProficiencies: SkillKey[]; // final combined list: class choices + background's fixed 2 + species bonus + Skilled feat's 3, if chosen
  featKey: string;
};

export type NewCharacterState = {
  name: string;
  class: CharacterClass;
  species: string;
  background: string;
  level: number;
  xp: number;
  gold: number;
  abilityScores: AbilityScores;
  skillProficiencies: SkillKey[];
  feat: string;
  armor: number;
  maxHp: number;
  currentHp: number;
  maxMana: number;
  currentMana: number;
};

export function createNewCharacter(input: NewCharacterInput): NewCharacterState {
  const classDef = getClassDefinition(input.class);
  const species = getSpecies(input.speciesKey);

  const maxHp = computeMaxHp(classDef, 1, input.abilityScores.constitution) + (species.hpBonusAtCreation ?? 0);
  const maxMana = computeMaxMana(classDef, 1, input.abilityScores[classDef.primaryAbility[0]]);

  // Base (unarmored) AC. Equipping armor adds its flat bonus on top — see
  // recomputeEquipmentBonuses in server/game/character-actions.ts. The
  // Defense feat's +1 only applies while armor is worn, so it's applied
  // there too, not at creation.
  const armor = 10 + abilityModifier(input.abilityScores.dexterity);

  return {
    name: input.name,
    class: input.class,
    species: input.speciesKey,
    background: input.backgroundKey,
    level: 1,
    xp: 0,
    gold: 0,
    abilityScores: input.abilityScores,
    skillProficiencies: input.skillProficiencies,
    feat: input.featKey,
    armor,
    maxHp,
    currentHp: maxHp,
    maxMana,
    currentMana: maxMana,
  };
}

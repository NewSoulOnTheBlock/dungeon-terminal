import type { ClassDefinition, CharacterClass, AbilityDefinition } from "./types";

// Real SRD class data (Fighter/Rogue/Wizard) mapped onto this game's three
// playable classes. Hit die, saving throw proficiencies, and skill choice
// lists are the authentic SRD values. Multiclassing, subclasses, and the
// full class feature progression (Weapon Mastery, Extra Attack, spell
// slots, etc.) are out of scope — this ports the character-build math
// (ability scores, proficiency bonus, AC, attack rolls) plus one signature
// ability per class, not the entire class feature tree.
export const CLASS_DEFINITIONS: Record<CharacterClass, ClassDefinition> = {
  warrior: {
    class: "warrior",
    displayName: "Warrior",
    fiveEName: "Fighter",
    description: "A wall of steel and scar tissue. Strong in melee, nearly deaf to magic.",
    primaryAbility: ["strength", "dexterity"],
    hitDie: 10,
    fixedHpPerLevel: 6,
    savingThrowProficiencies: ["strength", "constitution"],
    skillChoiceCount: 2,
    skillChoiceOptions: ["acrobatics", "animal_handling", "athletics", "history", "insight", "intimidation", "persuasion", "perception", "survival"],
    manaBase: 0,
    manaPerAbility: 0,
    manaGrowthPerLevel: 0,
    ability: {
      key: "power_attack",
      name: "Power Attack",
      description: "A heavy, committed swing with your weapon.",
      manaCost: 0,
      mode: "attack_roll",
      damageType: "physical",
      attackAbility: "strength",
      damageDice: { count: 2, sides: 6 },
    },
  },
  mage: {
    class: "mage",
    displayName: "Mage",
    fiveEName: "Wizard",
    description: "Reads the dark the way other people read a room. Frail. Dangerous.",
    primaryAbility: ["intelligence"],
    hitDie: 6,
    fixedHpPerLevel: 4,
    savingThrowProficiencies: ["intelligence", "wisdom"],
    skillChoiceCount: 2,
    skillChoiceOptions: ["arcana", "history", "insight", "investigation", "medicine", "nature", "religion"],
    manaBase: 10,
    manaPerAbility: 2,
    manaGrowthPerLevel: 4,
    ability: {
      key: "fireball",
      name: "Fireball",
      description: "A bright streak flashes out and blossoms into a fiery explosion. Targets a Dexterity save, not an attack roll — even a successful save takes half.",
      manaCost: 10,
      mode: "saving_throw",
      damageType: "magic",
      casterAbility: "intelligence",
      saveAbility: "dexterity",
      damageDice: { count: 4, sides: 6 },
    },
  },
  rogue: {
    class: "rogue",
    displayName: "Rogue",
    fiveEName: "Rogue",
    description: "Nobody hears a rogue coming. Least of all the dead.",
    primaryAbility: ["dexterity"],
    hitDie: 8,
    fixedHpPerLevel: 5,
    savingThrowProficiencies: ["dexterity", "intelligence"],
    skillChoiceCount: 4,
    skillChoiceOptions: ["acrobatics", "athletics", "deception", "insight", "intimidation", "investigation", "perception", "persuasion", "sleight_of_hand", "stealth"],
    manaBase: 0,
    manaPerAbility: 0,
    manaGrowthPerLevel: 0,
    ability: {
      key: "sneak_attack",
      name: "Sneak Attack",
      description: "Finds the gap between the ribs, the way only a rogue can.",
      manaCost: 0,
      mode: "attack_roll",
      damageType: "physical",
      attackAbility: "dexterity",
      damageDice: { count: 2, sides: 6 },
    },
  },
};

export function getClassDefinition(cls: CharacterClass): ClassDefinition {
  return CLASS_DEFINITIONS[cls];
}

// A basic weapon attack, available to every class regardless of their
// signature ability. Uses the class's primary ability for a straightforward
// STR/DEX weapon swing — no mana cost, no roll modifiers beyond the normal
// ability modifier + proficiency bonus every class has with their own gear.
export function getBasicAttack(classDef: ClassDefinition): Extract<AbilityDefinition, { mode: "attack_roll" }> {
  return {
    key: "basic_attack",
    name: "Attack",
    description: "A standard strike with your equipped weapon.",
    manaCost: 0,
    mode: "attack_roll",
    damageType: "physical",
    attackAbility: classDef.primaryAbility[0],
    damageDice: { count: 1, sides: 8 },
  };
}

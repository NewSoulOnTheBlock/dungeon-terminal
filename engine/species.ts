import type { SpeciesDefinition } from "./types";

// The SRD's 9 playable species. Creature type/size/speed/darkvision are real
// and shown on the character sheet as flavor. Only traits with a clean
// mechanical mapping onto stats this engine tracks are implemented for real
// (HP bonuses, skill proficiency grants); traits needing systems the game
// doesn't have — breath weapons, reactions, temporary HP, resistances,
// spell slots, bonus-action economy — are listed under flavorTraits for
// authenticity but have no gameplay effect yet.
export const SPECIES_DEFINITIONS: SpeciesDefinition[] = [
  {
    key: "dragonborn",
    name: "Dragonborn",
    creatureType: "Humanoid",
    size: "Medium",
    speed: 30,
    flavorTraits: [
      "Draconic Ancestry — your lineage stems from a dragon progenitor",
      "Breath Weapon (not implemented)",
      "Damage Resistance to your ancestry's damage type (not implemented)",
      "Draconic Flight at higher levels (not implemented)",
    ],
  },
  {
    key: "dwarf",
    name: "Dwarf",
    creatureType: "Humanoid",
    size: "Medium",
    speed: 30,
    darkvisionFt: 120,
    hpBonusAtCreation: 1,
    hpBonusPerLevel: 1,
    flavorTraits: [
      "Dwarven Toughness — +1 max HP now, +1 more every level",
      "Dwarven Resilience — resistance to Poison damage, advantage vs. the Poisoned condition (not implemented)",
      "Stonecunning (not implemented)",
    ],
  },
  {
    key: "elf",
    name: "Elf",
    creatureType: "Humanoid",
    size: "Medium",
    speed: 30,
    darkvisionFt: 60,
    bonusSkillChoice: { count: 1, options: ["insight", "perception", "survival"] },
    flavorTraits: [
      "Keen Senses — proficiency in Insight, Perception, or Survival",
      "Elven Lineage spellcasting (not implemented)",
      "Fey Ancestry — advantage vs. the Charmed condition (not implemented)",
      "Trance — needs only 4 hours of rest (not implemented)",
    ],
  },
  {
    key: "gnome",
    name: "Gnome",
    creatureType: "Humanoid",
    size: "Small",
    speed: 30,
    darkvisionFt: 60,
    flavorTraits: [
      "Gnomish Cunning — advantage on INT/WIS/CHA saving throws (not implemented)",
      "Gnomish Lineage spellcasting (not implemented)",
    ],
  },
  {
    key: "goliath",
    name: "Goliath",
    creatureType: "Humanoid",
    size: "Medium",
    speed: 35,
    flavorTraits: [
      "Giant Ancestry — a supernatural boon from a giant lineage (not implemented)",
      "Large Form at higher levels (not implemented)",
      "Powerful Build — advantage to escape being grappled (not implemented)",
    ],
  },
  {
    key: "halfling",
    name: "Halfling",
    creatureType: "Humanoid",
    size: "Small",
    speed: 30,
    flavorTraits: [
      "Brave — advantage vs. the Frightened condition (not implemented)",
      "Luck — reroll a natural 1 (not implemented)",
      "Naturally Stealthy (not implemented)",
    ],
  },
  {
    key: "human",
    name: "Human",
    creatureType: "Humanoid",
    size: "Medium",
    speed: 30,
    bonusSkillChoice: { count: 1, options: [
      "acrobatics", "animal_handling", "arcana", "athletics", "deception",
      "history", "insight", "intimidation", "investigation", "medicine",
      "nature", "perception", "performance", "persuasion", "religion",
      "sleight_of_hand", "stealth", "survival",
    ] },
    flavorTraits: [
      "Skillful — proficiency in one skill of your choice",
      "Resourceful — Heroic Inspiration after a Long Rest (not implemented)",
      "Versatile — an Origin feat of your choice (folded into this game's feat selection step)",
    ],
  },
  {
    key: "orc",
    name: "Orc",
    creatureType: "Humanoid",
    size: "Medium",
    speed: 30,
    darkvisionFt: 120,
    flavorTraits: [
      "Adrenaline Rush (not implemented)",
      "Relentless Endurance — drop to 1 HP instead of 0, once per Long Rest (not implemented)",
    ],
  },
  {
    key: "tiefling",
    name: "Tiefling",
    creatureType: "Humanoid",
    size: "Medium",
    speed: 30,
    darkvisionFt: 60,
    flavorTraits: [
      "Fiendish Legacy spellcasting (not implemented)",
      "Otherworldly Presence — knows the Thaumaturgy cantrip (not implemented)",
    ],
  },
];

export function getSpecies(key: string): SpeciesDefinition {
  const species = SPECIES_DEFINITIONS.find((s) => s.key === key);
  if (!species) throw new Error(`Unknown species key: ${key}`);
  return species;
}

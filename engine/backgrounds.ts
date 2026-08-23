import type { BackgroundDefinition } from "./types";

// The SRD's Origin feat grants (Magic Initiate, Alert) need spellcasting or
// initiative systems this game doesn't have, so feat choice is handled as
// its own creation step from a curated list (see feats.ts) rather than
// forced by background. Ability score bonuses, skill proficiencies, and
// flavor (tool proficiency, starting equipment) are the real SRD values.
export const BACKGROUND_DEFINITIONS: BackgroundDefinition[] = [
  {
    key: "acolyte",
    name: "Acolyte",
    abilityScoreOptions: ["intelligence", "wisdom", "charisma"],
    skillProficiencies: ["insight", "religion"],
    toolProficiencyFlavor: "Calligrapher's Supplies",
    equipmentFlavor: "Calligrapher's Supplies, a prayer book, a holy symbol, parchment, and a robe — or 50 GP.",
  },
  {
    key: "criminal",
    name: "Criminal",
    abilityScoreOptions: ["dexterity", "constitution", "intelligence"],
    skillProficiencies: ["sleight_of_hand", "stealth"],
    toolProficiencyFlavor: "Thieves' Tools",
    equipmentFlavor: "Two daggers, thieves' tools, a crowbar, and traveler's clothes — or 50 GP.",
  },
  {
    key: "sage",
    name: "Sage",
    abilityScoreOptions: ["constitution", "intelligence", "wisdom"],
    skillProficiencies: ["arcana", "history"],
    toolProficiencyFlavor: "Calligrapher's Supplies",
    equipmentFlavor: "A quarterstaff, calligrapher's supplies, a history book, parchment, and a robe — or 50 GP.",
  },
  {
    key: "soldier",
    name: "Soldier",
    abilityScoreOptions: ["strength", "dexterity", "constitution"],
    skillProficiencies: ["athletics", "intimidation"],
    toolProficiencyFlavor: "A gaming set of your choice",
    equipmentFlavor: "A spear, a shortbow with 20 arrows, a gaming set, a healer's kit, and traveler's clothes — or 50 GP.",
  },
];

export function getBackground(key: string): BackgroundDefinition {
  const background = BACKGROUND_DEFINITIONS.find((b) => b.key === key);
  if (!background) throw new Error(`Unknown background key: ${key}`);
  return background;
}

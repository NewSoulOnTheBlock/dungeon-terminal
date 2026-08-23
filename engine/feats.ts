import type { FeatDefinition } from "./types";

// Curated from the SRD's feats.md: only feats whose effects map cleanly onto
// mechanics this engine already has (dice rolls, AC, skill proficiencies).
// Feats needing systems the game doesn't have — initiative order (Alert),
// spellcasting (Magic Initiate), grappling, weapon-property tagging
// (Archery/Great Weapon Fighting/Two-Weapon Fighting), or a level 4+
// prerequisite (Ability Score Improvement, Grappler) — are omitted rather
// than implemented as weak approximations.
export const FEAT_DEFINITIONS: FeatDefinition[] = [
  {
    key: "savage_attacker",
    name: "Savage Attacker",
    description: "Once per turn when you hit with a weapon, roll its damage dice twice and use either result.",
    effect: "savage_attacker",
  },
  {
    key: "skilled",
    name: "Skilled",
    description: "Gain proficiency in three skills of your choice.",
    effect: "skilled",
  },
  {
    key: "defense",
    name: "Defense (Fighting Style)",
    description: "While wearing armor, gain a +1 bonus to Armor Class.",
    effect: "defense",
  },
];

export function getFeat(key: string): FeatDefinition {
  const feat = FEAT_DEFINITIONS.find((f) => f.key === key);
  if (!feat) throw new Error(`Unknown feat key: ${key}`);
  return feat;
}

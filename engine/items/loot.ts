import type { Rng } from "../rng";
import { randomInt, weightedPick, pick } from "../rng";
import type { ItemRarity, ItemTemplate, LootTableEntry, RolledAttributes, RolledItem } from "../types";
import { templatesByRarityAndSlot } from "./catalog";

const RARITY_ORDER: ItemRarity[] = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];

function rarityAffixBudget(rarity: ItemRarity): number {
  return RARITY_ORDER.indexOf(rarity); // common=0 affixes, mythic=5
}

function rollVariance(rng: Rng, base: number): number {
  const variance = 0.85 + rng() * 0.3; // 85%-115% of base
  return Math.max(1, Math.round(base * variance));
}

export function rollLoot(lootTable: LootTableEntry[], foundIn: string, rng: Rng): RolledItem {
  const rarity = weightedPick(rng, lootTable.map((entry) => ({ value: entry.rarity, weight: entry.weight })));

  const candidates = templatesByRarityAndSlot(rarity);
  const template: ItemTemplate = candidates.length > 0 ? pick(rng, candidates) : pick(rng, templatesByRarityAndSlot("common"));

  const attributes: RolledAttributes = {};

  if (template.baseDamage !== undefined) {
    attributes.damage = rollVariance(rng, template.baseDamage);
  }
  if (template.baseArmor !== undefined) {
    attributes.armor = rollVariance(rng, template.baseArmor);
  }
  if (template.healAmount !== undefined) {
    attributes.healAmount = rollVariance(rng, template.healAmount);
  }
  if (template.manaAmount !== undefined) {
    attributes.manaAmount = rollVariance(rng, template.manaAmount);
  }

  const isEquippable = template.slot !== "consumable";
  if (isEquippable) {
    attributes.durabilityPercent = randomInt(rng, 70, 100);

    // Higher rarities roll more bonus affixes on top of their base stat.
    const affixBudget = rarityAffixBudget(template.rarity);
    if (affixBudget >= 1 && rng() < 0.7) {
      attributes.critChanceBonus = Math.round(rng() * affixBudget * 2 * 10) / 10; // up to ~2% per affix tier
    }
    if (affixBudget >= 2 && rng() < 0.5) {
      attributes.elementalDamagePercent = Math.round(rng() * affixBudget * 3);
    }
  }

  return {
    templateKey: template.key,
    name: template.name,
    slot: template.slot,
    rarity: template.rarity,
    attributes,
    foundIn,
  };
}

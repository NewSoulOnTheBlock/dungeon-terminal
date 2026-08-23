import type { ItemTemplate } from "../types";

// Item templates per slot, one (or more) per rarity tier. The loot roller
// filters this catalog by rarity (chosen from an enemy's loot table weights)
// and doesn't target a specific slot — whatever exists at that rarity can
// drop, so not every slot needs every rarity tier represented.
export const ITEM_CATALOG: ItemTemplate[] = [
  // Main hand weapons
  { key: "rusty_sword", name: "Rusty Sword", slot: "main_hand", rarity: "common", baseDamage: 4, description: "Barely holds an edge. Still cuts." },
  { key: "iron_sword", name: "Iron Sword", slot: "main_hand", rarity: "uncommon", baseDamage: 7, description: "Honest, dependable steel." },
  { key: "shadow_dagger", name: "Shadow Dagger", slot: "main_hand", rarity: "rare", baseDamage: 11, description: "Drinks torchlight instead of reflecting it." },
  { key: "dragonbone_axe", name: "Dragonbone Axe", slot: "main_hand", rarity: "epic", baseDamage: 16, description: "Carved from something that used to breathe fire." },
  { key: "widowmaker", name: "Widowmaker", slot: "main_hand", rarity: "legendary", baseDamage: 22, description: "Every previous owner died holding it." },
  { key: "starfall_edge", name: "Starfall Edge", slot: "main_hand", rarity: "mythic", baseDamage: 30, description: "Fell from somewhere that isn't the sky." },

  // Chest armor
  { key: "leather_vest", name: "Leather Vest", slot: "chest", rarity: "common", baseArmor: 2, description: "Stiff. Smells like the last owner." },
  { key: "studded_leather", name: "Studded Leather", slot: "chest", rarity: "uncommon", baseArmor: 4, description: "Reinforced where it mattered most." },
  { key: "chainmail", name: "Chainmail", slot: "chest", rarity: "rare", baseArmor: 7, description: "Heavy, loud, effective." },
  { key: "plate_of_the_fallen", name: "Plate of the Fallen", slot: "chest", rarity: "epic", baseArmor: 11, description: "Someone else's last stand, refitted for yours." },
  { key: "aegis_of_the_deep", name: "Aegis of the Deep", slot: "chest", rarity: "legendary", baseArmor: 16, description: "Cold to the touch, always." },
  { key: "void_forged_plate", name: "Void-Forged Plate", slot: "chest", rarity: "mythic", baseArmor: 22, description: "Doesn't quite sit flush with reality." },

  // Head armor
  { key: "leather_cap", name: "Leather Cap", slot: "head", rarity: "common", baseArmor: 1, description: "Better than nothing. Barely." },
  { key: "iron_helm", name: "Iron Helm", slot: "head", rarity: "uncommon", baseArmor: 3, description: "Dented in exactly one place, from exactly one lucky hit." },
  { key: "horned_helm", name: "Horned Helm", slot: "head", rarity: "rare", baseArmor: 5, description: "Makes you look like you've won fights you haven't had yet." },

  // Off hand (shields)
  { key: "wooden_buckler", name: "Wooden Buckler", slot: "off_hand", rarity: "common", baseArmor: 1, description: "Splinters a little more with every block." },
  { key: "iron_shield", name: "Iron Shield", slot: "off_hand", rarity: "uncommon", baseArmor: 3, description: "Dinged, scratched, still standing between you and the world." },
  { key: "tower_shield", name: "Tower Shield", slot: "off_hand", rarity: "rare", baseArmor: 6, description: "Less a shield than a portable wall." },

  // Accessories
  { key: "copper_ring", name: "Copper Ring", slot: "accessory", rarity: "common", description: "A little luck, cheaply bought." },
  { key: "silver_charm", name: "Silver Charm", slot: "accessory", rarity: "uncommon", description: "Warm even in the dark." },
  { key: "eye_of_the_ancient", name: "Eye of the Ancient", slot: "accessory", rarity: "rare", description: "It watches you back." },
  { key: "crown_of_kings", name: "Crown of Kings", slot: "head", rarity: "legendary", baseArmor: 8, description: "Every kingdom it ruled is gone now." },
  { key: "amulet_of_the_void", name: "Amulet of the Void", slot: "accessory", rarity: "mythic", description: "Weighs nothing. That's the wrong way around." },

  // Consumables
  { key: "healing_potion", name: "Healing Potion", slot: "consumable", rarity: "common", healAmount: 25, description: "Tastes worse than the wounds it fixes." },
  { key: "greater_healing_potion", name: "Greater Healing Potion", slot: "consumable", rarity: "uncommon", healAmount: 50, description: "The good stuff." },
  { key: "mana_draught", name: "Mana Draught", slot: "consumable", rarity: "uncommon", manaAmount: 30, description: "Cold and faintly luminous." },
];

export function getItemTemplate(key: string): ItemTemplate {
  const template = ITEM_CATALOG.find((item) => item.key === key);
  if (!template) throw new Error(`Unknown item template key: ${key}`);
  return template;
}

export function templatesByRarityAndSlot(rarity: string, slot?: string): ItemTemplate[] {
  return ITEM_CATALOG.filter(
    (item) => item.rarity === rarity && (slot === undefined || item.slot === slot),
  );
}

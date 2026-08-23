import { eq, and } from "drizzle-orm";
import { db } from "../db/client";
import { inventory, itemInstances, items, characterStats, questProgress } from "../db/schema";
import type { CharacterSnapshot } from "./state";
import { findInventoryItemByName, findEquippedInSlot } from "./movement";
import { getClassDefinition } from "@engine/classes";
import { abilityModifier } from "@engine/stats";
import { SKILL_ABILITY_MAP, SKILL_DISPLAY_NAMES } from "@engine/skills";
import { getFeat } from "@engine/feats";
import { healthBar } from "./format";
import { listCommands } from "@engine/commands/registry";
import { getActiveCombat } from "./state";

function modifierString(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export async function handleStats(character: CharacterSnapshot): Promise<string[]> {
  const scores = character.abilityScores;
  const lines = [
    `${character.name.toUpperCase()} — LEVEL ${character.level} ${character.class.toUpperCase()}`,
    `${character.species} · ${character.background}`,
    "",
    `HP    ${healthBar(character.currentHp, character.maxHp)} ${character.currentHp}/${character.maxHp}`,
    `MANA  ${healthBar(character.currentMana, character.maxMana)} ${character.currentMana}/${character.maxMana}`,
    "",
    `STR ${scores.strength} (${modifierString(abilityModifier(scores.strength))})   DEX ${scores.dexterity} (${modifierString(abilityModifier(scores.dexterity))})   CON ${scores.constitution} (${modifierString(abilityModifier(scores.constitution))})`,
    `INT ${scores.intelligence} (${modifierString(abilityModifier(scores.intelligence))})   WIS ${scores.wisdom} (${modifierString(abilityModifier(scores.wisdom))})   CHA ${scores.charisma} (${modifierString(abilityModifier(scores.charisma))})`,
    "",
    `AC ${character.armor}   PROFICIENCY BONUS ${modifierString(character.proficiencyBonus)}`,
    `SAVING THROWS: ${character.savingThrowProficiencies.map((a) => a.slice(0, 3).toUpperCase()).join(", ")}`,
    "",
    `XP ${character.xp}   GOLD ${character.gold}`,
  ];

  if (character.feat) {
    const feat = getFeat(character.feat);
    lines.push("", `FEAT: ${feat.name} — ${feat.description}`);
  }

  lines.push("", "EQUIPMENT:");
  const slots: { key: string; label: string }[] = [
    { key: "head", label: "Head" },
    { key: "chest", label: "Chest" },
    { key: "main_hand", label: "Main Hand" },
    { key: "off_hand", label: "Off Hand" },
    { key: "accessory_1", label: "Accessory" },
    { key: "accessory_2", label: "Accessory" },
  ];
  for (const slot of slots) {
    const equippedItem = await findEquippedInSlot(character.id, slot.key);
    lines.push(`  ${slot.label.padEnd(10)} ${equippedItem ? `${equippedItem.name} (${equippedItem.rarity})` : "(empty)"}`);
  }

  return lines;
}

export async function handleSkills(character: CharacterSnapshot): Promise<string[]> {
  const classDef = getClassDefinition(character.class);
  const ability = classDef.ability;

  const lines = [
    `${classDef.displayName.toUpperCase()} (${classDef.fiveEName})`,
    classDef.description,
    "",
    `ABILITY: ${ability.name}${ability.manaCost > 0 ? ` (${ability.manaCost} mana)` : ""}`,
    ability.description,
    "",
    "Use `cast <ability name>` in combat to use it.",
    "",
    "SKILL PROFICIENCIES:",
  ];

  if (character.skillProficiencies.length === 0) {
    lines.push("  (none)");
  } else {
    for (const skill of character.skillProficiencies) {
      const abilityKey = SKILL_ABILITY_MAP[skill];
      const mod = abilityModifier(character.abilityScores[abilityKey]) + character.proficiencyBonus;
      lines.push(`  ${SKILL_DISPLAY_NAMES[skill]} (${abilityKey.slice(0, 3).toUpperCase()}) ${modifierString(mod)}`);
    }
  }

  return lines;
}

export async function handleInventory(character: CharacterSnapshot): Promise<string[]> {
  const rows = await db.query.inventory.findMany({ where: eq(inventory.characterId, character.id) });
  if (rows.length === 0) return ["Your pack is empty."];

  const lines = ["INVENTORY:", ""];
  for (const row of rows) {
    const instance = await db.query.itemInstances.findFirst({ where: eq(itemInstances.id, row.itemInstanceId) });
    if (!instance) continue;
    const template = await db.query.items.findFirst({ where: eq(items.id, instance.itemId) });
    if (!template) continue;
    const equippedTag = row.equipped ? " [equipped]" : "";
    lines.push(`  ${template.name} (${instance.rarity})${equippedTag}`);
  }
  return lines;
}

export async function handleQuests(character: CharacterSnapshot): Promise<string[]> {
  const rows = await db.query.questProgress.findMany({ where: eq(questProgress.characterId, character.id) });
  if (rows.length === 0) {
    return ["No quests tracked yet.", "Something in these catacombs is waiting to be found."];
  }
  return ["QUESTS:", "", ...rows.map((q) => `  ${q.questKey}: ${q.status}`)];
}

export async function handleHelp(): Promise<string[]> {
  const commands = listCommands();
  const lines = ["AVAILABLE COMMANDS:", ""];
  for (const cmd of commands) {
    lines.push(`  ${cmd.usage.padEnd(24)} ${cmd.summary}`);
  }
  return lines;
}

export async function handleSave(): Promise<string[]> {
  return ["Your progress is written into the stone. It was already saved — it always is."];
}

export async function handleRest(character: CharacterSnapshot): Promise<string[]> {
  const activeCombat = await getActiveCombat(character.id);
  if (activeCombat) {
    return ["You can't rest with a fight still going."];
  }

  if (character.currentHp >= character.maxHp && character.currentMana >= character.maxMana) {
    return ["You're already at full strength."];
  }

  await db
    .update(characterStats)
    .set({ currentHp: character.maxHp, currentMana: character.maxMana })
    .where(eq(characterStats.characterId, character.id));

  return ["You rest. The dark holds still for you, this once.", "", "HP and mana fully restored."];
}

type EquipmentSlot = "head" | "chest" | "main_hand" | "off_hand" | "accessory_1" | "accessory_2";

// "accessory" is a category that can occupy either of two physical slots.
// Fill the first empty one; if both are already worn, replace accessory_1 —
// a simple, deterministic rule rather than prompting the player to choose.
async function resolveEquipmentSlot(characterId: string, itemSlot: string): Promise<EquipmentSlot> {
  if (itemSlot !== "accessory") return itemSlot as EquipmentSlot;

  const equipped = await db.query.inventory.findMany({
    where: and(eq(inventory.characterId, characterId), eq(inventory.equipped, true)),
  });
  const occupied = new Set(equipped.map((row) => row.equippedSlot));
  if (!occupied.has("accessory_1")) return "accessory_1";
  if (!occupied.has("accessory_2")) return "accessory_2";
  return "accessory_1";
}

export async function handleEquip(character: CharacterSnapshot, target: string): Promise<string[]> {
  const found = await findInventoryItemByName(character.id, target);
  if (!found) return [`You aren't carrying "${target}".`];
  if (found.slot === "consumable") return [`${found.name} can't be equipped — try \`use ${found.name}\`.`];
  if (found.equipped) return [`${found.name} is already equipped.`];

  const targetSlot = await resolveEquipmentSlot(character.id, found.slot);

  // One item per physical slot: unequip anything currently in that slot first.
  const currentInSlot = await db.query.inventory.findMany({
    where: and(eq(inventory.characterId, character.id), eq(inventory.equipped, true), eq(inventory.equippedSlot, targetSlot)),
  });
  const displaced: string[] = [];
  for (const row of currentInSlot) {
    const instance = await db.query.itemInstances.findFirst({ where: eq(itemInstances.id, row.itemInstanceId) });
    const template = instance ? await db.query.items.findFirst({ where: eq(items.id, instance.itemId) }) : undefined;
    if (template) displaced.push(template.name);
    await db.update(inventory).set({ equipped: false, equippedSlot: null }).where(eq(inventory.id, row.id));
  }

  await db
    .update(inventory)
    .set({ equipped: true, equippedSlot: targetSlot })
    .where(eq(inventory.id, found.inventoryId));

  await recomputeEquipmentBonuses(character);
  const lines = [`You equip ${found.name}.`];
  if (displaced.length > 0) lines.push(`${displaced.join(", ")} moved to your pack.`);
  return lines;
}

export async function handleUnequip(character: CharacterSnapshot, target: string): Promise<string[]> {
  const found = await findInventoryItemByName(character.id, target);
  if (!found) return [`You aren't carrying "${target}".`];
  if (!found.equipped) return [`${found.name} isn't equipped.`];

  await db.update(inventory).set({ equipped: false, equippedSlot: null }).where(eq(inventory.id, found.inventoryId));
  await recomputeEquipmentBonuses(character);
  return [`You unequip ${found.name}.`];
}

// AC is recomputed after every equip/unequip: base 10 + DEX modifier, plus
// the flat armor bonus from any equipped armor/accessory items, plus the
// Defense feat's +1 (which only applies while at least one armor piece is
// worn, per its real SRD wording).
async function recomputeEquipmentBonuses(character: CharacterSnapshot): Promise<void> {
  const equipped = await db.query.inventory.findMany({ where: and(eq(inventory.characterId, character.id), eq(inventory.equipped, true)) });

  let armorBonus = 0;
  let hasArmorEquipped = false;
  for (const row of equipped) {
    const instance = await db.query.itemInstances.findFirst({ where: eq(itemInstances.id, row.itemInstanceId) });
    if (!instance) continue;
    const attrs = instance.rolledAttributes as { armor?: number };
    if (attrs.armor) {
      armorBonus += attrs.armor;
      if (row.equippedSlot === "head" || row.equippedSlot === "chest") hasArmorEquipped = true;
    }
  }

  const defenseFeatBonus = character.feat === "defense" && hasArmorEquipped ? 1 : 0;
  const baseAc = 10 + abilityModifier(character.abilityScores.dexterity);
  const finalAc = baseAc + armorBonus + defenseFeatBonus;

  await db.update(characterStats).set({ armor: finalAc }).where(eq(characterStats.characterId, character.id));
}

export async function handleUse(character: CharacterSnapshot, target: string): Promise<string[]> {
  const found = await findInventoryItemByName(character.id, target);
  if (!found) return [`You aren't carrying "${target}".`];

  const instance = await db.query.itemInstances.findFirst({ where: eq(itemInstances.id, found.itemInstanceId) });
  if (!instance) return ["That item seems to have crumbled to dust."];
  const template = await db.query.items.findFirst({ where: eq(items.id, instance.itemId) });
  if (!template || template.slot !== "consumable") return [`${found.name} isn't something you can use like that.`];

  const attrs = instance.rolledAttributes as { healAmount?: number; manaAmount?: number };
  const lines: string[] = [];

  if (attrs.healAmount) {
    const newHp = Math.min(character.maxHp, character.currentHp + attrs.healAmount);
    await db.update(characterStats).set({ currentHp: newHp }).where(eq(characterStats.characterId, character.id));
    lines.push(`You drink ${found.name}. HP restored to ${newHp}/${character.maxHp}.`);
  }
  if (attrs.manaAmount) {
    const newMana = Math.min(character.maxMana, character.currentMana + attrs.manaAmount);
    await db.update(characterStats).set({ currentMana: newMana }).where(eq(characterStats.characterId, character.id));
    lines.push(`You drink ${found.name}. Mana restored to ${newMana}/${character.maxMana}.`);
  }

  if (lines.length === 0) return [`Nothing happens when you use ${found.name}.`];

  await db.delete(inventory).where(eq(inventory.id, found.inventoryId));
  return lines;
}

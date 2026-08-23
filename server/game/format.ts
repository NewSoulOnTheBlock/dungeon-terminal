import type { AttackOutcome, SaveOutcome } from "@engine/combat/resolve";

export function healthBar(current: number, max: number, width = 15): string {
  const ratio = max <= 0 ? 0 : Math.max(0, Math.min(1, current / max));
  const filled = Math.round(ratio * width);
  return "█".repeat(filled) + "░".repeat(width - filled);
}

export function formatAttackLine(targetName: string, outcome: AttackOutcome): string[] {
  const lines: string[] = [];
  lines.push(`ROLL: ${outcome.d20} ${outcome.modifier >= 0 ? "+" : "-"} ${Math.abs(outcome.modifier)}`);

  if (!outcome.hit) {
    lines.push("MISS.");
    return lines;
  }

  lines.push(outcome.crit ? "CRITICAL HIT." : "HIT.");
  lines.push(`${targetName} takes ${outcome.damage} damage${outcome.crit ? " — a vicious blow." : "."}`);
  return lines;
}

export function formatSaveLine(targetName: string, outcome: SaveOutcome): string[] {
  const lines: string[] = [];
  lines.push(`${targetName} rolls a save: ${outcome.d20} ${outcome.modifier >= 0 ? "+" : "-"} ${Math.abs(outcome.modifier)} vs DC ${outcome.dc}`);
  lines.push(outcome.success ? "SAVE SUCCEEDS — half damage." : "SAVE FAILS.");
  lines.push(`${targetName} takes ${outcome.damage} damage.`);
  return lines;
}

type ItemCardAttributes = {
  damage?: number;
  armor?: number;
  critChanceBonus?: number;
  elementalDamagePercent?: number;
  durabilityPercent?: number;
  healAmount?: number;
  manaAmount?: number;
};

type ItemCardLike = {
  name: string;
  rarity: string;
  description: string;
  foundIn: string | null;
  attributes: ItemCardAttributes;
};

const ATTRIBUTE_LABELS: Record<keyof ItemCardAttributes, string> = {
  damage: "Damage",
  armor: "Armor",
  critChanceBonus: "Critical Chance",
  elementalDamagePercent: "Elemental Damage",
  durabilityPercent: "Durability",
  healAmount: "Heal Amount",
  manaAmount: "Mana Amount",
};

const PERCENT_ATTRIBUTES = new Set<keyof ItemCardAttributes>(["critChanceBonus", "elementalDamagePercent", "durabilityPercent"]);

function formatAttributeValue(key: keyof ItemCardAttributes, value: number): string {
  return PERCENT_ATTRIBUTES.has(key) ? `${value}%` : `${value}`;
}

export function formatItemCard(item: ItemCardLike): string[] {
  const lines = [item.name.toUpperCase(), item.rarity.toUpperCase(), "", item.description];
  if (item.foundIn) lines.push("", `Found in: ${item.foundIn}`);

  const statLines: string[] = [];
  for (const key of Object.keys(ATTRIBUTE_LABELS) as (keyof ItemCardAttributes)[]) {
    const value = item.attributes[key];
    if (value === undefined) continue;
    statLines.push(`${ATTRIBUTE_LABELS[key]}: ${formatAttributeValue(key, value)}`);
  }
  if (statLines.length > 0) lines.push("", ...statLines);

  return lines;
}

export function formatItemComparison(current: ItemCardLike, next: ItemCardLike): string[] {
  const lines = [`COMPARED TO EQUIPPED: ${current.name}`, ""];
  const keys = new Set<keyof ItemCardAttributes>([
    ...(Object.keys(current.attributes) as (keyof ItemCardAttributes)[]),
    ...(Object.keys(next.attributes) as (keyof ItemCardAttributes)[]),
  ]);

  let anyDelta = false;
  for (const key of Object.keys(ATTRIBUTE_LABELS) as (keyof ItemCardAttributes)[]) {
    if (!keys.has(key)) continue;
    const before = current.attributes[key] ?? 0;
    const after = next.attributes[key] ?? 0;
    if (before === after) continue;
    anyDelta = true;
    const delta = after - before;
    const sign = delta > 0 ? "+" : "";
    lines.push(`${ATTRIBUTE_LABELS[key]}: ${formatAttributeValue(key, before)} -> ${formatAttributeValue(key, after)} (${sign}${formatAttributeValue(key, delta)})`);
  }

  if (!anyDelta) lines.push("No stat difference.");
  return lines;
}

export function titleCase(input: string): string {
  return input
    .split(" ")
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

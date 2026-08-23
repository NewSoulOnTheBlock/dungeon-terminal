import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { items, itemInstances, inventory } from "../db/schema";
import { getItemTemplate } from "@engine/items/catalog";
import type { RolledItem } from "@engine/types";

// Item templates are a fixed catalog (engine/items/catalog.ts) but item_instances
// rows need a real items.id foreign key — this lazily mirrors a catalog entry
// into the `items` table on first use, keyed by name, so the catalog stays the
// single source of truth for stats while satisfying the FK.
async function ensureItemTemplateRow(templateKey: string): Promise<string> {
  const template = getItemTemplate(templateKey);
  const existing = await db.query.items.findFirst({ where: eq(items.name, template.name) });
  if (existing) return existing.id;

  const [row] = await db
    .insert(items)
    .values({
      name: template.name,
      slot: template.slot,
      rarity: template.rarity,
      baseDamage: template.baseDamage,
      baseArmor: template.baseArmor,
      description: template.description,
    })
    .returning();
  return row.id;
}

export async function grantRolledItemToCharacter(characterId: string, item: RolledItem): Promise<string> {
  const itemTemplateId = await ensureItemTemplateRow(item.templateKey);
  const [instance] = await db
    .insert(itemInstances)
    .values({ itemId: itemTemplateId, rarity: item.rarity, rolledAttributes: item.attributes, foundIn: item.foundIn })
    .returning();
  await db.insert(inventory).values({ characterId, itemInstanceId: instance.id, equipped: false });
  return instance.id;
}

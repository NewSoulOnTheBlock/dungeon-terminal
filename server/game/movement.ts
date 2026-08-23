import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { dungeonRuns, rooms as roomsTable, itemInstances, inventory, items, characterStats } from "../db/schema";
import { getRoomByIndex, getEnemyInRoom, type CharacterSnapshot, type DungeonRunRow, type RoomRow } from "./state";
import { getEnemyDefinition } from "@engine/enemies/library";
import { healthBar, formatItemCard, formatItemComparison } from "./format";
import { grantRolledItemToCharacter } from "./items";
import { estimateTreasureSol } from "@engine/economy/reward-estimate";
import { logRewardEvent } from "./rewards";
import type { Direction, RoomExit, RolledItem, RolledAttributes } from "@engine/types";
import { titleCase } from "./format";
import { maybeStartCombat } from "./combat";
import { narrateRoom } from "../dm/narrate";

const DIRECTION_WORDS: Record<string, Direction> = {
  north: "north", n: "north",
  south: "south", s: "south",
  east: "east", e: "east",
  west: "west", w: "west",
  down: "down", d: "down",
};

function usableExits(room: RoomRow): [Direction, RoomExit][] {
  const exits = room.exits as Partial<Record<Direction, RoomExit>>;
  return (Object.entries(exits) as [Direction, RoomExit][]).filter(([, exit]) => !exit.secret);
}

export async function describeRoom(room: RoomRow, character: CharacterSnapshot): Promise<string[]> {
  const description = await narrateRoom({
    baseDescription: room.description,
    roomKind: room.kind,
    characterName: character.name,
    characterClass: character.class,
    isBossRoom: room.kind === "boss_room",
  });

  const lines = [description];
  const exits = usableExits(room);
  if (exits.length > 0) {
    lines.push("", "EXITS:", exits.map(([dir]) => dir.toUpperCase()).join(", "));
  } else {
    lines.push("", "There are no obvious exits.");
  }
  return lines;
}

export async function handleLook(room: RoomRow, character: CharacterSnapshot): Promise<string[]> {
  return describeRoom(room, character);
}

export async function handleInspect(room: RoomRow, target: string, character: CharacterSnapshot): Promise<string[]> {
  const normalized = target.toLowerCase();

  const heldItem = await findInventoryItemByName(character.id, target);
  if (heldItem) {
    const lines = formatItemCard(heldItem);
    if (!heldItem.equipped) {
      const equippedInSlot = await findEquippedInSlot(character.id, primaryEquipmentSlotFor(heldItem.slot));
      if (equippedInSlot && equippedInSlot.name !== heldItem.name) {
        lines.push("", ...formatItemComparison(equippedInSlot, heldItem));
      }
    } else {
      lines.push("", "[equipped]");
    }
    return lines;
  }

  const enemyInstance = await getEnemyInRoom(room.id);
  if (enemyInstance && enemyInstance.status === "alive") {
    const def = getEnemyDefinition(enemyInstance.enemyType);
    if (normalized.includes(def.name.toLowerCase()) || def.name.toLowerCase().includes(normalized)) {
      return [
        def.name.toUpperCase(),
        def.description,
        "",
        `${healthBar(enemyInstance.currentHp, enemyInstance.maxHp)} HP: ${enemyInstance.currentHp}/${enemyInstance.maxHp}`,
      ];
    }
  }

  const roomState = room.state as { trap?: unknown };
  const exits = room.exits as Partial<Record<Direction, RoomExit>>;
  const hasHiddenExit = Object.values(exits).some((e) => e.secret);

  if ((normalized.includes("wall") || normalized.includes("stone")) && hasHiddenExit) {
    const revealed = (room.state as { secretRevealed?: boolean }).secretRevealed;
    if (!revealed) {
      return ["You notice something strange.", "There are scratches along the stone. Might be worth a closer look. Try `search wall`."];
    }
    return ["The switch you found is still there, half-hidden in the stone."];
  }

  if (roomState.trap && normalized.includes("floor")) {
    return ["One of the stones looks loose. You'd rather not test it directly."];
  }

  return [`You look closely at ${target}. Nothing more reveals itself.`];
}

export async function handleMap(run: DungeonRunRow): Promise<string[]> {
  const allRooms = await db.query.rooms.findMany({ where: eq(roomsTable.dungeonRunId, run.id) });
  const discovered = allRooms.filter((r) => r.discovered);
  const lines = ["KNOWN ROOMS:", ""];
  for (const r of discovered.sort((a, b) => a.indexInDungeon - b.indexInDungeon)) {
    const marker = r.id === run.currentRoomId ? " <- you are here" : "";
    lines.push(`  [${r.indexInDungeon}] ${titleCase(r.kind.replace("_", " "))}${marker}`);
  }
  return lines;
}

async function moveToRoom(character: CharacterSnapshot, run: DungeonRunRow, targetRoom: RoomRow): Promise<string[]> {
  await db.update(dungeonRuns).set({ currentRoomId: targetRoom.id }).where(eq(dungeonRuns.id, run.id));

  const lines: string[] = [];

  const trap = (targetRoom.state as { trap?: { triggered: boolean; damage: number; description: string } }).trap;
  if (trap && !trap.triggered) {
    lines.push(trap.description, `You take ${trap.damage} damage.`);
    const newHp = Math.max(1, character.currentHp - trap.damage);
    await db.update(characterStats).set({ currentHp: newHp }).where(eq(characterStats.characterId, character.id));
    await db
      .update(roomsTable)
      .set({ state: { ...(targetRoom.state as object), trap: { ...trap, triggered: true } } })
      .where(eq(roomsTable.id, targetRoom.id));
    lines.push("");
  }

  if (targetRoom.kind === "boss_room") {
    lines.push("THE TORCHES EXTINGUISH THEMSELVES.", "");
  }

  lines.push(...(await describeRoom(targetRoom, character)));

  const combatLines = await maybeStartCombat(character.id, targetRoom);
  if (combatLines) lines.push("", ...combatLines);

  return lines;
}

export async function handleMove(character: CharacterSnapshot, run: DungeonRunRow, room: RoomRow, targetText: string): Promise<string[]> {
  const dir = DIRECTION_WORDS[targetText.toLowerCase().trim()];
  if (!dir) {
    return [`There's no exit called "${targetText}" here.`];
  }

  const exits = room.exits as Partial<Record<Direction, RoomExit>>;
  const exit = exits[dir];
  if (!exit || (exit.secret && !(room.state as { secretRevealed?: boolean }).secretRevealed)) {
    return ["You can't go that way."];
  }

  if (exit.locked) {
    const flags = run.flags as { keys?: string[] };
    const heldKeys = flags.keys ?? [];
    if (!exit.requiresKey || !heldKeys.includes(exit.requiresKey)) {
      return ["The door is locked. You'll need a key."];
    }
  }

  const targetRoom = await getRoomByIndex(run.id, exit.targetIndex);
  if (!targetRoom) return ["Something is wrong with that passage. It doesn't lead anywhere."];

  if (!targetRoom.discovered) {
    await db.update(roomsTable).set({ discovered: true }).where(eq(roomsTable.id, targetRoom.id));
  }

  return moveToRoom(character, run, targetRoom);
}

export async function handleExplore(character: CharacterSnapshot, run: DungeonRunRow, room: RoomRow): Promise<string[]> {
  const exits = usableExits(room);
  if (exits.length === 0) return ["There's nowhere left to explore from here."];
  if (exits.length === 1) {
    return handleMove(character, run, room, exits[0][0]);
  }
  return ["Multiple paths lead onward.", "", "EXITS:", exits.map(([dir]) => dir.toUpperCase()).join(", "), "", "Use `move <direction>` to choose one."];
}

export async function handleSearch(run: DungeonRunRow, room: RoomRow, target: string): Promise<string[]> {
  const exits = room.exits as Partial<Record<Direction, RoomExit>>;
  const secretExit = Object.values(exits).find((e) => e.secret);
  if (!secretExit) {
    return [`You search ${target} and find nothing unusual.`];
  }

  const state = room.state as { secretRevealed?: boolean };
  if (state.secretRevealed) {
    return ["You've already found what's hidden here."];
  }

  await db
    .update(roomsTable)
    .set({ state: { ...(room.state as object), secretRevealed: true } })
    .where(eq(roomsTable.id, room.id));

  return ["You notice something strange.", "There are scratches along the stone — and a switch, half-hidden."];
}

export async function handlePull(run: DungeonRunRow, room: RoomRow, target: string): Promise<string[]> {
  const state = room.state as { secretRevealed?: boolean };
  if (!state.secretRevealed) {
    return [`You find nothing to pull on ${target}.`];
  }

  const exits = room.exits as Partial<Record<Direction, RoomExit>>;
  const secretDirEntry = (Object.entries(exits) as [Direction, RoomExit][]).find(([, e]) => e.secret);
  if (!secretDirEntry) return ["Nothing happens."];

  const [, secretExit] = secretDirEntry;
  const secretRoom = await getRoomByIndex(run.id, secretExit.targetIndex);
  if (secretRoom && !secretRoom.discovered) {
    await db.update(roomsTable).set({ discovered: true }).where(eq(roomsTable.id, secretRoom.id));
  }

  return ["CLICK.", "A section of the wall slides away.", "", "SECRET PASSAGE DISCOVERED."];
}

export async function handleTake(character: CharacterSnapshot, run: DungeonRunRow, room: RoomRow, target: string): Promise<string[]> {
  const normalizedTarget = target.toLowerCase();
  const state = room.state as {
    keyItem?: string;
    keyTaken?: boolean;
    treasureItem?: RolledItem;
    treasureTaken?: boolean;
    rewardSource?: "treasure" | "secret_area";
  };

  if (state.keyItem && !state.keyTaken && normalizedTarget.includes("key")) {
    const flags = run.flags as { keys?: string[] };
    const keys = [...(flags.keys ?? []), state.keyItem];
    await db.update(dungeonRuns).set({ flags: { ...flags, keys } }).where(eq(dungeonRuns.id, run.id));
    await db.update(roomsTable).set({ state: { ...(room.state as object), keyTaken: true } }).where(eq(roomsTable.id, room.id));
    return ["You take the Rusty Key."];
  }

  if (state.treasureItem && !state.treasureTaken) {
    const item = state.treasureItem;
    await grantRolledItemToCharacter(character.id, item);
    await db.update(roomsTable).set({ state: { ...(room.state as object), treasureTaken: true } }).where(eq(roomsTable.id, room.id));

    const lines = [`You discover:`, "", item.name.toUpperCase(), "", `RARITY: ${item.rarity.toUpperCase()}`];

    if (state.rewardSource) {
      const solEstimate = estimateTreasureSol(item.rarity, state.rewardSource);
      if (solEstimate > 0) {
        await logRewardEvent(character.id, state.rewardSource, item.templateKey, 0, 0, solEstimate);
        lines.push("", `ESTIMATED REWARD: ${solEstimate} SOL`, "REWARD STATUS: PENDING");
      }
    }

    return lines;
  }

  return [`There's no "${target}" here to take.`];
}

export async function handleDrop(character: CharacterSnapshot, target: string): Promise<string[]> {
  const held = await findInventoryItemByName(character.id, target);
  if (!held) return [`You aren't carrying "${target}".`];

  await db.delete(inventory).where(eq(inventory.id, held.inventoryId));
  return [`You drop ${held.name}.`];
}

export type InventoryItemDetails = {
  inventoryId: string;
  itemInstanceId: string;
  name: string;
  slot: string;
  equipped: boolean;
  equippedSlot: string | null;
  rarity: string;
  attributes: RolledAttributes;
  description: string;
  foundIn: string | null;
};

export async function findInventoryItemByName(
  characterId: string,
  namePart: string,
): Promise<InventoryItemDetails | undefined> {
  const rows = await db.query.inventory.findMany({ where: eq(inventory.characterId, characterId) });
  for (const row of rows) {
    const instance = await db.query.itemInstances.findFirst({ where: eq(itemInstances.id, row.itemInstanceId) });
    if (!instance) continue;
    const template = await db.query.items.findFirst({ where: eq(items.id, instance.itemId) });
    if (!template) continue;
    if (template.name.toLowerCase().includes(namePart.toLowerCase())) {
      return {
        inventoryId: row.id,
        itemInstanceId: instance.id,
        name: template.name,
        slot: template.slot,
        equipped: row.equipped,
        equippedSlot: row.equippedSlot,
        rarity: instance.rarity,
        attributes: instance.rolledAttributes as RolledAttributes,
        description: template.description,
        foundIn: instance.foundIn,
      };
    }
  }
  return undefined;
}

// The physical slot an item category occupies once equipped — mirrors the
// mapping in character-actions.ts's resolveEquipmentSlot, but read-only
// lookups (like inspect/compare) don't need the accessory_1-vs-2 tie-break.
export function primaryEquipmentSlotFor(itemSlot: string): string {
  return itemSlot === "accessory" ? "accessory_1" : itemSlot;
}

export async function findEquippedInSlot(characterId: string, equipmentSlot: string): Promise<InventoryItemDetails | undefined> {
  const rows = await db.query.inventory.findMany({
    where: eq(inventory.characterId, characterId),
  });
  for (const row of rows) {
    if (!row.equipped || row.equippedSlot !== equipmentSlot) continue;
    const instance = await db.query.itemInstances.findFirst({ where: eq(itemInstances.id, row.itemInstanceId) });
    if (!instance) continue;
    const template = await db.query.items.findFirst({ where: eq(items.id, instance.itemId) });
    if (!template) continue;
    return {
      inventoryId: row.id,
      itemInstanceId: instance.id,
      name: template.name,
      slot: template.slot,
      equipped: true,
      equippedSlot: row.equippedSlot,
      rarity: instance.rarity,
      attributes: instance.rolledAttributes as RolledAttributes,
      description: template.description,
      foundIn: instance.foundIn,
    };
  }
  return undefined;
}

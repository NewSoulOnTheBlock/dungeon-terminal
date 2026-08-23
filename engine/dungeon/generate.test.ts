import { describe, it, expect } from "vitest";
import { generateDungeon } from "./generate";
import type { Direction, RoomExit } from "../types";

describe("generateDungeon", () => {
  it("is fully deterministic given the same seed", () => {
    const a = generateDungeon("seed-a");
    const b = generateDungeon("seed-a");
    expect(a).toEqual(b);
  });

  it("produces a different layout for a different seed", () => {
    const a = generateDungeon("seed-a");
    const b = generateDungeon("seed-b");
    expect(a).not.toEqual(b);
  });

  it("has exactly one entrance and one boss room", () => {
    const dungeon = generateDungeon("seed-structure");
    expect(dungeon.entranceIndex).toBe(0);
    const bossRooms = dungeon.rooms.filter((r) => r.kind === "boss_room");
    expect(bossRooms).toHaveLength(1);
    expect(bossRooms[0].indexInDungeon).toBe(dungeon.bossRoomIndex);
  });

  it("every non-entrance, non-secret room is reachable from the entrance via cardinal exits", () => {
    const dungeon = generateDungeon("seed-connectivity");
    const cardinals: Direction[] = ["north", "south", "east", "west"];

    const roomsByIndex = new Map(dungeon.rooms.map((r) => [r.indexInDungeon, r]));
    const visited = new Set<number>([dungeon.entranceIndex]);
    const queue = [dungeon.entranceIndex];

    while (queue.length > 0) {
      const current = queue.shift()!;
      const room = roomsByIndex.get(current)!;
      for (const dir of cardinals) {
        const exit = (room.exits as Partial<Record<Direction, RoomExit>>)[dir];
        if (exit && !visited.has(exit.targetIndex)) {
          visited.add(exit.targetIndex);
          queue.push(exit.targetIndex);
        }
      }
    }

    const nonSecretRooms = dungeon.rooms.filter((r) => r.kind !== "secret");
    for (const room of nonSecretRooms) {
      expect(visited.has(room.indexInDungeon)).toBe(true);
    }
  });

  it("places a guaranteed key in the entrance room whenever a locked door exists", () => {
    const dungeon = generateDungeon("seed-lock-check");
    const hasLockedDoor = dungeon.rooms.some((r) =>
      Object.values(r.exits as Record<string, RoomExit>).some((e) => e.locked),
    );
    const entrance = dungeon.rooms[dungeon.entranceIndex];
    if (hasLockedDoor) {
      expect(entrance.state.keyItem).toBeDefined();
    }
  });

  it("the secret room is undiscovered by default and reachable only via a secret exit", () => {
    const dungeon = generateDungeon("seed-secret");
    const secretRoom = dungeon.rooms.find((r) => r.kind === "secret");
    expect(secretRoom).toBeDefined();
    expect(secretRoom!.discovered).toBe(false);

    const referencingExits = dungeon.rooms.flatMap((r) => Object.values(r.exits as Record<string, RoomExit>));
    const secretExit = referencingExits.find((e) => e.targetIndex === secretRoom!.indexInDungeon);
    expect(secretExit?.secret).toBe(true);
  });

  it("only the entrance starts discovered — real fog of war, not the whole tree revealed upfront", () => {
    const dungeon = generateDungeon("seed-fog");
    for (const room of dungeon.rooms) {
      expect(room.discovered).toBe(room.indexInDungeon === dungeon.entranceIndex);
    }
  });
});

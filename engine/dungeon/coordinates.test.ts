import { describe, it, expect } from "vitest";
import { computeRoomCoordinates, boundingBox } from "./coordinates";
import { generateDungeon } from "./generate";

describe("computeRoomCoordinates", () => {
  it("places the entrance at the origin", () => {
    const dungeon = generateDungeon("coord-seed-1");
    const coords = computeRoomCoordinates(dungeon.rooms, dungeon.entranceIndex);
    expect(coords.get(dungeon.entranceIndex)).toEqual({ x: 0, y: 0 });
  });

  it("assigns every room a coordinate", () => {
    const dungeon = generateDungeon("coord-seed-2");
    const coords = computeRoomCoordinates(dungeon.rooms, dungeon.entranceIndex);
    expect(coords.size).toBe(dungeon.rooms.length);
  });

  it("keeps cardinal-direction neighbors exactly one step apart", () => {
    // "down" is deliberately excluded: it's not a real cardinal direction —
    // the secret room is placed diagonally (see DIRECTION_DELTA) to reduce
    // collision risk with a room's actual cardinal neighbors. This applies
    // both to the flagged forward secret exit and its unflagged reciprocal
    // back-exit, so this checks by direction, not by the `secret` flag.
    const dungeon = generateDungeon("coord-seed-3");
    const coords = computeRoomCoordinates(dungeon.rooms, dungeon.entranceIndex);

    for (const room of dungeon.rooms) {
      const from = coords.get(room.indexInDungeon)!;
      for (const [dir, exit] of Object.entries(room.exits)) {
        if (dir === "down") continue;
        const to = coords.get(exit.targetIndex)!;
        const dx = Math.abs(to.x - from.x);
        const dy = Math.abs(to.y - from.y);
        expect(dx + dy).toBe(1); // exactly one cardinal step, no diagonals or skips
      }
    }
  });

  it("produces a bounding box that contains every room", () => {
    const dungeon = generateDungeon("coord-seed-4");
    const coords = computeRoomCoordinates(dungeon.rooms, dungeon.entranceIndex);
    const box = boundingBox(coords);
    for (const { x, y } of coords.values()) {
      expect(x).toBeGreaterThanOrEqual(box.minX);
      expect(x).toBeLessThanOrEqual(box.maxX);
      expect(y).toBeGreaterThanOrEqual(box.minY);
      expect(y).toBeLessThanOrEqual(box.maxY);
    }
  });

  it("keeps coordinate collisions bounded across many seeds", () => {
    // The tree isn't guaranteed planar when embedded on a 2D grid, so two
    // rooms can land on the same cell — measured empirically at ~10-12% of
    // rooms across 200 seeds. This is accepted as a known, cosmetic
    // limitation (the renderer shows a merged marker for overlapping cells)
    // rather than reworking dungeon generation into a full collision-
    // avoiding layout algorithm. This test guards against that rate
    // silently climbing much higher if the generator's shape changes.
    let totalRooms = 0;
    let totalCollisions = 0;

    for (let seed = 0; seed < 200; seed++) {
      const dungeon = generateDungeon(`collision-check-${seed}`);
      const coords = computeRoomCoordinates(dungeon.rooms, dungeon.entranceIndex);
      const seen = new Set<string>();
      for (const { x, y } of coords.values()) {
        const key = `${x},${y}`;
        if (seen.has(key)) totalCollisions++;
        seen.add(key);
      }
      totalRooms += dungeon.rooms.length;
    }

    const collisionRate = totalCollisions / totalRooms;
    expect(collisionRate).toBeLessThan(0.2);
  });
});

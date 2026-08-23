import type { Direction, RoomExit } from "../types";

export type RoomCoordinate = { x: number; y: number };

export type RoomLike = {
  indexInDungeon: number;
  exits: Partial<Record<Direction, RoomExit>>;
};

// "down" (the secret room's exit) isn't a real 2D direction — it's placed
// diagonally so it doesn't collide with a room's actual cardinal neighbors.
const DIRECTION_DELTA: Record<Direction, RoomCoordinate> = {
  north: { x: 0, y: -1 },
  south: { x: 0, y: 1 },
  east: { x: 1, y: 0 },
  west: { x: -1, y: 0 },
  down: { x: 1, y: 1 },
};

// Derives a 2D grid position for every room from the existing directional
// graph (the generator itself has no notion of coordinates — it's a tree of
// direction-labeled edges). Since the tree isn't guaranteed planar, two
// rooms can in principle land on the same cell; this is accepted as a rare,
// cosmetic limitation rather than reworking dungeon generation into a
// full collision-avoiding grid layout algorithm. See coordinates.test.ts for
// the empirical collision rate this produces in practice.
export function computeRoomCoordinates(rooms: RoomLike[], entranceIndex: number): Map<number, RoomCoordinate> {
  const byIndex = new Map(rooms.map((r) => [r.indexInDungeon, r]));
  const coords = new Map<number, RoomCoordinate>();
  coords.set(entranceIndex, { x: 0, y: 0 });

  const visited = new Set([entranceIndex]);
  const queue = [entranceIndex];

  while (queue.length > 0) {
    const currentIndex = queue.shift()!;
    const room = byIndex.get(currentIndex);
    const currentCoord = coords.get(currentIndex);
    if (!room || !currentCoord) continue;

    for (const [dir, exit] of Object.entries(room.exits) as [Direction, RoomExit][]) {
      if (exit.secret || visited.has(exit.targetIndex)) continue;
      const delta = DIRECTION_DELTA[dir];
      coords.set(exit.targetIndex, { x: currentCoord.x + delta.x, y: currentCoord.y + delta.y });
      visited.add(exit.targetIndex);
      queue.push(exit.targetIndex);
    }
  }

  // Secret exits are handled in a second pass since they're deliberately
  // skipped by the main traversal above (a secret room shouldn't be reached
  // the same way a normal room is).
  for (const room of rooms) {
    const coord = coords.get(room.indexInDungeon);
    if (!coord) continue;
    for (const [dir, exit] of Object.entries(room.exits) as [Direction, RoomExit][]) {
      if (!exit.secret || coords.has(exit.targetIndex)) continue;
      const delta = DIRECTION_DELTA[dir];
      coords.set(exit.targetIndex, { x: coord.x + delta.x, y: coord.y + delta.y });
    }
  }

  return coords;
}

export function boundingBox(coords: Map<number, RoomCoordinate>): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const { x, y } of coords.values()) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

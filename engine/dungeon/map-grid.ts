import { computeRoomCoordinates, boundingBox, type RoomLike } from "./coordinates";
import type { RoomKind } from "../types";

export type MapRoomInfo = RoomLike & {
  indexInDungeon: number;
  kind: RoomKind;
  discovered: boolean;
};

export type MapCell =
  | { type: "empty" }
  | {
      type: "room";
      roomIndex: number;
      roomKind: RoomKind;
      isCurrent: boolean;
      overlapCount: number;
    }
  | { type: "corridor-h" }
  | { type: "corridor-v" };

export type MapGrid = {
  width: number;
  height: number;
  cells: MapCell[][]; // [row][col]; row 0 is the northernmost (min y) row
};

const EMPTY_CELL: MapCell = { type: "empty" };

// Builds a renderable grid from the room graph, restricted to discovered
// rooms only (fog of war) — coordinates are derived from the full graph for
// consistency, but anything not yet visited simply never gets a cell.
// Uses a "doubled" grid (room cells on even indices, corridor-connector
// cells on the odd indices between them) so a single character can show the
// passage between two adjacent rooms, matching a classic roguelike minimap.
export function buildMapGrid(rooms: MapRoomInfo[], entranceIndex: number, currentRoomIndex: number): MapGrid {
  const discoveredRooms = rooms.filter((r) => r.discovered);
  if (discoveredRooms.length === 0) {
    return { width: 1, height: 1, cells: [[EMPTY_CELL]] };
  }

  const coords = computeRoomCoordinates(rooms, entranceIndex);
  const discoveredCoords = new Map([...coords].filter(([index]) => discoveredRooms.some((r) => r.indexInDungeon === index)));
  const box = boundingBox(discoveredCoords);

  const cols = box.maxX - box.minX + 1;
  const rows = box.maxY - box.minY + 1;
  const width = cols * 2 - 1;
  const height = rows * 2 - 1;

  const cells: MapCell[][] = Array.from({ length: height }, () => Array.from({ length: width }, () => ({ ...EMPTY_CELL })));

  // Track every room assigned to a doubled-grid cell, so collisions (rare,
  // see coordinates.test.ts) can be surfaced as an overlap count rather than
  // silently overwriting one room with another.
  const roomsAtCell = new Map<string, MapRoomInfo[]>();
  for (const room of discoveredRooms) {
    const coord = discoveredCoords.get(room.indexInDungeon);
    if (!coord) continue;
    const key = `${coord.x},${coord.y}`;
    const bucket = roomsAtCell.get(key) ?? [];
    bucket.push(room);
    roomsAtCell.set(key, bucket);
  }

  for (const [key, roomsHere] of roomsAtCell) {
    const [xStr, yStr] = key.split(",");
    const gridCol = (Number(xStr) - box.minX) * 2;
    const gridRow = (Number(yStr) - box.minY) * 2;
    const primary = roomsHere[roomsHere.length - 1];
    cells[gridRow][gridCol] = {
      type: "room",
      roomIndex: primary.indexInDungeon,
      roomKind: primary.kind,
      isCurrent: roomsHere.some((r) => r.indexInDungeon === currentRoomIndex),
      overlapCount: roomsHere.length,
    };
  }

  // Corridor connectors: only drawn between two rooms that are BOTH
  // discovered (an undiscovered neighbor's existence isn't revealed by a
  // dangling connector) and that ended up on distinct, adjacent cells.
  for (const room of discoveredRooms) {
    const fromCoord = discoveredCoords.get(room.indexInDungeon);
    if (!fromCoord) continue;
    for (const exit of Object.values(room.exits)) {
      if (exit.secret) continue;
      const targetRoom = discoveredRooms.find((r) => r.indexInDungeon === exit.targetIndex);
      if (!targetRoom) continue;
      const toCoord = discoveredCoords.get(exit.targetIndex);
      if (!toCoord || (fromCoord.x === toCoord.x && fromCoord.y === toCoord.y)) continue;

      const midCol = (fromCoord.x + toCoord.x - 2 * box.minX);
      const midRow = (fromCoord.y + toCoord.y - 2 * box.minY);
      if (midRow < 0 || midRow >= height || midCol < 0 || midCol >= width) continue;

      const isHorizontal = fromCoord.y === toCoord.y;
      cells[midRow][midCol] = { type: isHorizontal ? "corridor-h" : "corridor-v" };
    }
  }

  return { width, height, cells };
}

import { describe, it, expect } from "vitest";
import { buildMapGrid, type MapRoomInfo } from "./map-grid";

// A small synthetic 3-room line: entrance(0) -east-> chamber(1) -east-> boss(2),
// with room 2 left undiscovered, so it should not appear on the grid.
const rooms: MapRoomInfo[] = [
  { indexInDungeon: 0, kind: "chamber", discovered: true, exits: { east: { targetIndex: 1 } } },
  { indexInDungeon: 1, kind: "corridor", discovered: true, exits: { west: { targetIndex: 0 }, east: { targetIndex: 2 } } },
  { indexInDungeon: 2, kind: "boss_room", discovered: false, exits: { west: { targetIndex: 1 } } },
];

function countCellsOfType(grid: ReturnType<typeof buildMapGrid>, type: string) {
  return grid.cells.flat().filter((c) => c.type === type).length;
}

describe("buildMapGrid", () => {
  it("only includes discovered rooms", () => {
    const grid = buildMapGrid(rooms, 0, 0);
    const roomCells = grid.cells.flat().filter((c) => c.type === "room");
    expect(roomCells).toHaveLength(2);
    expect(roomCells.some((c) => c.type === "room" && c.roomIndex === 2)).toBe(false);
  });

  it("marks the current room", () => {
    const grid = buildMapGrid(rooms, 0, 1);
    const currentCell = grid.cells.flat().find((c) => c.type === "room" && c.isCurrent);
    expect(currentCell).toBeDefined();
    if (currentCell?.type === "room") expect(currentCell.roomIndex).toBe(1);
  });

  it("draws a corridor connector between two adjacent discovered rooms", () => {
    const grid = buildMapGrid(rooms, 0, 0);
    expect(countCellsOfType(grid, "corridor-h")).toBeGreaterThanOrEqual(1);
  });

  it("does not draw a connector toward an undiscovered room", () => {
    // Only entrance(0) and chamber(1) discovered; chamber's east exit leads
    // to the undiscovered boss room — grid should be exactly 3 cells wide
    // (room, corridor, room), not extend toward the hidden room.
    const grid = buildMapGrid(rooms, 0, 0);
    expect(grid.width).toBe(3);
  });

  it("reports overlapCount of 1 when no collision occurs", () => {
    const grid = buildMapGrid(rooms, 0, 0);
    const roomCells = grid.cells.flat().filter((c) => c.type === "room");
    for (const cell of roomCells) {
      if (cell.type === "room") expect(cell.overlapCount).toBe(1);
    }
  });

  it("returns a minimal grid when nothing is discovered", () => {
    const undiscoveredRooms: MapRoomInfo[] = rooms.map((r) => ({ ...r, discovered: false }));
    const grid = buildMapGrid(undiscoveredRooms, 0, 0);
    expect(grid.cells.flat().every((c) => c.type === "empty")).toBe(true);
  });
});

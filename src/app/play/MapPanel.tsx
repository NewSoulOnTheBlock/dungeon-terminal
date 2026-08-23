export type MapCell =
  | { type: "empty" }
  | { type: "room"; roomIndex: number; roomKind: string; isCurrent: boolean; overlapCount: number }
  | { type: "corridor-h" }
  | { type: "corridor-v" };

export type MapGrid = {
  width: number;
  height: number;
  cells: MapCell[][];
};

const ROOM_KIND_SYMBOL: Record<string, string> = {
  chamber: ".",
  corridor: ".",
  treasure: "$",
  boss_room: "B",
  secret: "!",
};

function cellDisplay(cell: MapCell): { char: string; color: string } {
  if (cell.type === "empty") return { char: " ", color: "transparent" };
  if (cell.type === "corridor-h") return { char: "─", color: "var(--fg-dim)" };
  if (cell.type === "corridor-v") return { char: "│", color: "var(--fg-dim)" };

  if (cell.isCurrent) return { char: "@", color: "var(--amber)" };
  if (cell.overlapCount > 1) return { char: "*", color: "var(--fg-bright)" };
  if (cell.roomKind === "boss_room") return { char: "B", color: "var(--red)" };
  if (cell.roomKind === "treasure") return { char: "$", color: "var(--amber)" };
  if (cell.roomKind === "secret") return { char: "!", color: "var(--fg-bright)" };
  return { char: ROOM_KIND_SYMBOL[cell.roomKind] ?? ".", color: "var(--fg)" };
}

export function MapPanel({ map }: { map: MapGrid | null }) {
  return (
    <div
      style={{
        width: 220,
        flexShrink: 0,
        borderRight: "1px solid var(--border)",
        padding: "1rem",
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
        overflow: "auto",
      }}
    >
      <span style={{ color: "var(--fg-dim)", fontSize: "0.75rem" }}>MAP</span>

      <div style={{ lineHeight: 1.1, fontSize: "1rem" }}>
        {map ? (
          map.cells.map((row, rowIndex) => (
            <div key={rowIndex} style={{ whiteSpace: "pre" }}>
              {row.map((cell, colIndex) => {
                const { char, color } = cellDisplay(cell);
                return (
                  <span key={colIndex} style={{ color }}>
                    {char}
                  </span>
                );
              })}
            </div>
          ))
        ) : (
          <span style={{ color: "var(--fg-dim)" }}>...</span>
        )}
      </div>

      <div style={{ fontSize: "0.7rem", color: "var(--fg-dim)", display: "flex", flexDirection: "column", gap: "0.15rem" }}>
        <span><span style={{ color: "var(--amber)" }}>@</span> you</span>
        <span><span style={{ color: "var(--red)" }}>B</span> boss</span>
        <span><span style={{ color: "var(--amber)" }}>$</span> treasure</span>
        <span><span style={{ color: "var(--fg-bright)" }}>!</span> secret</span>
      </div>
    </div>
  );
}

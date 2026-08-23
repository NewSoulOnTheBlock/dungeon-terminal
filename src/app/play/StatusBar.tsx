export type CharacterState = {
  name: string;
  class: string;
  level: number;
  xp: number;
  gold: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
};

function bar(current: number, max: number, width = 12): string {
  const ratio = max <= 0 ? 0 : Math.max(0, Math.min(1, current / max));
  const filled = Math.round(ratio * width);
  return "█".repeat(filled) + "░".repeat(width - filled);
}

export function StatusBar({ character, connected }: { character: CharacterState | null; connected: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "1.5rem",
        alignItems: "center",
        borderBottom: "1px solid var(--border)",
        padding: "0.6rem 1rem",
        fontSize: "0.8rem",
        color: "var(--fg-dim)",
      }}
    >
      <span style={{ color: connected ? "var(--fg)" : "var(--red)" }}>{connected ? "● connected" : "○ disconnected"}</span>
      {character && (
        <>
          <span style={{ color: "var(--fg-bright)" }}>
            {character.name} — LV{character.level} {character.class.toUpperCase()}
          </span>
          <span>
            HP {bar(character.hp, character.maxHp)} {character.hp}/{character.maxHp}
          </span>
          <span>
            MANA {bar(character.mana, character.maxMana)} {character.mana}/{character.maxMana}
          </span>
          <span>GOLD {character.gold}</span>
          <span>XP {character.xp}</span>
        </>
      )}
    </div>
  );
}

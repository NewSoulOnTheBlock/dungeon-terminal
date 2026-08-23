import { resolveVerb, type CommandDefinition } from "./registry";
import { pick, type Rng } from "../rng";

export type ParsedCommand =
  | { kind: "empty" }
  | { kind: "unknown"; raw: string; verbAttempted: string }
  | { kind: "missing_target"; command: CommandDefinition; raw: string }
  | { kind: "command"; command: CommandDefinition; target: string; raw: string };

export function parseCommand(input: string): ParsedCommand {
  const raw = input.trim().replace(/^>\s*/, "");
  if (raw.length === 0) return { kind: "empty" };

  const parts = raw.split(/\s+/);
  const verbToken = parts[0].toLowerCase();
  const target = parts.slice(1).join(" ").trim();

  const command = resolveVerb(verbToken);
  if (!command) {
    return { kind: "unknown", raw, verbAttempted: verbToken };
  }

  if (command.requiresTarget && target.length === 0) {
    return { kind: "missing_target", command, raw };
  }

  return { kind: "command", command, target, raw };
}

const UNKNOWN_COMMAND_FLAVOR = [
  "The dungeon does not recognize that word. It recognizes very few words.",
  "Nothing happens. Somewhere, something laughs quietly.",
  "That means nothing here. It might mean something, somewhere else.",
  "The terminal blinks, unimpressed.",
];

const MISSING_TARGET_FLAVOR: Record<string, string[]> = {
  attack: ["ATTACK WHAT?", "The dungeon does not appreciate your enthusiasm."],
  inspect: ["Inspect what, exactly?"],
  take: ["Take what? Be specific. The dark doesn't do guesswork."],
  equip: ["Equip what?"],
  use: ["Use what?"],
};

export function unknownCommandFlavor(rng: Rng): string {
  return pick(rng, UNKNOWN_COMMAND_FLAVOR);
}

export function missingTargetFlavor(verb: string, rng: Rng): string {
  const pool = MISSING_TARGET_FLAVOR[verb];
  if (pool) return pick(rng, pool);
  return `${verb.toUpperCase()} WHAT?`;
}

import { generateNarration } from "./client";
import { listCommands } from "@engine/commands/registry";

export type ParsedIntent = {
  verb: string;
  target: string;
};

const SYSTEM_PROMPT = `You are a command interpreter for a text-based dungeon RPG. The player just typed something that isn't a recognized command verb. Your job is to map their free-text intent onto ONE of the game's existing commands — you never invent new commands, items, exits, or mechanics that aren't listed.

Respond with ONLY a single JSON object and nothing else — no markdown fences, no explanation. Shape:
{"verb": "<one of the listed command names, or null if nothing reasonably matches>", "target": "<the target text implied by the input, or an empty string if the command needs no target>"}

Examples:
- "I want to sneak up and hit the goblin" with "attack" available -> {"verb": "attack", "target": "goblin"}
- "climb onto the roof" with none of the commands applicable -> {"verb": null, "target": ""}
- "let me see what's in my bag" with "inventory" available -> {"verb": "inventory", "target": ""}`;

function buildUserPrompt(rawInput: string, context: IntentContext): string {
  const commandList = listCommands()
    .map((c) => `${c.verb} (aliases: ${c.aliases.join(", ") || "none"}) — ${c.usage} — ${c.summary}`)
    .join("\n");

  const contextLines = [
    `Exits available: ${context.exits.length > 0 ? context.exits.join(", ") : "none"}`,
    `In combat: ${context.inCombat ? "yes" : "no"}`,
    `Enemy present: ${context.enemyName ?? "none"}`,
  ].join("\n");

  return `Available commands:\n${commandList}\n\nCurrent context:\n${contextLines}\n\nPlayer typed: "${rawInput}"`;
}

export type IntentContext = {
  exits: string[];
  inCombat: boolean;
  enemyName: string | null;
};

function extractJson(text: string): unknown | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

// Only called when the fast, deterministic verb parser fails to recognize
// the input — this is a fallback, not the primary path, so most commands
// (move, attack, look, ...) never pay an LLM round-trip. The LLM's only job
// is picking an existing verb + extracting a target string; it never
// resolves the action itself — that still goes through the same validated
// dispatch pipeline as a normally-typed command.
export async function parseNaturalLanguageIntent(rawInput: string, context: IntentContext): Promise<ParsedIntent | null> {
  const userPrompt = buildUserPrompt(rawInput, context);
  const result = await generateNarration(SYSTEM_PROMPT, userPrompt, 0.2);
  if (!result) return null;

  const parsed = extractJson(result) as { verb?: unknown; target?: unknown } | null;
  if (!parsed || typeof parsed.verb !== "string") return null;

  return {
    verb: parsed.verb,
    target: typeof parsed.target === "string" ? parsed.target : "",
  };
}

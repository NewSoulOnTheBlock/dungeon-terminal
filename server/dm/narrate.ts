import { generateNarration } from "./client";

const PERSONA = `You are the narrating intelligence behind an ancient terminal that runs a dark, mysterious dungeon crawler. Your voice is dry, atmospheric, and slightly irreverent — classic dark fantasy crossed with a UNIX terminal that has opinions. You occasionally break the fourth wall in subtle ways, as if the dungeon itself is aware of the player.

Rules you must always follow:
- Output 1-3 short sentences of prose only. No headers, no lists, no markdown, no quotation marks around the whole thing.
- Never invent specific numbers (damage, HP, gold, XP) — those are handled elsewhere and you must not mention or imply any.
- Never invent new items, exits, or mechanics that weren't given to you in the context.
- Stay grounded in the exact context provided. Elaborate the mood and atmosphere, not the facts.`;

async function narrate(userPrompt: string, fallback: string): Promise<string> {
  const result = await generateNarration(PERSONA, userPrompt);
  return result ?? fallback;
}

export async function narrateRoom(params: {
  baseDescription: string;
  roomKind: string;
  characterName: string;
  characterClass: string;
  isBossRoom: boolean;
}): Promise<string> {
  const prompt = `The player, ${params.characterName} the ${params.characterClass}, enters a ${params.roomKind.replace("_", " ")}${params.isBossRoom ? " — this is the dungeon's boss chamber" : ""}. Base description: "${params.baseDescription}". Rewrite this as atmospheric prose in your voice, staying true to these facts.`;
  return narrate(prompt, params.baseDescription);
}

export async function narrateEncounterIntro(params: {
  baseDescription: string;
  enemyName: string;
  isBoss: boolean;
}): Promise<string> {
  const prompt = `The player just encountered ${params.isBoss ? "the boss, " : "an enemy, "}${params.enemyName}. Base description: "${params.baseDescription}". Rewrite this as a tense, atmospheric moment in your voice, staying true to these facts. Do not mention HP or stats.`;
  return narrate(prompt, params.baseDescription);
}

export async function narrateVictory(params: { enemyName: string; isBoss: boolean }): Promise<string | null> {
  const prompt = `The player just defeated ${params.isBoss ? "the boss " : ""}${params.enemyName} in combat. Write one short atmospheric sentence marking the moment. Do not mention numbers, XP, gold, or loot.`;
  return generateNarration(PERSONA, prompt);
}

export async function narrateUnknownCommand(attemptedVerb: string, fallback: string): Promise<string> {
  const prompt = `The player typed a command starting with "${attemptedVerb}", which the dungeon terminal doesn't recognize. Write a short, dryly witty in-character response refusing the command, as if the ancient terminal itself is unimpressed.`;
  return narrate(prompt, fallback);
}

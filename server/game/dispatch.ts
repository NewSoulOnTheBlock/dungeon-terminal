import { parseCommand, unknownCommandFlavor, missingTargetFlavor } from "@engine/commands/parser";
import { resolveVerb, type CommandDefinition } from "@engine/commands/registry";
import { loadCharacter, ensureActiveDungeonRun, getRoom, getActiveCombat, getEnemyInRoom, type CharacterSnapshot, type DungeonRunRow, type RoomRow } from "./state";
import { handleLook, handleInspect, handleMove, handleExplore, handleSearch, handlePull, handleTake, handleDrop, handleMap } from "./movement";
import { handleAttack, handleDefend, handleCast, handleFlee } from "./combat";
import {
  handleStats,
  handleSkills,
  handleInventory,
  handleQuests,
  handleHelp,
  handleSave,
  handleRest,
  handleEquip,
  handleUnequip,
  handleUse,
} from "./character-actions";
import { narrateUnknownCommand } from "../dm/narrate";
import { parseNaturalLanguageIntent } from "../dm/intent";
import { getEnemyDefinition } from "@engine/enemies/library";
import type { Direction, RoomExit } from "@engine/types";

const rng = () => Math.random();

const COMBAT_ALLOWED_VERBS = new Set([
  "attack", "defend", "cast", "flee", "use",
  "look", "inspect", "stats", "inventory", "skills", "help", "quests", "map", "save",
]);

async function runCommand(
  character: CharacterSnapshot,
  run: DungeonRunRow,
  room: RoomRow,
  command: CommandDefinition,
  target: string,
): Promise<string[]> {
  const activeCombat = await getActiveCombat(character.id);
  if (activeCombat && !COMBAT_ALLOWED_VERBS.has(command.verb)) {
    return ["Not while something is trying to kill you.", "(attack, defend, cast, flee, use, look, inspect, stats)"];
  }

  switch (command.verb) {
    case "help":
      return handleHelp();
    case "look":
      return handleLook(room, character);
    case "inspect":
      return handleInspect(room, target, character);
    case "map":
      return handleMap(run);
    case "stats":
      return handleStats(character);
    case "skills":
      return handleSkills(character);
    case "quests":
      return handleQuests(character);
    case "inventory":
      return handleInventory(character);
    case "save":
      return handleSave();

    case "move":
      return handleMove(character, run, room, target);
    case "explore":
      return handleExplore(character, run, room);
    case "descend":
      return handleExplore(character, run, room);

    case "search":
      return handleSearch(run, room, target);
    case "pull":
      return handlePull(run, room, target);
    case "take":
      return handleTake(character, run, room, target);
    case "drop":
      return handleDrop(character, target);
    case "equip":
      return handleEquip(character, target);
    case "unequip":
      return handleUnequip(character, target);
    case "use":
      return handleUse(character, target);
    case "rest":
      return handleRest(character);

    case "attack":
      return handleAttack(character, run, room);
    case "defend":
      return handleDefend(character, run, room);
    case "cast":
      return handleCast(character, run, room, target);
    case "flee":
      return handleFlee(character, run, room);

    default:
      return [unknownCommandFlavor(rng)];
  }
}

async function tryNaturalLanguageFallback(
  character: CharacterSnapshot,
  run: DungeonRunRow,
  room: RoomRow,
  rawInput: string,
): Promise<string[] | null> {
  const activeCombat = await getActiveCombat(character.id);
  const enemyInstance = await getEnemyInRoom(room.id);
  const enemyName = activeCombat && enemyInstance ? getEnemyDefinition(enemyInstance.enemyType).name : null;

  const exits = room.exits as Partial<Record<Direction, RoomExit>>;
  const exitNames = (Object.entries(exits) as [Direction, RoomExit][])
    .filter(([, exit]) => !exit.secret)
    .map(([dir]) => dir);

  const intent = await parseNaturalLanguageIntent(rawInput, {
    exits: exitNames,
    inCombat: Boolean(activeCombat),
    enemyName,
  });
  if (!intent) return null;

  const command = resolveVerb(intent.verb);
  if (!command) return null;

  if (command.requiresTarget && intent.target.trim().length === 0) {
    return [missingTargetFlavor(command.verb, rng)];
  }

  return runCommand(character, run, room, command, intent.target);
}

export async function dispatchCommand(characterId: string, rawInput: string): Promise<string[]> {
  const character = await loadCharacter(characterId);
  if (!character) return ["Something is wrong with your character. Try refreshing."];

  const run = await ensureActiveDungeonRun(character);
  if (!run.currentRoomId) return ["You're somewhere the dungeon doesn't recognize. Try refreshing."];
  const room = await getRoom(run.currentRoomId);
  if (!room) return ["The room around you flickers and fails to resolve. Try refreshing."];

  const parsed = parseCommand(rawInput);

  if (parsed.kind === "empty") return [];

  if (parsed.kind === "unknown") {
    // The fast, deterministic parser didn't recognize this as any known
    // verb — try mapping the free-text intent onto an existing command
    // before falling back to "I don't understand" flavor text. This only
    // fires for unrecognized input, so normal commands (move, attack, look,
    // ...) never pay an LLM round-trip.
    const nlResult = await tryNaturalLanguageFallback(character, run, room, parsed.raw);
    if (nlResult) return nlResult;

    const fallback = unknownCommandFlavor(rng);
    return [await narrateUnknownCommand(parsed.verbAttempted, fallback)];
  }

  if (parsed.kind === "missing_target") return [missingTargetFlavor(parsed.command.verb, rng)];

  return runCommand(character, run, room, parsed.command, parsed.target);
}

export type CommandCategory = "info" | "movement" | "interaction" | "combat" | "character" | "meta";

export type CommandDefinition = {
  verb: string;
  aliases: string[];
  category: CommandCategory;
  requiresTarget: boolean;
  usage: string;
  summary: string;
};

export const COMMANDS: CommandDefinition[] = [
  { verb: "help", aliases: ["?"], category: "meta", requiresTarget: false, usage: "help", summary: "List available commands." },
  { verb: "look", aliases: ["l"], category: "info", requiresTarget: false, usage: "look", summary: "Describe your surroundings." },
  { verb: "inspect", aliases: ["x", "examine"], category: "info", requiresTarget: true, usage: "inspect <target>", summary: "Examine something closely." },
  { verb: "map", aliases: [], category: "info", requiresTarget: false, usage: "map", summary: "Show rooms you've discovered." },
  { verb: "stats", aliases: ["sheet", "character", "char"], category: "character", requiresTarget: false, usage: "stats", summary: "Show your character sheet, including equipment." },
  { verb: "skills", aliases: [], category: "character", requiresTarget: false, usage: "skills", summary: "Show your class ability." },
  { verb: "quests", aliases: ["quest"], category: "character", requiresTarget: false, usage: "quests", summary: "Show quest progress." },
  { verb: "inventory", aliases: ["inv"], category: "character", requiresTarget: false, usage: "inventory", summary: "List what you're carrying." },

  { verb: "move", aliases: ["go"], category: "movement", requiresTarget: true, usage: "move <direction>", summary: "Move through an exit." },
  { verb: "explore", aliases: [], category: "movement", requiresTarget: false, usage: "explore", summary: "Advance through an unexplored exit." },
  { verb: "descend", aliases: ["enter"], category: "movement", requiresTarget: false, usage: "descend", summary: "Move deeper, when there's an obvious way forward." },

  { verb: "search", aliases: [], category: "interaction", requiresTarget: true, usage: "search <target>", summary: "Search something for hidden details." },
  { verb: "pull", aliases: [], category: "interaction", requiresTarget: true, usage: "pull <target>", summary: "Pull a lever, switch, or similar." },
  { verb: "take", aliases: ["get", "grab"], category: "interaction", requiresTarget: true, usage: "take <item>", summary: "Pick something up." },
  { verb: "drop", aliases: [], category: "interaction", requiresTarget: true, usage: "drop <item>", summary: "Drop an item from your inventory." },
  { verb: "equip", aliases: ["wield", "wear"], category: "interaction", requiresTarget: true, usage: "equip <item>", summary: "Equip a weapon, armor, or accessory." },
  { verb: "unequip", aliases: ["remove"], category: "interaction", requiresTarget: true, usage: "unequip <item>", summary: "Unequip an item." },
  { verb: "use", aliases: [], category: "interaction", requiresTarget: true, usage: "use <item>", summary: "Use a consumable item." },
  { verb: "rest", aliases: [], category: "interaction", requiresTarget: false, usage: "rest", summary: "Rest, if it's safe to." },
  { verb: "save", aliases: [], category: "meta", requiresTarget: false, usage: "save", summary: "Confirm your progress is saved." },

  { verb: "attack", aliases: ["hit", "fight"], category: "combat", requiresTarget: false, usage: "attack <target>", summary: "Attack an enemy." },
  { verb: "defend", aliases: ["block"], category: "combat", requiresTarget: false, usage: "defend", summary: "Brace for the next attack." },
  { verb: "cast", aliases: [], category: "combat", requiresTarget: false, usage: "cast <ability>", summary: "Use your class ability." },
  { verb: "flee", aliases: ["run"], category: "combat", requiresTarget: false, usage: "flee", summary: "Attempt to escape combat." },
];

const ALIAS_MAP: Map<string, string> = new Map();
for (const cmd of COMMANDS) {
  ALIAS_MAP.set(cmd.verb, cmd.verb);
  for (const alias of cmd.aliases) ALIAS_MAP.set(alias, cmd.verb);
}

export function resolveVerb(input: string): CommandDefinition | undefined {
  const canonical = ALIAS_MAP.get(input.toLowerCase());
  if (!canonical) return undefined;
  return COMMANDS.find((c) => c.verb === canonical);
}

export function listCommands(): CommandDefinition[] {
  return COMMANDS;
}

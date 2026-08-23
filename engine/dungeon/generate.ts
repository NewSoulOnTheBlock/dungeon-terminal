import { createRng, seedFromString, randomInt, pick, weightedPick } from "../rng";
import { rollLoot } from "../items/loot";
import { REGULAR_ENEMY_KEYS, BOSS_KEY, getEnemyDefinition } from "../enemies/library";
import type { Direction, GeneratedDungeon, GeneratedRoom, RoomExit } from "../types";

const CARDINAL_DIRECTIONS: Direction[] = ["north", "south", "east", "west"];
const OPPOSITE: Record<Direction, Direction> = {
  north: "south",
  south: "north",
  east: "west",
  west: "east",
  down: "down",
};

const CORRIDOR_FLAVOR = [
  "The corridor ahead disappears into darkness.",
  "Water drips somewhere you can't see.",
  "The air here is colder than it should be.",
  "Old torches line the walls, most of them dead.",
  "Something has been dragged through here, recently.",
];

const CHAMBER_FLAVOR = [
  "A wide chamber opens up, ceiling lost in shadow.",
  "Broken furniture suggests someone lived here, once.",
  "Bones are scattered across the floor, none of them fresh.",
  "A cracked statue watches the room from one corner.",
];

const TREASURE_FLAVOR = [
  "Something glimmers in the corner of the room.",
  "A chest sits against the far wall, lid slightly ajar.",
  "Coins are scattered across the floor like they fell in a hurry.",
];

const SECRET_FLAVOR = [
  "You awaken in a chamber that does not appear on any map.",
  "The walls here are smoother than the rest of the dungeon. Unnaturally so.",
];

function pickFlavor(rng: () => number, pool: string[]): string {
  return pick(rng, pool);
}

// Assigns loot rarity weights that skew rarer the deeper the room is in the
// dungeon (BFS depth from the entrance), so treasure quality tracks how far
// a player has pushed rather than being uniformly random.
function lootTableForDepth(depth: number, maxDepth: number) {
  const progress = maxDepth === 0 ? 0 : depth / maxDepth;
  return [
    { rarity: "common" as const, weight: Math.max(5, 60 - progress * 50) },
    { rarity: "uncommon" as const, weight: 30 },
    { rarity: "rare" as const, weight: 10 + progress * 30 },
    { rarity: "epic" as const, weight: progress * 20 },
    { rarity: "legendary" as const, weight: progress * 10 },
  ];
}

function enemyKeyForDepth(rng: () => number, depth: number, maxDepth: number): string {
  const progress = maxDepth === 0 ? 0 : depth / maxDepth;
  const weighted = REGULAR_ENEMY_KEYS.map((key) => {
    const def = getEnemyDefinition(key);
    const tierWeight: Record<string, number> = { common: 50, uncommon: 30, rare: 15, elite: 5 };
    // Shift weight toward tougher tiers as depth increases.
    const depthBias = def.tier === "elite" || def.tier === "rare" ? progress * 40 : (1 - progress) * 10;
    return { value: key, weight: (tierWeight[def.tier] ?? 10) + depthBias };
  });
  return weightedPick(rng, weighted);
}

export function generateDungeon(seed: string, roomCountOverride?: number): GeneratedDungeon {
  const rng = createRng(seedFromString(seed));
  const roomCount = roomCountOverride ?? randomInt(rng, 10, 14);

  const usedDirections: Set<Direction>[] = Array.from({ length: roomCount }, () => new Set());
  const parentOf: (number | null)[] = new Array(roomCount).fill(null);
  const exits: Partial<Record<Direction, RoomExit>>[] = Array.from({ length: roomCount }, () => ({}));

  for (let child = 1; child < roomCount; child++) {
    const candidates = Array.from({ length: child }, (_, i) => i).filter(
      (parent) => usedDirections[parent].size < 4,
    );
    const parent = candidates.length > 0 ? pick(rng, candidates) : randomInt(rng, 0, child - 1);

    const freeDirs = CARDINAL_DIRECTIONS.filter((d) => !usedDirections[parent].has(d));
    const parentDir = freeDirs.length > 0 ? pick(rng, freeDirs) : pick(rng, CARDINAL_DIRECTIONS);
    const childDir = OPPOSITE[parentDir];

    usedDirections[parent].add(parentDir);
    usedDirections[child].add(childDir);
    exits[parent][parentDir] = { targetIndex: child };
    exits[child][childDir] = { targetIndex: parent };
    parentOf[child] = parent;
  }

  // BFS depth from entrance (room 0) using the tree we just built.
  const depth = new Array(roomCount).fill(0);
  const bfsOrder: number[] = [0];
  const visited = new Set([0]);
  for (let i = 0; i < bfsOrder.length; i++) {
    const current = bfsOrder[i];
    for (const dir of CARDINAL_DIRECTIONS) {
      const exit = exits[current][dir];
      if (exit && !visited.has(exit.targetIndex)) {
        visited.add(exit.targetIndex);
        depth[exit.targetIndex] = depth[current] + 1;
        bfsOrder.push(exit.targetIndex);
      }
    }
  }
  const maxDepth = Math.max(...depth);
  const bossRoomIndex = depth.indexOf(maxDepth);

  // Lock a door on the path roughly 60% of the way to the boss room, and
  // guarantee the key sits in a room strictly closer to the entrance than
  // the lock — placing it directly in the entrance room keeps this trivially
  // solvable without needing a reachability search.
  const lockTargetDepth = Math.max(2, Math.round(maxDepth * 0.6));
  const lockCandidate = bfsOrder.find((idx) => depth[idx] === lockTargetDepth && parentOf[idx] !== null);
  let lockPlaced = false;
  if (lockCandidate !== undefined) {
    lockPlaced = true;
    const parent = parentOf[lockCandidate]!;
    const dirFromParent = (Object.keys(exits[parent]) as Direction[]).find(
      (d) => exits[parent][d]?.targetIndex === lockCandidate,
    );
    if (dirFromParent) {
      exits[parent][dirFromParent] = { targetIndex: lockCandidate, locked: true, requiresKey: "rusty_key" };
      const dirFromChild = OPPOSITE[dirFromParent];
      exits[lockCandidate][dirFromChild] = { targetIndex: parent, locked: true, requiresKey: "rusty_key" };
    }
  }

  // One secret room, one-way ("down") from a random regular room that isn't
  // the entrance or boss room.
  const secretParentCandidates = bfsOrder.filter((idx) => idx !== 0 && idx !== bossRoomIndex);
  const secretParent = pick(rng, secretParentCandidates);
  const secretIndex = roomCount; // appended after the main tree
  exits[secretParent]["down"] = { targetIndex: secretIndex, secret: true };
  usedDirections.push(new Set());
  exits.push({});
  depth.push(depth[secretParent] + 1);

  // One trap room among the regular rooms (not entrance/boss/secret).
  const trapCandidates = bfsOrder.filter((idx) => idx !== 0 && idx !== bossRoomIndex);
  const trapIndex = pick(rng, trapCandidates);

  // ~20% of regular rooms become treasure rooms.
  const treasureCandidates = bfsOrder.filter(
    (idx) => idx !== 0 && idx !== bossRoomIndex && idx !== trapIndex,
  );
  const treasureCount = Math.max(2, Math.round(treasureCandidates.length * 0.2));
  const treasureIndices = new Set<number>();
  while (treasureIndices.size < treasureCount && treasureIndices.size < treasureCandidates.length) {
    treasureIndices.add(pick(rng, treasureCandidates));
  }

  const rooms: GeneratedRoom[] = [];

  for (let i = 0; i < roomCount; i++) {
    const isEntrance = i === 0;
    const isBoss = i === bossRoomIndex;
    const isTreasure = treasureIndices.has(i);
    const isTrap = i === trapIndex;

    let kind: GeneratedRoom["kind"] = "corridor";
    if (isBoss) kind = "boss_room";
    else if (isTreasure) kind = "treasure";
    else if (i % 2 === 0) kind = "chamber";

    let description: string;
    if (isEntrance) {
      description = "You descend thirteen stone steps. The final step is wet.";
    } else if (isBoss) {
      description = "The torches extinguish themselves. Something massive waits in the dark ahead.";
    } else if (isTreasure) {
      description = pickFlavor(rng, TREASURE_FLAVOR);
    } else {
      description = pickFlavor(rng, kind === "chamber" ? CHAMBER_FLAVOR : CORRIDOR_FLAVOR);
    }

    const state: GeneratedRoom["state"] = {};
    let enemyType: string | null = null;

    if (isTrap) {
      state.trap = {
        triggered: false,
        damage: randomInt(rng, 4, 12),
        description: "The floor gives way beneath a loose stone.",
      };
    }

    if (isTreasure) {
      state.treasureItem = rollLoot(lootTableForDepth(depth[i], maxDepth), `Room ${i}`, rng);
      state.treasureTaken = false;
      state.rewardSource = "treasure";
    }

    if (isEntrance && lockPlaced) {
      state.keyItem = "rusty_key";
      state.keyTaken = false;
    }

    if (isBoss) {
      enemyType = BOSS_KEY;
    } else if (!isTreasure && !isEntrance && rng() < 0.65) {
      enemyType = enemyKeyForDepth(rng, depth[i], maxDepth);
    }

    rooms.push({
      indexInDungeon: i,
      kind,
      description,
      exits: exits[i],
      // Real fog of war: only the entrance is discovered at generation
      // time. Every other room is revealed when the player actually moves
      // into it (movement.ts already marks discovered=true on entry — that
      // logic previously only mattered for the secret room; now it drives
      // the whole map).
      discovered: isEntrance,
      state,
      enemyType,
    });
  }

  // Secret room (appended at index === roomCount).
  rooms.push({
    indexInDungeon: secretIndex,
    kind: "secret",
    description: pickFlavor(rng, SECRET_FLAVOR),
    exits: { [OPPOSITE["down"]]: { targetIndex: secretParent } } as Partial<Record<Direction, RoomExit>>,
    discovered: false,
    state: {
      treasureItem: rollLoot(
        [
          { rarity: "epic", weight: 50 },
          { rarity: "legendary", weight: 50 },
        ],
        "a secret passage",
        rng,
      ),
      treasureTaken: false,
      rewardSource: "secret_area",
    },
    enemyType: null,
  });

  return { seed, rooms, entranceIndex: 0, bossRoomIndex };
}

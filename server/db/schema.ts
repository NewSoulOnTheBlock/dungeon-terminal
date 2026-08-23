import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  real,
  pgEnum,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const characterClassEnum = pgEnum("character_class", [
  "warrior",
  "mage",
  "rogue",
]);

export const itemSlotEnum = pgEnum("item_slot", [
  "head",
  "chest",
  "main_hand",
  "off_hand",
  "accessory",
  "consumable",
]);

// Where a specific item instance is currently worn — distinct from item_slot
// because "accessory" is a category that can occupy either of two physical
// slots (a player can wear two rings/trinkets at once).
export const equipmentSlotEnum = pgEnum("equipment_slot", [
  "head",
  "chest",
  "main_hand",
  "off_hand",
  "accessory_1",
  "accessory_2",
]);

export const itemRarityEnum = pgEnum("item_rarity", [
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
  "mythic",
]);

export const roomKindEnum = pgEnum("room_kind", [
  "corridor",
  "chamber",
  "treasure",
  "secret",
  "boss_room",
]);

export const dungeonRunStatusEnum = pgEnum("dungeon_run_status", [
  "active",
  "completed",
  "abandoned",
]);

export const enemyStatusEnum = pgEnum("enemy_status", [
  "alive",
  "defeated",
  "fled",
]);

export const combatStatusEnum = pgEnum("combat_status", [
  "active",
  "won",
  "lost",
  "fled",
]);

export const questStatusEnum = pgEnum("quest_status", [
  "not_started",
  "in_progress",
  "completed",
]);

export const rewardSourceEnum = pgEnum("reward_source", [
  "enemy_kill",
  "boss_kill",
  "treasure",
  "quest",
  "secret_area",
  "achievement",
  "milestone",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: text("username").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  usernameIdx: uniqueIndex("users_username_idx").on(table.username),
}));

export const characters = pgTable("characters", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  class: characterClassEnum("class").notNull(),
  species: text("species").notNull(),
  background: text("background").notNull(),
  feat: text("feat").notNull(),
  skillProficiencies: jsonb("skill_proficiencies").notNull().default([]),
  level: integer("level").notNull().default(1),
  xp: integer("xp").notNull().default(0),
  gold: integer("gold").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const characterStats = pgTable("character_stats", {
  characterId: uuid("character_id").primaryKey().references(() => characters.id, { onDelete: "cascade" }),
  strength: integer("strength").notNull(),
  dexterity: integer("dexterity").notNull(),
  constitution: integer("constitution").notNull(),
  intelligence: integer("intelligence").notNull(),
  wisdom: integer("wisdom").notNull(),
  charisma: integer("charisma").notNull(),
  armor: integer("armor").notNull().default(10),
  maxHp: integer("max_hp").notNull(),
  currentHp: integer("current_hp").notNull(),
  maxMana: integer("max_mana").notNull(),
  currentMana: integer("current_mana").notNull(),
});

export const items = pgTable("items", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slot: itemSlotEnum("slot").notNull(),
  baseDamage: integer("base_damage"),
  baseArmor: integer("base_armor"),
  rarity: itemRarityEnum("rarity").notNull(),
  description: text("description").notNull().default(""),
});

export const itemInstances = pgTable("item_instances", {
  id: uuid("id").primaryKey().defaultRandom(),
  itemId: uuid("item_id").notNull().references(() => items.id),
  rarity: itemRarityEnum("rarity").notNull(),
  rolledAttributes: jsonb("rolled_attributes").notNull().default({}),
  foundIn: text("found_in"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inventory = pgTable("inventory", {
  id: uuid("id").primaryKey().defaultRandom(),
  characterId: uuid("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
  itemInstanceId: uuid("item_instance_id").notNull().references(() => itemInstances.id).unique(),
  equipped: boolean("equipped").notNull().default(false),
  equippedSlot: equipmentSlotEnum("equipped_slot"),
  acquiredAt: timestamp("acquired_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dungeonRuns = pgTable("dungeon_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  characterId: uuid("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
  seed: text("seed").notNull(),
  status: dungeonRunStatusEnum("status").notNull().default("active"),
  currentRoomId: uuid("current_room_id"),
  flags: jsonb("flags").notNull().default({}),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (table) => ({
  // Enforces "at most one active run per character" at the database level.
  // ensureActiveDungeonRun's check-then-insert has a real race window (two
  // concurrent WS connections — e.g. React dev-mode's double effect firing
  // — can both see "no active run" and both insert one); this constraint
  // turns the loser's insert into a catchable error instead of silently
  // producing two active runs with divergent room state.
  oneActiveRunPerCharacter: uniqueIndex("dungeon_runs_one_active_per_character")
    .on(table.characterId)
    .where(sql`${table.status} = 'active'`),
}));

export const rooms = pgTable("rooms", {
  id: uuid("id").primaryKey().defaultRandom(),
  dungeonRunId: uuid("dungeon_run_id").notNull().references(() => dungeonRuns.id, { onDelete: "cascade" }),
  indexInDungeon: integer("index_in_dungeon").notNull(),
  kind: roomKindEnum("kind").notNull(),
  description: text("description").notNull(),
  exits: jsonb("exits").notNull().default({}),
  discovered: boolean("discovered").notNull().default(true),
  state: jsonb("state").notNull().default({}),
});

export const enemyInstances = pgTable("enemy_instances", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
  enemyType: text("enemy_type").notNull(),
  currentHp: integer("current_hp").notNull(),
  maxHp: integer("max_hp").notNull(),
  status: enemyStatusEnum("status").notNull().default("alive"),
});

export const combatSessions = pgTable("combat_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  characterId: uuid("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
  enemyInstanceId: uuid("enemy_instance_id").notNull().references(() => enemyInstances.id),
  status: combatStatusEnum("status").notNull().default("active"),
  turnNumber: integer("turn_number").notNull().default(0),
  log: jsonb("log").notNull().default([]),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
});

export const questProgress = pgTable("quest_progress", {
  id: uuid("id").primaryKey().defaultRandom(),
  characterId: uuid("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
  questKey: text("quest_key").notNull(),
  status: questStatusEnum("status").notNull().default("not_started"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  characterQuestIdx: uniqueIndex("quest_progress_character_quest_idx").on(table.characterId, table.questKey),
}));

export const rewardEvents = pgTable("reward_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  characterId: uuid("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
  source: rewardSourceEnum("source").notNull(),
  sourceRef: text("source_ref"),
  xpAwarded: integer("xp_awarded").notNull().default(0),
  goldAwarded: integer("gold_awarded").notNull().default(0),
  solValueEstimate: real("sol_value_estimate"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actor: text("actor").notNull(),
  action: text("action").notNull(),
  details: jsonb("details").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

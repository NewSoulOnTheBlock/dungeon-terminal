CREATE TYPE "public"."character_class" AS ENUM('warrior', 'mage', 'rogue');--> statement-breakpoint
CREATE TYPE "public"."combat_status" AS ENUM('active', 'won', 'lost', 'fled');--> statement-breakpoint
CREATE TYPE "public"."dungeon_run_status" AS ENUM('active', 'completed', 'abandoned');--> statement-breakpoint
CREATE TYPE "public"."enemy_status" AS ENUM('alive', 'defeated', 'fled');--> statement-breakpoint
CREATE TYPE "public"."equipment_slot" AS ENUM('head', 'chest', 'main_hand', 'off_hand', 'accessory_1', 'accessory_2');--> statement-breakpoint
CREATE TYPE "public"."item_rarity" AS ENUM('common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic');--> statement-breakpoint
CREATE TYPE "public"."item_slot" AS ENUM('head', 'chest', 'main_hand', 'off_hand', 'accessory', 'consumable');--> statement-breakpoint
CREATE TYPE "public"."quest_status" AS ENUM('not_started', 'in_progress', 'completed');--> statement-breakpoint
CREATE TYPE "public"."reward_source" AS ENUM('enemy_kill', 'boss_kill', 'treasure', 'quest', 'secret_area', 'achievement', 'milestone');--> statement-breakpoint
CREATE TYPE "public"."room_kind" AS ENUM('corridor', 'chamber', 'treasure', 'secret', 'boss_room');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "character_stats" (
	"character_id" uuid PRIMARY KEY NOT NULL,
	"strength" integer NOT NULL,
	"dexterity" integer NOT NULL,
	"constitution" integer NOT NULL,
	"intelligence" integer NOT NULL,
	"wisdom" integer NOT NULL,
	"charisma" integer NOT NULL,
	"armor" integer DEFAULT 10 NOT NULL,
	"max_hp" integer NOT NULL,
	"current_hp" integer NOT NULL,
	"max_mana" integer NOT NULL,
	"current_mana" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "characters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"class" character_class NOT NULL,
	"species" text NOT NULL,
	"background" text NOT NULL,
	"feat" text NOT NULL,
	"skill_proficiencies" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"level" integer DEFAULT 1 NOT NULL,
	"xp" integer DEFAULT 0 NOT NULL,
	"gold" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "combat_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"character_id" uuid NOT NULL,
	"enemy_instance_id" uuid NOT NULL,
	"status" "combat_status" DEFAULT 'active' NOT NULL,
	"turn_number" integer DEFAULT 0 NOT NULL,
	"log" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "dungeon_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"character_id" uuid NOT NULL,
	"seed" text NOT NULL,
	"status" "dungeon_run_status" DEFAULT 'active' NOT NULL,
	"current_room_id" uuid,
	"flags" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "enemy_instances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"enemy_type" text NOT NULL,
	"current_hp" integer NOT NULL,
	"max_hp" integer NOT NULL,
	"status" "enemy_status" DEFAULT 'alive' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"character_id" uuid NOT NULL,
	"item_instance_id" uuid NOT NULL,
	"equipped" boolean DEFAULT false NOT NULL,
	"equipped_slot" "equipment_slot",
	"acquired_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_item_instance_id_unique" UNIQUE("item_instance_id")
);
--> statement-breakpoint
CREATE TABLE "item_instances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"rarity" "item_rarity" NOT NULL,
	"rolled_attributes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"found_in" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slot" "item_slot" NOT NULL,
	"base_damage" integer,
	"base_armor" integer,
	"rarity" "item_rarity" NOT NULL,
	"description" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quest_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"character_id" uuid NOT NULL,
	"quest_key" text NOT NULL,
	"status" "quest_status" DEFAULT 'not_started' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reward_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"character_id" uuid NOT NULL,
	"source" "reward_source" NOT NULL,
	"source_ref" text,
	"xp_awarded" integer DEFAULT 0 NOT NULL,
	"gold_awarded" integer DEFAULT 0 NOT NULL,
	"sol_value_estimate" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dungeon_run_id" uuid NOT NULL,
	"index_in_dungeon" integer NOT NULL,
	"kind" "room_kind" NOT NULL,
	"description" text NOT NULL,
	"exits" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"discovered" boolean DEFAULT true NOT NULL,
	"state" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "character_stats" ADD CONSTRAINT "character_stats_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "characters" ADD CONSTRAINT "characters_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "combat_sessions" ADD CONSTRAINT "combat_sessions_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "combat_sessions" ADD CONSTRAINT "combat_sessions_enemy_instance_id_enemy_instances_id_fk" FOREIGN KEY ("enemy_instance_id") REFERENCES "public"."enemy_instances"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dungeon_runs" ADD CONSTRAINT "dungeon_runs_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enemy_instances" ADD CONSTRAINT "enemy_instances_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_item_instance_id_item_instances_id_fk" FOREIGN KEY ("item_instance_id") REFERENCES "public"."item_instances"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_instances" ADD CONSTRAINT "item_instances_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quest_progress" ADD CONSTRAINT "quest_progress_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_events" ADD CONSTRAINT "reward_events_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_dungeon_run_id_dungeon_runs_id_fk" FOREIGN KEY ("dungeon_run_id") REFERENCES "public"."dungeon_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dungeon_runs_one_active_per_character" ON "dungeon_runs" USING btree ("character_id") WHERE "dungeon_runs"."status" = 'active';--> statement-breakpoint
CREATE UNIQUE INDEX "quest_progress_character_quest_idx" ON "quest_progress" USING btree ("character_id","quest_key");--> statement-breakpoint
CREATE UNIQUE INDEX "users_username_idx" ON "users" USING btree ("username");
export type CharacterClass = "warrior" | "mage" | "rogue";

export type AbilityScoreKey = "strength" | "dexterity" | "constitution" | "intelligence" | "wisdom" | "charisma";

// Raw ability scores (typically 8-20 at level 1), not modifiers. Fixed at
// character creation via the Standard Array + background bonus, per 5e rules
// — ability scores don't auto-grow with level; only Ability Score
// Improvement feats change them (not implemented as a level-up flow yet).
export type AbilityScores = Record<AbilityScoreKey, number>;

export type DerivedStats = {
  armor: number;
  maxHp: number;
  maxMana: number;
};

export type SkillKey =
  | "acrobatics" | "animal_handling" | "arcana" | "athletics" | "deception"
  | "history" | "insight" | "intimidation" | "investigation" | "medicine"
  | "nature" | "perception" | "performance" | "persuasion" | "religion"
  | "sleight_of_hand" | "stealth" | "survival";

export type AbilityKey = "basic_attack" | "power_attack" | "sneak_attack" | "fireball";

export type DamageType = "physical" | "magic";

export type DiceSpec = { count: number; sides: number };

// Two genuinely different 5e resolution modes: an attack roll (attacker
// rolls d20+mod+proficiency vs the defender's AC) or a saving throw (the
// DEFENDER rolls d20+mod vs the attacker's DC, full damage on a fail, half
// on a success). Fireball is a save spell in real 5e, not an attack roll —
// modeling that distinction is the point of doing this "for real."
export type AbilityDefinition =
  | {
      key: AbilityKey;
      name: string;
      description: string;
      manaCost: number;
      mode: "attack_roll";
      damageType: DamageType;
      attackAbility: AbilityScoreKey;
      damageDice: DiceSpec;
    }
  | {
      key: AbilityKey;
      name: string;
      description: string;
      manaCost: number;
      mode: "saving_throw";
      damageType: DamageType;
      casterAbility: AbilityScoreKey;
      saveAbility: AbilityScoreKey;
      damageDice: DiceSpec;
    };

export type ClassDefinition = {
  class: CharacterClass;
  displayName: string;
  fiveEName: string; // the real SRD class this maps onto, shown for authenticity
  description: string;
  primaryAbility: AbilityScoreKey[];
  hitDie: number; // e.g. 10 for a d10 hit die
  fixedHpPerLevel: number; // average hit die value, added per level after 1st
  savingThrowProficiencies: [AbilityScoreKey, AbilityScoreKey];
  skillChoiceCount: number;
  skillChoiceOptions: SkillKey[];
  manaBase: number;
  manaPerAbility: number; // scales with the class's spellcasting-adjacent ability, if any
  manaGrowthPerLevel: number;
  ability: AbilityDefinition;
};

export type SpeciesDefinition = {
  key: string;
  name: string;
  creatureType: string;
  size: string;
  speed: number;
  darkvisionFt?: number;
  // Traits with a clean mechanical mapping onto stats this engine already
  // tracks. Species traits needing systems the game doesn't have yet
  // (breath weapons, reactions, temporary HP, resistances, spell slots) are
  // deliberately omitted — see the SPECIES_DEFINITIONS comment.
  hpBonusAtCreation?: number;
  hpBonusPerLevel?: number;
  bonusSkillChoice?: { count: number; options: SkillKey[] };
  flavorTraits: string[];
};

export type BackgroundDefinition = {
  key: string;
  name: string;
  abilityScoreOptions: [AbilityScoreKey, AbilityScoreKey, AbilityScoreKey];
  skillProficiencies: [SkillKey, SkillKey];
  toolProficiencyFlavor: string;
  equipmentFlavor: string;
};

export type FeatEffect = "savage_attacker" | "skilled" | "defense";

export type FeatDefinition = {
  key: string;
  name: string;
  description: string;
  effect: FeatEffect;
};

export type ItemRarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";

// The item's category — what kind of thing it is.
export type ItemSlot = "head" | "chest" | "main_hand" | "off_hand" | "accessory" | "consumable";

// Where a specific item instance is currently worn. Distinct from ItemSlot
// because "accessory" is a category that can go into either of two
// physical slots (a player can wear two rings/trinkets at once).
export type EquipmentSlot = "head" | "chest" | "main_hand" | "off_hand" | "accessory_1" | "accessory_2";

export type EnemyTier = "common" | "uncommon" | "rare" | "elite" | "boss";

export type LootTableEntry = {
  rarity: ItemRarity;
  weight: number;
};

export type EnemyAbility = AbilityDefinition & {
  useChance: number; // 0-1 probability the enemy uses this instead of a basic attack, per turn
};

export type ItemTemplate = {
  key: string;
  name: string;
  slot: ItemSlot;
  rarity: ItemRarity;
  baseDamage?: number;
  baseArmor?: number;
  healAmount?: number;
  manaAmount?: number;
  description: string;
};

export type RolledAttributes = {
  damage?: number;
  armor?: number;
  critChanceBonus?: number;
  elementalDamagePercent?: number;
  durabilityPercent?: number;
  healAmount?: number;
  manaAmount?: number;
};

export type RolledItem = {
  templateKey: string;
  name: string;
  slot: ItemSlot;
  rarity: ItemRarity;
  attributes: RolledAttributes;
  foundIn: string;
};

export type Direction = "north" | "south" | "east" | "west" | "down";

export type RoomKind = "corridor" | "chamber" | "treasure" | "secret" | "boss_room";

export type RoomExit = {
  targetIndex: number;
  locked?: boolean;
  requiresKey?: string;
  secret?: boolean;
};

export type TrapState = {
  triggered: boolean;
  damage: number;
  description: string;
};

export type RewardSource = "enemy_kill" | "boss_kill" | "treasure" | "quest" | "secret_area" | "achievement" | "milestone";

export type RoomState = {
  trap?: TrapState;
  secretRevealed?: boolean;
  treasureItem?: RolledItem;
  treasureTaken?: boolean;
  rewardSource?: RewardSource;
  keyItem?: string;
  keyTaken?: boolean;
};

export type GeneratedRoom = {
  indexInDungeon: number;
  kind: RoomKind;
  description: string;
  exits: Partial<Record<Direction, RoomExit>>;
  discovered: boolean;
  state: RoomState;
  enemyType: string | null;
};

export type GeneratedDungeon = {
  seed: string;
  rooms: GeneratedRoom[];
  entranceIndex: number;
  bossRoomIndex: number;
};

export type EnemyDefinition = {
  key: string;
  name: string;
  description: string;
  tier: EnemyTier;
  maxHp: number;
  armorClass: number; // the enemy's final AC, already including any DEX/natural armor
  abilityScores: AbilityScores;
  proficiencyBonus: number;
  savingThrowProficiencies: AbilityScoreKey[];
  xpValue: number;
  goldMin: number;
  goldMax: number;
  lootTable: LootTableEntry[];
  ability?: EnemyAbility;
};

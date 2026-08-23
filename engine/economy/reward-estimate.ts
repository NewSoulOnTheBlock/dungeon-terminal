import type { EnemyTier, ItemRarity, RewardSource } from "../types";

// Purely a flavor/logging figure for this sub-project — reward_events.sol_value_estimate
// is written but nothing is ever paid out here. Sub-project 2 (wallet/treasury/claims)
// reads this same table to compute real, treasury-liquidity-checked payouts;
// these numbers are starting points for that future tuning, not live financial figures.
const SOL_BY_ENEMY_TIER: Record<EnemyTier, number> = {
  common: 0,
  uncommon: 0,
  rare: 0.0005,
  elite: 0.0015,
  boss: 0.25,
};

const SOL_BY_TREASURE_RARITY: Record<ItemRarity, number> = {
  common: 0,
  uncommon: 0,
  rare: 0.003,
  epic: 0.008,
  legendary: 0.02,
  mythic: 0.05,
};

const SOL_SECRET_AREA = 0.015;

export function estimateEnemyKillSol(tier: EnemyTier): number {
  return SOL_BY_ENEMY_TIER[tier];
}

export function estimateTreasureSol(rarity: ItemRarity, source: Extract<RewardSource, "treasure" | "secret_area">): number {
  if (source === "secret_area") return Math.max(SOL_SECRET_AREA, SOL_BY_TREASURE_RARITY[rarity]);
  return SOL_BY_TREASURE_RARITY[rarity];
}

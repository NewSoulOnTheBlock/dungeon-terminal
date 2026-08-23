import { db } from "../db/client";
import { rewardEvents } from "../db/schema";
import type { RewardSource } from "@engine/types";

// Logs a reward moment without paying anything — sol_value_estimate is a
// flavor/tracking figure for this sub-project. Sub-project 2 (wallet +
// treasury + claims) reads this same table to compute real payouts.
export async function logRewardEvent(
  characterId: string,
  source: RewardSource,
  sourceRef: string | null,
  xpAwarded: number,
  goldAwarded: number,
  solValueEstimate: number,
): Promise<void> {
  await db.insert(rewardEvents).values({
    characterId,
    source,
    sourceRef,
    xpAwarded,
    goldAwarded,
    solValueEstimate,
  });
}

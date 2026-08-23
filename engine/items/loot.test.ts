import { describe, it, expect } from "vitest";
import { rollLoot } from "./loot";
import { createRng } from "../rng";
import type { LootTableEntry } from "../types";

const ONLY_COMMON: LootTableEntry[] = [{ rarity: "common", weight: 100 }];
const ONLY_LEGENDARY: LootTableEntry[] = [{ rarity: "legendary", weight: 100 }];

describe("rollLoot", () => {
  it("respects a loot table that only contains one rarity", () => {
    const rng = createRng(1);
    const item = rollLoot(ONLY_COMMON, "test", rng);
    expect(item.rarity).toBe("common");
  });

  it("rolls durability within 70-100 for equippable slots", () => {
    const rng = createRng(42);
    const item = rollLoot(ONLY_LEGENDARY, "test", rng);
    expect(item.attributes.durabilityPercent).toBeGreaterThanOrEqual(70);
    expect(item.attributes.durabilityPercent).toBeLessThanOrEqual(100);
  });

  it("is deterministic given the same seed", () => {
    const itemA = rollLoot(ONLY_LEGENDARY, "test", createRng(7));
    const itemB = rollLoot(ONLY_LEGENDARY, "test", createRng(7));
    expect(itemA).toEqual(itemB);
  });

  it("only rolls damage attributes for weapon templates", () => {
    const rng = createRng(3);
    // Run many rolls across mixed rarities to hit multiple slots.
    for (let seed = 0; seed < 30; seed++) {
      const item = rollLoot(
        [
          { rarity: "common", weight: 50 },
          { rarity: "uncommon", weight: 30 },
          { rarity: "rare", weight: 20 },
        ],
        "test",
        createRng(seed),
      );
      if (item.slot !== "main_hand") {
        expect(item.attributes.damage).toBeUndefined();
      }
    }
  });
});

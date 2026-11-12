import { describe, expect, it } from "vitest";
import { itemStats } from "../scripts/lib/item-stats.mjs";
import { itemStatKind } from "@/lib/sets/catalog";

describe("itemStats (fetch script)", () => {
  it("keeps only plain stat keys with a non-zero number, in a fixed order", () => {
    expect(itemStats({ MagicResist: 20, Health: 250, HexRange: 2, ARReductionAmount: 30 })).toEqual(["Health", "MagicResist"]);
    expect(itemStats({ AD: 0.35, CritChance: 35, CritDamageToGive: null })).toEqual(["AD", "CritChance"]);
    expect(itemStats({ AS: 0, ManaRegen: 1 })).toEqual(["ManaRegen"]);
    expect(itemStats({ ManaRegen: 1, AP: 20 })).toEqual(["AP", "ManaRegen"]);
    expect(itemStats(undefined)).toEqual([]);
  });
});

describe("itemStatKind", () => {
  it("names a kind only when every stat agrees", () => {
    expect(itemStatKind(["Health", "Armor"])).toBe("defensive");
    expect(itemStatKind(["AD", "AS", "CritChance"])).toBe("offensive");
    expect(itemStatKind(["AP", "Health"])).toBeUndefined();
    expect(itemStatKind([])).toBeUndefined();
    expect(itemStatKind(["Mystery"])).toBeUndefined();
  });

  it("leaves mana out of the kind, so mana alone has none", () => {
    expect(itemStatKind(["AP", "ManaRegen"])).toBe("offensive");
    expect(itemStatKind(["Health", "ManaRegen"])).toBe("defensive");
    expect(itemStatKind(["ManaRegen"])).toBeUndefined();
  });
});

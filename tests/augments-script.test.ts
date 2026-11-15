import { describe, expect, it } from "vitest";
import { augmentPool, buildAugments } from "@/scripts/lib/augments.mjs";

describe("augments from the CommunityDragon item list", () => {
  it("keeps the listed augments with name, icon, tier and filled-in text; reports listed ids it cannot find", () => {
    const items = [
      { apiName: "A", name: "Bright Idea", isAugment: true, tags: ["{cf1fd3af}"], icon: "Assets/X/Bright_III.tex", desc: "Gain @Gold@ gold.<br><rules>Old cup, 2021</rules>", effects: { Gold: 4 } },
      { apiName: "B", name: "Quiet", isAugment: true, tags: [], icon: "x.tex", desc: "" },
      { apiName: "C", name: "Not listed", isAugment: true, tags: ["{d11fd6d5}"] },
      { apiName: "Sword", name: "Sword", isAugment: false },
    ];
    expect(buildAugments(items, new Set(["A", "B", "Sword", "Gone"]))).toEqual({
      augments: { A: { name: "Bright Idea", icon: "assets/x/bright_iii.png", tier: 3, text: "Gain 4 gold." }, B: { name: "Quiet", icon: "x.png" } },
      missing: ["Gone", "Sword"],
    });
  });
});

describe("the set's augment pool", () => {
  it("keeps saved ids the lookup lists, directly or without the set number, never by name", () => {
    const saved = { DA_18_Grab: {}, DA_Loan: {}, TFT9_Crown: {}, TFT_Augment_Old: {} };
    const site = [{ apiName: "DA_Grab" }, { apiName: "DA_Loan" }, { apiName: "DA_Crown" }, {}];
    expect(augmentPool(site, saved, 18)).toEqual({ ids: ["DA_18_Grab", "DA_Loan"], unmatched: ["DA_Crown"], rounds: {} });
  });

  it("keeps each pool augment's augment rounds as the lookup lists them; no list leaves it unknown, an empty list is kept", () => {
    const saved = { DA_18_Grab: {}, DA_Loan: {}, DA_Tree: {}, DA_Off: {} };
    const site = [
      { apiName: "DA_Grab", rounds: ["3-2", "4-2"] },
      { apiName: "DA_Loan", rounds: ["2-1", "Late", 3] },
      { apiName: "DA_Tree" },
      { apiName: "DA_Off", rounds: [] },
    ];
    expect(augmentPool(site, saved, 18).rounds).toEqual({ DA_18_Grab: ["3-2", "4-2"], DA_Loan: ["2-1"], DA_Off: [] });
  });
});

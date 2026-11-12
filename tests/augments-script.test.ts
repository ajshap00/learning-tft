import { describe, expect, it } from "vitest";
import { buildAugments } from "@/scripts/lib/augments.mjs";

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

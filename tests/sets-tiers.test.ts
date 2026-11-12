import { describe, expect, it } from "vitest";
import details from "@/data/sets/18/set-details.json";
import { byTier, stepTiers, TIER_RANK, tierAt, tierFromRiotStyle, type ActiveTier, type TraitTier, TIER_WORD } from "@/lib/sets/tiers";
import fixture from "./fixtures/trait-styles.json";
import { traitTiers } from "../scripts/lib/trait-tiers.mjs";

const traits = details.traits as Record<string, { breakpoints: number[]; tiers?: ActiveTier[] }>;

describe("tierAt", () => {
  const ladder = { breakpoints: [3, 5, 7, 9, 11], tiers: ["bronze", "silver", "gold", "gold", "prismatic"] as ActiveTier[] };

  it("is inactive below the first breakpoint", () => {
    expect(tierAt(ladder, 0)).toBe("inactive");
    expect(tierAt(ladder, 2)).toBe("inactive");
  });

  it("takes the tier of the highest breakpoint reached", () => {
    expect(tierAt(ladder, 3)).toBe("bronze");
    expect(tierAt(ladder, 4)).toBe("bronze");
    expect(tierAt(ladder, 5)).toBe("silver");
    expect(tierAt(ladder, 8)).toBe("gold");
    expect(tierAt(ladder, 10)).toBe("gold");
  });

  it("goes past gold to prismatic", () => {
    expect(tierAt(ladder, 11)).toBe("prismatic");
    expect(tierAt(ladder, 14)).toBe("prismatic");
  });

  it("reads a one-unit trait out as gold, the way the game shows it", () => {
    expect(TIER_WORD.unique).toBe("gold");
  });

  it("shows one-unit traits as unique", () => {
    expect(tierAt({ breakpoints: [1], tiers: ["unique"] }, 1)).toBe("unique");
    expect(tierAt({ breakpoints: [1], tiers: ["unique"] }, 0)).toBe("inactive");
  });

  it("falls back to the usual order for downloads without tiers", () => {
    expect(stepTiers({ breakpoints: [2, 4, 6] })).toEqual(["bronze", "silver", "gold"]);
    expect(stepTiers({ breakpoints: [1] })).toEqual(["unique"]);
    expect(tierAt({ breakpoints: [2, 4, 6, 8, 10] }, 10)).toBe("prismatic");
  });
});

describe("Riot style and ordering", () => {
  it("reads Riot's style numbers", () => {
    expect([0, 1, 2, 3, 4, 5].map(tierFromRiotStyle)).toEqual(["inactive", "bronze", "silver", "unique", "gold", "prismatic"]);
    expect(tierFromRiotStyle(9)).toBe("inactive");
  });

  it("orders brightest first, then by count", () => {
    const list: { name: string; count: number; tier: TraitTier }[] = [
      { name: "A", count: 6, tier: "silver" },
      { name: "B", count: 1, tier: "unique" },
      { name: "C", count: 2, tier: "gold" },
      { name: "D", count: 1, tier: "inactive" },
      { name: "E", count: 4, tier: "silver" },
    ];
    expect([...list].sort(byTier).map((t) => t.name)).toEqual(["C", "B", "A", "E", "D"]);
    expect(TIER_RANK.prismatic).toBeGreaterThan(TIER_RANK.gold);
  });
});

describe("traitTiers (fetch script)", () => {
  it("maps CommunityDragon's style numbers per breakpoint", () => {
    const effects = [
      { minUnits: 3, style: 1 },
      { minUnits: 5, style: 3 },
      { minUnits: 7, style: 5 },
      { minUnits: 11, style: 6 },
    ];
    expect(traitTiers(effects, [3, 5, 7, 11])).toEqual(["bronze", "silver", "gold", "prismatic"]);
    expect(traitTiers([{ minUnits: 1, style: 4 }], [1])).toEqual(["unique"]);
  });

  it("takes the brightest of overlapping effects and refuses unknown numbers", () => {
    expect(traitTiers([{ minUnits: 1, style: 5 }, { minUnits: 1, style: 1 }, { minUnits: 2, style: 5 }], [1, 2])).toEqual(["gold", "gold"]);
    expect(traitTiers([{ minUnits: 2, style: 2 }], [2])).toBeNull();
  });
});

describe("saved tiers agree with real matches", () => {
  // Every trait and unit count seen in the stored set 18 matches, with the style Riot reported.
  const rows = (fixture.rows as [string, number, number][]).filter(([id, units]) => units > 0 && traits[id]?.breakpoints.length);

  it("covers every tier", () => {
    expect(rows.length).toBeGreaterThan(100);
    expect(new Set(rows.map(([, , style]) => tierFromRiotStyle(style)))).toEqual(
      new Set(["inactive", "bronze", "silver", "gold", "unique", "prismatic"]),
    );
  });

  it.each(rows)("%s at %i units is Riot style %i", (id, units, style) => {
    expect(tierAt(traits[id], units)).toBe(tierFromRiotStyle(style));
  });
});

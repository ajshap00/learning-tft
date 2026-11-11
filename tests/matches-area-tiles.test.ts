import { describe, expect, it } from "vitest";
import { toAreaTiles } from "@/lib/matches/area-tiles";
import type { AreaResult } from "@/lib/rating/types";

const areas: AreaResult[] = [
  { area: "team", status: "not-enough-data", reason: "sparse-board" },
  {
    area: "economy",
    status: "graded",
    score: 89.6,
    letter: "A",
    facts: {
      goldLeft: 12,
      placement: 8,
      level: 8,
      expectedLevel: 8,
      stage: 5,
      starPoints: null,
      top4MedianStarPoints: null,
      parts: { gold: 80, level: 100, upgrades: null },
    },
  },
  {
    area: "execution",
    status: "graded",
    score: 75,
    letter: "A",
    facts: { placement: 4, expectedPlacement: 4, boardsRanked: 8 },
  },
];

describe("toAreaTiles", () => {
  const tiles = toAreaTiles(areas, "economy");

  it("keeps the fixed area order and marks the focus area", () => {
    expect(tiles.map((t) => t.area)).toEqual(["team", "economy", "execution"]);
    expect(tiles.find((t) => t.focus)?.area).toBe("economy");
  });

  it("rounds scores down so they never look higher than the letter", () => {
    expect(tiles[1].short).toBe("89 of 100");
    expect(tiles[1].lesson?.href).toBe("/lessons/quick-start/gold");
  });

  it("links Execution to the positioning lesson", () => {
    expect(tiles[2].lesson?.href).toBe("/lessons/quick-start/positioning");
    expect(tiles[2].fact).toMatch(/about 4th of 8/);
  });

  it("explains areas without enough data", () => {
    expect(tiles[0].letter).toBeNull();
    expect(tiles[0].fact).toMatch(/left out/);
  });
});

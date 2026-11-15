import { describe, expect, it } from "vitest";
import { toAreaTiles } from "@/lib/matches/area-tiles";
import type { AreaResult } from "@/lib/rating/types";

const areas: AreaResult[] = [
  { area: "gold", status: "graded", score: 89.6, letter: "A", facts: { goldLeft: 12, placement: 8 } },
  { area: "upgrades", status: "not-enough-data", reason: "sparse-board" },
  {
    area: "positioning",
    status: "graded",
    score: 75,
    letter: "A",
    facts: { placement: 4, expectedPlacement: 4, boardsRanked: 8 },
  },
];

describe("toAreaTiles", () => {
  const tiles = toAreaTiles(areas, "gold");

  it("keeps the fixed subject order and marks the focus subject", () => {
    expect(tiles.map((t) => t.area)).toEqual(["gold", "upgrades", "positioning"]);
    expect(tiles.find((t) => t.focus)?.area).toBe("gold");
  });

  it("rounds scores down so they never look higher than the letter", () => {
    expect(tiles[0].short).toBe("89 of 100");
    expect(tiles[0].lesson?.href).toBe("/lessons/quick-start/gold");
  });

  it("links Making the most of your team (key positioning) to the front line or back line lesson", () => {
    expect(tiles[2].lesson?.href).toBe("/lessons/next-steps/frontline-or-backline");
    expect(tiles[2].fact).toMatch(/about the 4th strongest of 8/);
  });

  it("explains subjects without enough data", () => {
    expect(tiles[1].letter).toBeNull();
    expect(tiles[1].fact).toMatch(/left out/);
  });
});

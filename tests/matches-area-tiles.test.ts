import { describe, expect, it } from "vitest";
import { toAreaTiles } from "@/lib/matches/area-tiles";
import type { AreaResult } from "@/lib/rating/types";

const areas: AreaResult[] = [
  { area: "result", status: "graded", score: 0, letter: "D", facts: { placement: 8 } },
  { area: "board", status: "not-enough-data", reason: "sparse-board" },
  {
    area: "economy",
    status: "graded",
    score: 89.6,
    letter: "A",
    facts: { goldLeft: 12, placement: 8 },
  },
];

describe("toAreaTiles", () => {
  const tiles = toAreaTiles(areas, "economy");

  it("keeps the fixed area order and marks the focus area", () => {
    expect(tiles.map((t) => t.area)).toEqual(["result", "board", "economy"]);
    expect(tiles.find((t) => t.focus)?.area).toBe("economy");
  });

  it("shows placement on the Result tile instead of a harsh 0 of 100", () => {
    expect(tiles[0].short).toBe("8th of 8");
    expect(tiles[0].lesson).toBeNull();
  });

  it("rounds scores down so they never look higher than the letter", () => {
    expect(tiles[2].short).toBe("89 of 100");
    expect(tiles[2].lesson?.href).toBe("/lessons/quick-start/gold");
  });

  it("explains areas without enough data", () => {
    expect(tiles[1].letter).toBeNull();
    expect(tiles[1].fact).toMatch(/left out/);
  });
});

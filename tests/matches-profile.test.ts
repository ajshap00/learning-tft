import { describe, expect, it } from "vitest";
import { toProfile } from "@/lib/matches/profile";
import type { AreaResult } from "@/lib/rating/types";

function areas(gold: number | null, main: string): AreaResult[] {
  return [
    gold === null
      ? { area: "upgrades", status: "not-enough-data", reason: "sparse-board" }
      : { area: "gold", status: "graded", score: gold, letter: "B", facts: { goldLeft: 5, placement: 3 } },
    { area: "scouting", status: "graded", score: 75, letter: "A", facts: { contesters: 1, coreUnitIds: [main, "z"] } },
  ];
}

describe("toProfile", () => {
  it("needs at least 3 graded games", () => {
    expect(toProfile([{ placement: 1, areas: areas(80, "a") }, { placement: 2, areas: null }])).toBeNull();
  });

  it("averages each area over the games that graded it", () => {
    const profile = toProfile([
      { placement: 1, areas: areas(90, "a") },
      { placement: 5, areas: areas(60, "a") },
      { placement: 3, areas: areas(null, "b") },
    ])!;
    expect(profile.games).toBe(3);
    expect(profile.areas.gold).toMatchObject({ average: 75, letter: "A" });
    expect(profile.areas.gold.detail).toMatchObject({ games: 2, best: 90, lowest: 60 });
    expect(profile.areas.items).toEqual({ average: null, letter: null, detail: null });
    expect(profile.areas.scouting.average).toBe(75);
  });

  it("counts average place, top-4 rate and different main units", () => {
    const profile = toProfile([
      { placement: 1, areas: areas(90, "a") },
      { placement: 5, areas: areas(60, "a") },
      { placement: 3, areas: areas(70, "b") },
      { placement: 8, areas: areas(40, "c") },
    ])!;
    expect(profile.averagePlacement).toBe(4.3);
    expect(profile.top4Rate).toBe(50);
    expect(profile.variety).toEqual({ mainUnits: 3, games: 4 });
  });
});

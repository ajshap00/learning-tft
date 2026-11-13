import { describe, expect, it } from "vitest";
import { toPlayStats, toProfile } from "@/lib/matches/profile";
import type { UnitView } from "@/lib/sets/catalog";
import type { AreaResult } from "@/lib/rating/types";

function areas(gold: number | null, main: string): AreaResult[] {
  return [
    gold === null
      ? { area: "upgrades", status: "not-enough-data", reason: "sparse-board" }
      : { area: "gold", status: "graded", score: gold, letter: "B", facts: { goldLeft: 5, placement: 3 } },
    { area: "scouting", status: "graded", score: 75, letter: "A", facts: { contesters: 1, coreUnitIds: [main, "z"], coreNames: [main, "z"] } },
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

  it("counts different main units", () => {
    const profile = toProfile([
      { placement: 1, areas: areas(90, "a") },
      { placement: 5, areas: areas(60, "a") },
      { placement: 3, areas: areas(70, "b") },
      { placement: 8, areas: areas(40, "c") },
    ])!;
    expect(profile.variety).toEqual({ mainUnits: 3, games: 4 });
  });
});

describe("toPlayStats", () => {
  const unit = (id: string) => ({ id, name: id.toUpperCase() }) as unknown as UnitView;

  it("is null with no games", () => {
    expect(toPlayStats([])).toBeNull();
  });

  it("counts top 4s, 1sts, the average place and the main unit seen most", () => {
    const stats = toPlayStats([
      { placement: 1, mainUnit: unit("b") },
      { placement: 5, mainUnit: unit("a") },
      { placement: 3, mainUnit: unit("a") },
      { placement: 8, mainUnit: null },
      { placement: 4, mainUnit: unit("b") },
      { placement: 1, mainUnit: unit("a") },
    ])!;
    expect(stats).toMatchObject({ games: 6, topFours: 4, top4Rate: 67, wins: 2, winRate: 33, averagePlacement: 3.7 });
    expect(stats.mostPlayed).toEqual({ unit: unit("a"), games: 3 });
  });

  it("leaves out a main unit that led only one game", () => {
    const stats = toPlayStats([
      { placement: 2, mainUnit: unit("a") },
      { placement: 6, mainUnit: unit("b") },
    ])!;
    expect(stats.mostPlayed).toBeNull();
    expect(stats.averagePlacement).toBe(4);
  });
});

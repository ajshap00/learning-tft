import { describe, expect, it } from "vitest";
import { cursorsForDay, dayOf, emptyCursors, pickPlayers, seededOrder } from "@/lib/compstats/sampling";

const entries = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({ puuid: `${prefix}${i}`, tier: prefix, rank: "I", leaguePoints: 0 }));

describe("sampling", () => {
  it("shuffles by day, the same way every time", () => {
    const list = entries("p", 20);
    const a = seededOrder(list, "2026-11-13").map((e) => e.puuid);
    expect(seededOrder(list, "2026-11-13").map((e) => e.puuid)).toEqual(a);
    expect(seededOrder(list, "2026-11-14").map((e) => e.puuid)).not.toEqual(a);
    expect([...a].sort()).toEqual(list.map((e) => e.puuid).sort());
  });

  it("takes tiers in turn, by weight, and moves the cursors", () => {
    const cursors = emptyCursors("2026-11-13");
    const picked = [...pickPlayers({ CHALLENGER: entries("c", 2), EMERALD: entries("e", 10) }, cursors, { EMERALD: 2 })];
    expect(picked.slice(0, 6).map((p) => p.tier)).toEqual(["CHALLENGER", "EMERALD", "EMERALD", "CHALLENGER", "EMERALD", "EMERALD"]);
    expect(picked).toHaveLength(12);
    expect(cursors.offsets).toEqual({ CHALLENGER: 2, EMERALD: 10 });
  });

  it("continues within a day and starts over on a new day, keeping page cursors", () => {
    const saved = { seed: "2026-11-13", offsets: { MASTER: 40 }, pages: { "DIAMOND-I": 3 } };
    expect(cursorsForDay(saved, "2026-11-13").offsets.MASTER).toBe(40);
    expect(cursorsForDay(saved, "2026-11-14")).toEqual({ seed: "2026-11-14", offsets: {}, pages: { "DIAMOND-I": 3 } });
    expect(cursorsForDay(null, "2026-11-14")).toEqual(emptyCursors("2026-11-14"));
    expect(dayOf(Date.parse("2026-11-13T23:59:00Z"))).toBe("2026-11-13");
  });
});

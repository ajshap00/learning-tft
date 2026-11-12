import { describe, expect, it } from "vitest";
import { MAX_ROUNDS, addRound, exampleDamage, healthAfter, streakGold, streakOf, type FightResult } from "@/lib/lessons/streaks";

const W: FightResult = "win";
const L: FightResult = "loss";

describe("streak picture logic", () => {
  it("counts the run of the same result at the end", () => {
    expect(streakOf([])).toEqual({ kind: null, length: 0 });
    expect(streakOf([W])).toEqual({ kind: "win", length: 1 });
    expect(streakOf([L, W, W, W])).toEqual({ kind: "win", length: 3 });
    expect(streakOf([W, W, L, L])).toEqual({ kind: "loss", length: 2 });
  });

  it("mixed results pay no streak gold", () => {
    expect(streakGold(streakOf([W, L, W]).length)).toBe("none");
  });

  it("streak gold grows with the streak and never shrinks as it gets longer", () => {
    const order = ["none", "small", "bigger", "biggest"];
    const sizes = Array.from({ length: 9 }, (_, n) => order.indexOf(streakGold(n)));
    expect(sizes[0]).toBe(0);
    expect(sizes[1]).toBe(0);
    expect(sizes[8]).toBe(3);
    for (let n = 1; n < sizes.length; n++) expect(sizes[n]).toBeGreaterThanOrEqual(sizes[n - 1]);
  });

  it("health drops only on losses, more in later rounds, never below 0", () => {
    expect(healthAfter([W, W, W], 100)).toBe(100);
    expect(healthAfter([L], 100)).toBe(100 - exampleDamage(1));
    expect(exampleDamage(5)).toBeGreaterThan(exampleDamage(1));
    expect(healthAfter([W, L], 100)).toBe(100 - exampleDamage(2));
    expect(healthAfter(Array(50).fill(L), 10)).toBe(0);
  });

  it("stops adding rounds at the most the picture shows", () => {
    let results: FightResult[] = [];
    for (let i = 0; i < MAX_ROUNDS + 3; i++) results = addRound(results, i % 2 ? W : L);
    expect(results).toHaveLength(MAX_ROUNDS);
  });
});

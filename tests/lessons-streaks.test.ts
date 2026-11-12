import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { MAX_ROUNDS, STREAK_STEPS, addRound, exampleDamage, healthAfter, stepLengths, streakGold, streakOf, type FightResult } from "@/lib/lessons/streaks";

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
    expect(streakGold(streakOf([W, L, W]).length)).toBe(0);
  });

  it("pays the real streak gold: 3 or 4 in a row +1, 5 +2, 6 or more +3", () => {
    expect(Array.from({ length: 9 }, (_, n) => streakGold(n))).toEqual([0, 0, 0, 1, 1, 2, 3, 3, 3]);
    expect(STREAK_STEPS[STREAK_STEPS.length - 1].gold).toBe(rules.maxStreakGold);
    expect([0, 1, 2].map(stepLengths)).toEqual(["3-4 in a row", "5 in a row", "6+ in a row"]);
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

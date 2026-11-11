import { describe, expect, it } from "vitest";
import {
  boardValue,
  expectedLevel,
  expectedTraitPoints,
  isSparseBoard,
  median,
  scoreBoard,
  scoreEconomy,
  scoreItems,
  scoreLevelling,
  scoreResult,
  scoreTraits,
  unitValue,
} from "@/lib/rating/areas";
import type { AreaResult } from "@/lib/rating/types";
import {
  components,
  finished,
  input,
  player,
  roundOfStage,
  trait,
  unit,
  units,
} from "./helpers/ratingFakes";

const score = (result: AreaResult) => (result.status === "graded" ? result.score : null);
const facts = (result: AreaResult) =>
  result.status === "graded" ? (result.facts as Record<string, unknown>) : null;

describe("Result", () => {
  it.each([
    [1, 100],
    [4, 57.1],
    [8, 0],
  ])("placement %i scores %d", (placement, expected) => {
    // Kept unrounded inside; gradeGame rounds to one decimal for display.
    expect(score(scoreResult(input(player({ placement }))))).toBeCloseTo(expected, 1);
  });
});

describe("Board strength", () => {
  it("values units by cost times 1, 3 or 9 for 1, 2 or 3 stars", () => {
    expect(unitValue(unit(4, 1))).toBe(4);
    expect(unitValue(unit(4, 2))).toBe(12);
    expect(unitValue(unit(4, 3))).toBe(36);
    expect(boardValue([unit(1, 1), unit(2, 2), unit(3, 3)])).toBe(1 + 6 + 27);
  });

  it("takes the middle of an even list as the average of the two middle values", () => {
    expect(median([10, 40, 20, 30])).toBe(25);
    expect(median([5, 1, 3])).toBe(3);
  });

  it("scores 75 for a board equal to the top-4 median", () => {
    const me = player({ placement: 6, level: 8, units: units(8, 3, 1) }); // value 24
    expect(score(scoreBoard(input(me)))).toBe(75);
  });

  it("scores half of 75 for a board worth half the median, and clamps at 100", () => {
    const half = player({ placement: 6, level: 8, units: units(6, 2, 1) }); // value 12
    expect(score(scoreBoard(input(half)))).toBe(37.5);
    const huge = player({ placement: 6, level: 8, units: units(8, 5, 2) }); // value 120
    expect(score(scoreBoard(input(huge)))).toBe(100);
  });

  it("includes the player's own board in the top-4 median when they placed top 4", () => {
    const me = player({ placement: 1, level: 8, units: units(8, 4, 1) }); // value 32
    // Others in top 4: 24, 24, 24 → median of [32, 24, 24, 24] = 24.
    const result = scoreBoard(input(me));
    expect(facts(result)?.top4Median).toBe(24);
    expect(score(result)).toBe(100);
  });
});

describe("Items", () => {
  const late = roundOfStage(5, 1);

  it("starts at 100 with a full carry and nothing loose", () => {
    const me = player({ lastRound: late, units: [unit(4, 2, finished(3)), ...units(7, 2)] });
    expect(score(scoreItems(input(me)))).toBe(100);
  });

  it("takes 15 off for each loose component", () => {
    const me = player({
      lastRound: late,
      units: [unit(4, 2, finished(3)), unit(2, 2, components(2)), ...units(6, 2)],
    });
    expect(score(scoreItems(input(me)))).toBe(70);
  });

  it("takes 20 off with no full carry once the game reached stage 4", () => {
    const stage4 = player({ lastRound: roundOfStage(4, 1), units: [unit(4, 2, finished(2)), ...units(7, 2)] });
    expect(score(scoreItems(input(stage4)))).toBe(80);
  });

  it("skips the full-carry penalty in a game that ended in stage 3", () => {
    const stage3 = player({
      level: 6,
      lastRound: roundOfStage(3, 7),
      units: [unit(4, 2, finished(2)), ...units(5, 2)],
    });
    const result = scoreItems(input(stage3));
    expect(score(result)).toBe(100);
    expect(facts(result)?.carryRuleApplies).toBe(false);
  });

  it("takes 10 off when finished items are spread over more than 4 units", () => {
    const four = player({
      lastRound: late,
      units: [unit(4, 2, finished(3)), ...Array.from({ length: 3 }, () => unit(2, 2, finished(1))), ...units(4, 2)],
    });
    expect(score(scoreItems(input(four)))).toBe(100);
    const five = player({
      lastRound: late,
      units: [unit(4, 2, finished(3)), ...Array.from({ length: 4 }, () => unit(2, 2, finished(1))), ...units(3, 2)],
    });
    expect(score(scoreItems(input(five)))).toBe(90);
  });

  it("never goes below 0", () => {
    const me = player({ lastRound: late, units: [unit(1, 1, components(3)), unit(1, 1, components(3)), unit(1, 1, components(3)), ...units(5, 1)] });
    expect(score(scoreItems(input(me)))).toBe(0);
  });
});

describe("Traits", () => {
  it("counts bronze 1, silver 2, gold 3, chromatic 4, and the always-on style 1", () => {
    // Stored games use style 4 for gold and 3 for one-unit traits that are always on.
    const me = player({ level: 8, traits: [trait(1), trait(2), trait(3), trait(4), trait(5)] });
    const result = scoreTraits(input(me));
    expect(facts(result)?.points).toBe(1 + 2 + 1 + 3 + 4);
  });

  it("counts unknown styles as 0 points", () => {
    const me = player({ level: 8, traits: [trait(6, 0), trait(7), trait(4)] });
    const result = scoreTraits(input(me));
    expect(facts(result)?.points).toBe(3);
  });

  it("scores 75 at the expected points, clamped to 0 and 100", () => {
    // Level 8 expects 6 points.
    expect(score(scoreTraits(input(player({ level: 8, traits: [trait(4), trait(4)] }))))).toBe(75);
    expect(score(scoreTraits(input(player({ level: 8, traits: [trait(5), trait(5), trait(5)] }))))).toBe(100);
    expect(score(scoreTraits(input(player({ level: 8, traits: [] }))))).toBe(0);
  });

  it("uses the table, 3 below level 5, and 8 at level 10", () => {
    expect(expectedTraitPoints(3)).toBe(3);
    expect(expectedTraitPoints(5)).toBe(3);
    expect(expectedTraitPoints(9)).toBe(7);
    expect(expectedTraitPoints(10)).toBe(8);
    expect(expectedTraitPoints(11)).toBe(8);
  });

  it("takes 5 off for each inactive trait beyond the first two", () => {
    const traits = [trait(4), trait(4), trait(0), trait(0), trait(0), trait(0)];
    const result = scoreTraits(input(player({ level: 8, traits })));
    expect(score(result)).toBe(65);
    expect(facts(result)?.inactiveTraits).toBe(4);
  });
});

describe("Economy", () => {
  it.each([
    [0, 100],
    [9, 100],
    [10, 80],
    [19, 80],
    [20, 60],
    [29, 60],
    [30, 35],
    [49, 35],
    [50, 10],
    [120, 10],
  ])("%i gold left scores %d", (goldLeft, expected) => {
    expect(score(scoreEconomy(input(player({ placement: 3, goldLeft }))))).toBe(expected);
  });

  it("never penalises the winner", () => {
    expect(score(scoreEconomy(input(player({ placement: 1, goldLeft: 80 }))))).toBe(100);
  });
});

describe("Levelling", () => {
  it("expects level 4, 5, 7, 8, 8 by stage 2 to 6, and 8 after that", () => {
    expect(expectedLevel(1)).toBeNull();
    expect([2, 3, 4, 5, 6, 7].map(expectedLevel)).toEqual([4, 5, 7, 8, 8, 8]);
  });

  it.each([
    [8, 100],
    [9, 100],
    [7, 65],
    [6, 30],
    [5, 0],
  ])("level %i in stage 5 scores %d", (level, expected) => {
    const me = player({ level, lastRound: roundOfStage(5, 2), units: units(level, 2) });
    expect(score(scoreLevelling(input(me)))).toBe(expected);
  });

  it("has no expectation in stage 1", () => {
    const me = player({ level: 2, lastRound: 3, units: units(2, 1) });
    expect(scoreLevelling(input(me))).toEqual({ area: "levelling", status: "not-enough-data", reason: "too-short" });
  });
});

describe("Sparse final boards", () => {
  it("treats fewer units than level − 2 as not a real final board", () => {
    expect(isSparseBoard({ level: 9, units: units(6, 1) })).toBe(true);
    expect(isSparseBoard({ level: 9, units: units(7, 1) })).toBe(false);
  });

  it("gives Board, Items and Traits 'not enough data' for a sparse board", () => {
    const me = player({ placement: 2, level: 9, units: units(1, 5, 3), traits: [trait(4)] });
    for (const area of [scoreBoard, scoreItems, scoreTraits]) {
      expect(area(input(me))).toMatchObject({ status: "not-enough-data", reason: "sparse-board" });
    }
    expect(scoreResult(input(me)).status).toBe("graded");
    expect(scoreEconomy(input(me)).status).toBe("graded");
    expect(scoreLevelling(input(me)).status).toBe("graded");
  });

  it("leaves sparse boards out of the top-4 median", () => {
    const me = player({ placement: 6, level: 8, units: units(8, 3, 1) }); // value 24
    const lobby = [
      me,
      { placement: 1, level: 9, units: units(1, 5, 3) }, // sparse, value 45
      { placement: 2, level: 8, units: units(8, 2, 1) }, // 16
      { placement: 3, level: 8, units: units(8, 4, 1) }, // 32
      { placement: 4, level: 8, units: units(8, 3, 1) }, // 24
    ];
    const result = scoreBoard(input(me, lobby));
    expect(facts(result)?.top4Median).toBe(24);
  });

  it("says 'not enough data' when no top-4 board is usable", () => {
    const me = player({ placement: 6, level: 8, units: units(8, 3, 1) });
    const lobby = [me, { placement: 1, level: 9, units: units(1, 5, 3) }];
    expect(scoreBoard(input(me, lobby))).toMatchObject({ status: "not-enough-data", reason: "no-lobby-data" });
  });
});

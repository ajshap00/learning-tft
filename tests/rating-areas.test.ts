import { describe, expect, it } from "vitest";
import {
  boardValue,
  coreUnitIds,
  expectedLevel,
  expectedPlacement,
  isSparseBoard,
  median,
  scoreEconomy,
  scoreExecution,
  scoreFlexibility,
  scoreItems,
  scoreTeam,
  starPoints,
  unitValue,
} from "@/lib/rating/areas";
import type { AreaResult, GradeUnit, LobbyBoard } from "@/lib/rating/types";
import { components, finished, input, player, roundOfStage, unit, units } from "./helpers/ratingFakes";

const score = (result: AreaResult) => (result.status === "graded" ? result.score : null);
const facts = (result: AreaResult) =>
  result.status === "graded" ? (result.facts as Record<string, unknown>) : null;

function named(id: string, cost: number, stars = 1): GradeUnit {
  return { characterId: id, cost, stars, items: [] };
}

describe("helpers", () => {
  it("values units by cost times 1, 3 or 9 for 1, 2 or 3 stars", () => {
    expect(unitValue(unit(4, 1))).toBe(4);
    expect(unitValue(unit(4, 2))).toBe(12);
    expect(unitValue(unit(4, 3))).toBe(36);
    expect(boardValue([unit(1, 1), unit(2, 2), unit(3, 3)])).toBe(1 + 6 + 27);
  });

  it("counts upgrades as star points: 2-star 1, 3-star 2", () => {
    expect(starPoints([unit(1, 1), unit(2, 2), unit(3, 3)])).toBe(3);
  });

  it("takes the middle of an even list as the average of the two middle values", () => {
    expect(median([10, 40, 20, 30])).toBe(25);
    expect(median([5, 1, 3])).toBe(3);
  });

  it("ranks a board among the others: 1 is strongest, ties share", () => {
    expect(expectedPlacement(50, [10, 20, 30])).toBe(1);
    expect(expectedPlacement(5, [10, 20, 30])).toBe(4);
    expect(expectedPlacement(20, [10, 20, 30])).toBe(2.5);
  });

  it("takes the most valuable distinct units as the core", () => {
    expect(coreUnitIds([named("a", 1), named("b", 5), named("b", 5), named("c", 4, 2), named("d", 2)])).toEqual([
      "c",
      "b",
      "d",
    ]);
  });

  it("expects level 4, 5, 7, 8, 8 by stage 2 to 6, and none in stage 1", () => {
    expect(expectedLevel(1)).toBeNull();
    expect([2, 3, 4, 5, 6, 7].map(expectedLevel)).toEqual([4, 5, 7, 8, 8, 8]);
  });

  it("treats fewer units than level − 2 as not a real final board", () => {
    expect(isSparseBoard({ level: 9, units: units(6, 1) })).toBe(true);
    expect(isSparseBoard({ level: 9, units: units(7, 1) })).toBe(false);
  });
});

describe("Team strength", () => {
  it("scores 75 for a board equal to the top-4 median, clamped to 100", () => {
    expect(score(scoreTeam(input(player({ placement: 6, units: units(8, 3, 1) }))))).toBe(75); // 24 vs 24
    expect(score(scoreTeam(input(player({ placement: 6, units: units(6, 2, 1) }))))).toBe(37.5); // 12
    expect(score(scoreTeam(input(player({ placement: 6, units: units(8, 5, 2) }))))).toBe(100);
  });

  it("includes the player's own board in the top-4 median when they placed top 4", () => {
    const result = scoreTeam(input(player({ placement: 1, units: units(8, 4, 1) }))); // 32, others 24
    expect(facts(result)?.top4Median).toBe(24);
  });
});

describe("Economy", () => {
  // Default player: stage 5, level 8 (on time), 8 two-star units (8 star points vs top-4 median 0).
  it.each([
    [0, 100],
    [9, 100],
    [10, 80],
    [29, 60],
    [30, 35],
    [50, 10],
  ])("%i gold left gives a gold part of %d", (goldLeft, gold) => {
    const result = scoreEconomy(input(player({ placement: 3, goldLeft })));
    expect((facts(result)?.parts as { gold: number }).gold).toBe(gold);
  });

  it("never penalises the winner's leftover gold", () => {
    const result = scoreEconomy(input(player({ placement: 1, goldLeft: 80 })));
    expect((facts(result)?.parts as { gold: number }).gold).toBe(100);
  });

  it("scores the level part 100, 65, 30, 0 for 0 to 3 levels below expected", () => {
    const parts = [8, 7, 6, 5].map(
      (level) =>
        (facts(scoreEconomy(input(player({ level, units: units(level, 2, 2) }))))?.parts as { level: number }).level,
    );
    expect(parts).toEqual([100, 65, 30, 0]);
  });

  it("scores upgrades against the top 4 and combines the parts 40/30/30", () => {
    // Player: 4 star points; top 4 others: 8 two-star 1-cost units each = 8 star points; median 8 → 37.5.
    const me = player({ placement: 6, goldLeft: 15, units: [...units(4, 3, 2), ...units(4, 3, 1)] });
    const lobby: LobbyBoard[] = [
      me,
      ...[1, 2, 3, 4].map((placement) => ({ placement, level: 8, units: units(8, 1, 2) })),
    ];
    const result = scoreEconomy(input(me, lobby));
    expect((facts(result)?.parts as { upgrades: number }).upgrades).toBe(37.5);
    // 0.4 × 80 + 0.3 × 100 + 0.3 × 37.5 = 73.25
    expect(score(result)).toBeCloseTo(73.25, 5);
  });

  it("leaves out parts without data and shares their weight", () => {
    // Stage 1: no expected level. Sparse board: no upgrades. Only gold counts.
    const me = player({ placement: 2, level: 6, lastRound: 3, goldLeft: 15, units: units(1, 1) });
    const result = scoreEconomy(input(me));
    expect(facts(result)?.parts).toEqual({ gold: 80, level: null, upgrades: null });
    expect(score(result)).toBe(80);
  });
});

describe("Items", () => {
  const late = roundOfStage(5, 1);

  it("starts at 100 with a full carry and nothing loose", () => {
    expect(score(scoreItems(input(player({ lastRound: late, units: [unit(4, 2, finished(3)), ...units(7, 2)] }))))).toBe(100);
  });

  it("takes 15 off for each loose component", () => {
    const me = player({ lastRound: late, units: [unit(4, 2, finished(3)), unit(2, 2, components(2)), ...units(6, 2)] });
    expect(score(scoreItems(input(me)))).toBe(70);
  });

  it("takes 20 off with no full carry once the game reached stage 4, not before", () => {
    const stage4 = player({ lastRound: roundOfStage(4, 1), units: [unit(4, 2, finished(2)), ...units(7, 2)] });
    expect(score(scoreItems(input(stage4)))).toBe(80);
    const stage3 = player({ level: 6, lastRound: roundOfStage(3, 7), units: [unit(4, 2, finished(2)), ...units(5, 2)] });
    expect(score(scoreItems(input(stage3)))).toBe(100);
  });

  it("takes 10 off when finished items are spread over more than 4 units", () => {
    const five = player({
      lastRound: late,
      units: [unit(4, 2, finished(3)), ...Array.from({ length: 4 }, () => unit(2, 2, finished(1))), ...units(3, 2)],
    });
    expect(score(scoreItems(input(five)))).toBe(90);
  });
});

describe("Execution", () => {
  it("scores 75 when you finish where your team's strength put you", () => {
    // Others: 24, 24, 24 (top 4) and 5, 5, 5, 5; the player's 4 is the weakest → expected 8th.
    const me = player({ placement: 8, units: units(4, 1, 1), level: 6 });
    expect(score(scoreExecution(input(me)))).toBe(75);
  });

  it("rewards finishing above your team's strength and marks finishing below", () => {
    const strong = player({ placement: 5, units: units(8, 5, 2) }); // strongest board, 5th
    expect(score(scoreExecution(input(strong)))).toBe(25); // 75 + (1 − 5) × 12.5
    const weak = player({ placement: 2, units: units(4, 1, 1), level: 6 }); // weakest board, 2nd
    expect(score(scoreExecution(input(weak)))).toBe(100);
  });

  it("gives a win full marks", () => {
    expect(score(scoreExecution(input(player({ placement: 1, units: units(8, 1, 1) }))))).toBe(100);
  });
});

describe("Flexibility", () => {
  const core = [named("x", 5, 2), named("y", 4, 2), named("z", 4, 1), ...units(5, 1, 1)];

  it.each([
    [0, 100],
    [1, 75],
    [2, 45],
    [3, 20],
    [5, 20],
  ])("%i contesting players scores %d", (count, expected) => {
    const me = player({ placement: 6, units: core });
    const lobby: LobbyBoard[] = [
      me,
      ...Array.from({ length: 7 }, (_, i) => ({
        placement: i < 5 ? i + 1 : i + 2,
        level: 8,
        units: i < count ? [named("x", 5), named("z", 4), ...units(6, 1)] : units(8, 1),
      })),
    ];
    const result = scoreFlexibility(input(me, lobby));
    expect(score(result)).toBe(expected);
    expect(facts(result)?.contesters).toBe(count);
  });

  it("needs at least 2 of your 3 core units to count as contested", () => {
    const me = player({ placement: 6, units: core });
    const lobby: LobbyBoard[] = [me, { placement: 1, level: 8, units: [named("x", 5), ...units(7, 1)] }];
    expect(facts(scoreFlexibility(input(me, lobby)))?.contesters).toBe(0);
  });
});

describe("Sparse final boards", () => {
  it("gives Team, Items, Execution and Flexibility 'not enough data'; Economy keeps gold and level", () => {
    const me = player({ placement: 2, level: 9, units: units(1, 5, 3) });
    for (const area of [scoreTeam, scoreItems, scoreExecution, scoreFlexibility]) {
      expect(area(input(me))).toMatchObject({ status: "not-enough-data", reason: "sparse-board" });
    }
    const economy = scoreEconomy(input(me));
    expect(economy.status).toBe("graded");
    expect((facts(economy)?.parts as { upgrades: number | null }).upgrades).toBeNull();
  });

  it("leaves sparse boards out of the top-4 median", () => {
    const me = player({ placement: 6, units: units(8, 3, 1) }); // 24
    const lobby: LobbyBoard[] = [
      me,
      { placement: 1, level: 9, units: units(1, 5, 3) }, // sparse
      { placement: 2, level: 8, units: units(8, 2, 1) }, // 16
      { placement: 3, level: 8, units: units(8, 4, 1) }, // 32
      { placement: 4, level: 8, units: units(8, 3, 1) }, // 24
    ];
    expect(facts(scoreTeam(input(me, lobby)))?.top4Median).toBe(24);
  });
});

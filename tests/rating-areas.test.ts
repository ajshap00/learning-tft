import { describe, expect, it } from "vitest";
import {
  boardValue,
  coreUnitIds,
  expectedLevel,
  expectedPlacement,
  isSparseBoard,
  median,
  scoreGold,
  scoreItems,
  scoreLevelling,
  scorePositioning,
  scoreScouting,
  scoreUpgrades,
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

  it("treats fewer units than level − 2 as not a real final board", () => {
    expect(isSparseBoard({ level: 9, units: units(6, 1) })).toBe(true);
    expect(isSparseBoard({ level: 9, units: units(7, 1) })).toBe(false);
  });
});

describe("Gold", () => {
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
    expect(score(scoreGold(input(player({ placement: 3, goldLeft }))))).toBe(expected);
  });

  it("never penalises the winner", () => {
    expect(score(scoreGold(input(player({ placement: 1, goldLeft: 80 }))))).toBe(100);
  });
});

describe("Levelling", () => {
  it("expects level 4, 5, 7, 8, 8 by stage 2 to 6, and none in stage 1", () => {
    expect(expectedLevel(1)).toBeNull();
    expect([2, 3, 4, 5, 6, 7].map(expectedLevel)).toEqual([4, 5, 7, 8, 8, 8]);
  });

  it.each([
    [9, 100],
    [8, 100],
    [7, 65],
    [6, 30],
    [5, 0],
  ])("level %i in stage 5 scores %d", (level, expected) => {
    expect(score(scoreLevelling(input(player({ level, lastRound: roundOfStage(5, 2), units: units(level, 2) }))))).toBe(expected);
  });

  it("has no expectation in stage 1", () => {
    expect(scoreLevelling(input(player({ level: 2, lastRound: 3, units: units(2, 1) })))).toMatchObject({
      status: "not-enough-data",
      reason: "too-short",
    });
  });
});

describe("Upgrades", () => {
  it("scores star points against the top-4 median: matching it is 75", () => {
    const top4 = (n: number): LobbyBoard[] =>
      [1, 2, 3, 4].map((placement) => ({ placement, level: 8, units: [...units(n, 1, 2), ...units(8 - n, 1, 1)] }));
    const me = player({ placement: 6, units: [...units(4, 3, 2), ...units(4, 3, 1)] }); // 4 star points
    expect(score(scoreUpgrades(input(me, [me, ...top4(4)])))).toBe(75);
    expect(score(scoreUpgrades(input(me, [me, ...top4(8)])))).toBe(37.5);
    expect(facts(scoreUpgrades(input(me, [me, ...top4(8)])))?.top4MedianStarPoints).toBe(8);
  });

  it("when the top 4 had no upgrades, any upgrade scores 100 and none scores 75", () => {
    // lobbyAround gives the other top-4 boards only 1-star units.
    expect(score(scoreUpgrades(input(player({ placement: 6, units: units(8, 3, 2) }))))).toBe(100);
    expect(score(scoreUpgrades(input(player({ placement: 6, units: units(8, 3, 1) }))))).toBe(75);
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

describe("Positioning", () => {
  it("scores 75 when you finish where your team's strength put you", () => {
    const me = player({ placement: 8, units: units(4, 1, 1), level: 6 }); // weakest board → expected 8th
    expect(score(scorePositioning(input(me)))).toBe(75);
  });

  it("rewards finishing above your team's strength and marks finishing below", () => {
    expect(score(scorePositioning(input(player({ placement: 5, units: units(8, 5, 2) }))))).toBe(25); // 75 + (1 − 5) × 12.5
    expect(score(scorePositioning(input(player({ placement: 2, units: units(4, 1, 1), level: 6 }))))).toBe(100);
  });

  it("gives a win full marks", () => {
    expect(score(scorePositioning(input(player({ placement: 1, units: units(8, 1, 1) }))))).toBe(100);
  });
});

describe("Scouting", () => {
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
    const result = scoreScouting(input(me, lobby));
    expect(score(result)).toBe(expected);
    expect(facts(result)?.contesters).toBe(count);
  });

  it("needs at least 2 of your 3 core units to count as contested", () => {
    const me = player({ placement: 6, units: core });
    const lobby: LobbyBoard[] = [me, { placement: 1, level: 8, units: [named("x", 5), ...units(7, 1)] }];
    expect(facts(scoreScouting(input(me, lobby)))?.contesters).toBe(0);
  });
});

describe("Sparse final boards", () => {
  it("gives Upgrades, Items, Positioning and Scouting 'not enough data'; Gold and Levelling still grade", () => {
    const me = player({ placement: 2, level: 9, units: units(1, 5, 3) });
    for (const subject of [scoreUpgrades, scoreItems, scorePositioning, scoreScouting]) {
      expect(subject(input(me))).toMatchObject({ status: "not-enough-data", reason: "sparse-board" });
    }
    expect(scoreGold(input(me)).status).toBe("graded");
    expect(scoreLevelling(input(me)).status).toBe("graded");
  });
});

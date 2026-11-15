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
  unitValue,
} from "@/lib/rating/areas";
import { upgradeValue } from "@/lib/rating/board";
import type { AreaFacts, AreaResult, GradeItem, GradeUnit, LobbyBoard } from "@/lib/rating/types";
import { components, defensive, finished, input, offensive, player, roundOfStage, unit, units } from "./helpers/ratingFakes";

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

  it("weighs upgrades by cost: a 2-star counts its cost, a 3-star three times", () => {
    expect(upgradeValue([unit(1, 1), unit(2, 2), unit(3, 3)])).toBe(0 + 2 + 9);
    expect(upgradeValue([unit(4, 2)])).toBeGreaterThan(upgradeValue([unit(1, 2)]));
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

  it("leaves Gold out when Riot's record has no gold number, instead of scoring it as 0 gold", () => {
    for (const placement of [1, 5]) {
      expect(scoreGold(input(player({ placement, goldLeft: null })))).toEqual({
        area: "gold",
        status: "not-enough-data",
        reason: "not-recorded",
      });
    }
  });
});

describe("Levelling", () => {
  const stages = [2, 3, 4, 5, 6, 7];

  it("expects level 4, 5, 7, 8, 8 by stage 2 to 6 on a standard board, and none in stage 1", () => {
    expect(expectedLevel(1)).toBeNull();
    expect(stages.map((s) => expectedLevel(s))).toEqual([4, 5, 7, 8, 8, 8]);
  });

  it("expects level 9 from stage 6 on a high-cost board", () => {
    expect(stages.map((s) => expectedLevel(s, { kind: "high-cost", rerollCost: null }))).toEqual([4, 5, 7, 8, 9, 9]);
  });

  it("expects reroll boards to stay low by their reroll cost", () => {
    const reroll = (cost: number) => stages.map((s) => expectedLevel(s, { kind: "reroll", rerollCost: cost }));
    expect(reroll(1)).toEqual([4, 5, 6, 7, 8, 8]);
    expect(reroll(2)).toEqual([4, 5, 6, 7, 8, 8]);
    expect(reroll(3)).toEqual([4, 5, 7, 7, 7, 7]);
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

  it("worked example 5: level 7 in stage 5 meets a 2-cost reroll board's goal, not a standard board's", () => {
    const reroll = [unit(2, 3, finished(3)), ...units(6, 3, 2)];
    const rerollResult = scoreLevelling(input(player({ level: 7, lastRound: roundOfStage(5, 2), units: reroll })));
    expect(score(rerollResult)).toBe(100);
    expect(facts(rerollResult)?.style).toEqual({ kind: "reroll", rerollCost: 2 });
    expect(score(scoreLevelling(input(player({ level: 7, lastRound: roundOfStage(5, 2), units: units(7, 3, 2) }))))).toBe(65);
  });

  it("worked example 6: level 8 in stage 6 on a high-cost board is one below 9", () => {
    const board = [...units(6, 4, 2), ...units(2, 2, 2)];
    const result = scoreLevelling(input(player({ level: 8, lastRound: roundOfStage(6, 2), units: board })));
    expect(facts(result)).toMatchObject({ expectedLevel: 9, style: { kind: "high-cost" } });
    expect(score(result)).toBe(65);
  });

  it("reads a sparse board as standard", () => {
    const result = scoreLevelling(input(player({ level: 9, lastRound: roundOfStage(6, 2), units: units(2, 5, 2) })));
    expect(facts(result)).toMatchObject({ expectedLevel: 8, style: { kind: "standard" } });
  });

  it("has no expectation in stage 1", () => {
    expect(scoreLevelling(input(player({ level: 2, lastRound: 3, units: units(2, 1) })))).toMatchObject({
      status: "not-enough-data",
      reason: "too-short",
    });
  });
});

describe("Upgrades", () => {
  const top4 = (value: number): LobbyBoard[] =>
    [1, 2, 3, 4].map((placement) => ({ placement, level: 8, units: [...units(value, 1, 2), ...units(8, 1, 1)] }));

  it("scores upgrade value against the top-4 median: matching it is 75", () => {
    const me = player({ placement: 6, units: [...units(4, 3, 2), ...units(4, 3, 1)] }); // 4 × 3 = 12
    expect(score(scoreUpgrades(input(me, [me, ...top4(12)])))).toBe(75);
    expect(score(scoreUpgrades(input(me, [me, ...top4(24)])))).toBe(37.5);
    expect(facts(scoreUpgrades(input(me, [me, ...top4(24)])))?.top4MedianUpgradeValue).toBe(24);
  });

  it("worked example 7: two 2-star 4-costs and a 3-star 1-cost are worth 11; against 22 that scores 37.5", () => {
    const me = player({ placement: 6, level: 8, units: [unit(4, 2, [], { name: "Big" }), unit(4, 2), unit(1, 3), ...units(5, 1, 1)] });
    const result = scoreUpgrades(input(me, [me, ...top4(22)]));
    expect(facts(result)).toMatchObject({ upgradeValue: 11, best: { name: "Big", cost: 4, stars: 2 } });
    expect(score(result)).toBe(37.5);
  });

  it("when the top 4 had no upgrades, any upgrade scores 100 and none scores 75", () => {
    // lobbyAround gives the other top-4 boards only 1-star units.
    expect(score(scoreUpgrades(input(player({ placement: 6, units: units(8, 3, 2) }))))).toBe(100);
    expect(score(scoreUpgrades(input(player({ placement: 6, units: units(8, 3, 1) }))))).toBe(75);
  });
});

describe("Items", () => {
  const late = roundOfStage(5, 1);
  const tank = () => unit(4, 2, defensive(3), { name: "Tank", side: "front" });
  const carry = () => unit(4, 2, offensive(3), { name: "Carry", side: "back" });
  const items = (result: AreaResult) => facts(result) as unknown as AreaFacts["items"];
  const damageItems = (n: number, damage: "attack" | "magic", name: string): GradeItem[] =>
    Array.from({ length: n }, (_, i) => ({ id: `${name}_${i}`, name: `${name} ${i}`, isComponent: false, kind: "offensive", damage }));

  it("starts at 100 with a full main carry, an itemized front line and nothing loose", () => {
    const result = scoreItems(input(player({ lastRound: late, units: [carry(), tank(), ...units(6, 2)] })));
    expect(score(result)).toBe(100);
    expect(facts(result)).toMatchObject({ carry: { name: "Carry" }, carryItems: 3, tank: { name: "Tank" }, frontLineDefensive: 3, hasFrontLine: true });
  });

  it("does not count a single loose part (nothing to combine it with)", () => {
    const me = player({ lastRound: late, units: [carry(), tank(), unit(2, 2, components(1)), ...units(5, 2)] });
    expect(score(scoreItems(input(me)))).toBe(100);
  });

  it("takes 15 off for each loose part when there are 2 or more", () => {
    const me = player({ lastRound: late, units: [carry(), tank(), unit(2, 2, components(2), { name: "Holder" }), ...units(5, 2)] });
    const result = scoreItems(input(me));
    expect(score(result)).toBe(70);
    expect(facts(result)?.looseOn).toEqual(["Holder"]);
  });

  it("takes 10 off for each finished item the main carry is short of 3, from stage 4", () => {
    const stage4 = player({ lastRound: roundOfStage(4, 1), units: [unit(4, 2, offensive(2)), tank(), ...units(6, 2)] });
    expect(score(scoreItems(input(stage4)))).toBe(90);
    const nobody = player({ lastRound: late, units: units(8, 3, 2) });
    expect(items(scoreItems(input(nobody)))).toMatchObject({ carry: null, penalties: { noFullCarry: 30 } });
    const stage3 = player({ level: 6, lastRound: roundOfStage(3, 7), units: [unit(4, 2, finished(2)), ...units(5, 2)] });
    expect(score(scoreItems(input(stage3)))).toBe(100);
  });

  it("picks the main carry: the unit, not a tank, holding the most finished items, ties to the more valuable", () => {
    const board = [unit(5, 2, finished(1), { name: "Big" }), unit(2, 2, finished(3), { name: "Holder" }), tank(), ...units(5, 2)];
    expect(items(scoreItems(input(player({ lastRound: late, units: board })))).carry?.name).toBe("Holder");
    const tie = [unit(2, 2, finished(3), { name: "Cheap" }), unit(4, 2, finished(3), { name: "Dear" }), tank(), ...units(5, 2)];
    expect(items(scoreItems(input(player({ lastRound: late, units: tie })))).carry?.name).toBe("Dear");
    const wall = [unit(4, 2, defensive(3), { name: "Wall", side: "either" }), unit(3, 2, offensive(2), { name: "Dps", side: "back" }), ...units(6, 2)];
    expect(items(scoreItems(input(player({ lastRound: late, units: wall })))).carry?.name).toBe("Dps");
  });

  it("counts emblems and other flexible items toward a full carry", () => {
    const me = player({ lastRound: late, units: [unit(4, 2, [...offensive(2), ...finished(1)]), tank(), ...units(6, 2)] });
    expect(score(scoreItems(input(me)))).toBe(100);
  });

  it("takes 10 off when the main carry holds 2 damage items of the other type and none of its own", () => {
    const magic = (held: GradeItem[], extra: Partial<GradeUnit> = {}) =>
      unit(4, 2, held, { name: "Mage", side: "back", damage: "magic", job: "caster", ...extra });
    const wrong = scoreItems(input(player({ lastRound: late, units: [magic(damageItems(3, "attack", "Blade")), tank(), ...units(6, 2)] })));
    expect(score(wrong)).toBe(90);
    expect(items(wrong).wrongDamage).toEqual({ unit: "Mage", damage: "magic", items: ["Blade 0", "Blade 1", "Blade 2"] });
    const mixed = [...damageItems(2, "attack", "Blade"), ...damageItems(1, "magic", "Staff")];
    expect(score(scoreItems(input(player({ lastRound: late, units: [magic(mixed), tank(), ...units(6, 2)] }))))).toBe(100);
    const one = [...damageItems(1, "attack", "Blade"), ...offensive(2)];
    expect(score(scoreItems(input(player({ lastRound: late, units: [magic(one), tank(), ...units(6, 2)] }))))).toBe(100);
    const marksman = magic(damageItems(3, "attack", "Blade"), { job: "marksman" });
    expect(score(scoreItems(input(player({ lastRound: late, units: [marksman, tank(), ...units(6, 2)] }))))).toBe(100);
  });

  it("takes 5 off for each defensive item the front line is short of 3, from stage 4", () => {
    const me = player({ lastRound: late, units: [carry(), unit(4, 2, defensive(1), { side: "front" }), ...units(6, 2)] });
    const result = scoreItems(input(me));
    expect(score(result)).toBe(90);
    expect(items(result)).toMatchObject({ frontLineDefensive: 1, hasFrontLine: false });
    const fighters = [carry(), unit(3, 2, defensive(2), { side: "either" }), unit(3, 2, defensive(1)), ...units(5, 2)];
    expect(score(scoreItems(input(player({ lastRound: late, units: fighters }))))).toBe(100);
  });

  it("takes 5 off for each damage or defensive item on a 1-star unit costing 3 or less, up to 15, from stage 4", () => {
    const parked = unit(2, 1, [...offensive(1), ...defensive(1)], { name: "Parked" });
    const result = scoreItems(input(player({ lastRound: late, units: [carry(), tank(), parked, ...units(5, 2)] })));
    expect(score(result)).toBe(90);
    expect(items(result).lowValue).toEqual([{ unit: "Parked", items: ["Off 0", "Def 0"] }]);
    const many = [carry(), tank(), unit(1, 1, offensive(3)), unit(3, 1, offensive(2)), ...units(4, 2)];
    expect(items(scoreItems(input(player({ lastRound: late, units: many })))).penalties.lowValue).toBe(15);
    // A 4-cost, an emblem or other flexible item, or a unit the set data does not know: not judged.
    expect(score(scoreItems(input(player({ lastRound: late, units: [carry(), tank(), unit(4, 1, offensive(2)), ...units(5, 2)] }))))).toBe(100);
    expect(score(scoreItems(input(player({ lastRound: late, units: [carry(), tank(), unit(2, 1, finished(2)), ...units(5, 2)] }))))).toBe(100);
    expect(score(scoreItems(input(player({ lastRound: late, units: [carry(), tank(), unit(0, 1, offensive(2)), ...units(5, 2)] }))))).toBe(100);
  });

  it("compares finished items with the top 4: 6 off for every 10% below their median, up to 30", () => {
    const me = player({ placement: 6, lastRound: late, units: [carry(), tank(), ...units(6, 2)] }); // 6 finished items
    const top = (placement: number, perUnit: number): LobbyBoard => ({ placement, level: 8, units: Array.from({ length: 8 }, () => unit(1, 1, finished(perUnit))) });
    const lobby = (perUnit: number): LobbyBoard[] => [me, top(1, perUnit), top(2, perUnit), top(3, perUnit), top(4, perUnit)];
    const f = (perUnit: number) => items(scoreItems(input(me, lobby(perUnit))));
    expect(f(1)).toMatchObject({ finishedItems: 6, top4MedianFinishedItems: 8 });
    expect(f(1).penalties.fewItems).toBe(15); // (1 − 6/8) × 60
    expect(f(3).penalties.fewItems).toBe(30); // capped
    expect(f(0).penalties.fewItems).toBe(0); // the top 4 held none
  });

  it("worked example 8: takes 15 off for a caster holding 2 defensive items and nothing for damage", () => {
    const caster = unit(3, 2, defensive(2), { name: "Caster", side: "back" });
    const result = scoreItems(input(player({ lastRound: late, units: [carry(), tank(), caster, ...units(5, 2)] })));
    expect(score(result)).toBe(85);
    expect(facts(result)?.wrongRole).toEqual([{ unit: "Caster", items: ["Def 0", "Def 1"] }]);
  });

  it("never calls out a tank holding damage items, a fighter, or a caster with a damage item", () => {
    const board = [
      carry(),
      tank(),
      unit(4, 2, offensive(2), { side: "front" }),
      unit(3, 2, defensive(2), { side: "either" }),
      unit(3, 2, [...defensive(2), ...offensive(1)], { side: "back" }),
      ...units(3, 2),
    ];
    expect(score(scoreItems(input(player({ lastRound: late, units: board }))))).toBe(100);
  });

  it("does not judge a holder of random items", () => {
    const random = unit(3, 2, [...kindRandom(), ...defensive(2)], { side: "back" });
    const result = scoreItems(input(player({ lastRound: late, units: [carry(), tank(), random, ...units(5, 2)] })));
    expect(score(result)).toBe(100);
  });

  it("does not mark finished items spread over many units", () => {
    const spread = [carry(), tank(), ...Array.from({ length: 4 }, () => unit(2, 2, finished(1))), ...units(2, 2)];
    expect(score(scoreItems(input(player({ lastRound: late, units: spread }))))).toBe(100);
  });
});

function kindRandom(): GradeUnit["items"] {
  return [{ id: "Random", isComponent: false, kind: "random" }];
}

describe("Making the most of your team (key positioning)", () => {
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

describe("Contested units (key scouting)", () => {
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
    expect(facts(result)?.coreNames).toEqual(["x", "y", "z"]);
    expect(facts(result)?.contesters).toBe(count);
  });

  it("leaves sparse final boards out, as in every lobby comparison", () => {
    const me = player({ placement: 6, units: core });
    const sharing = [named("x", 5), named("z", 4)];
    const lobby: LobbyBoard[] = [
      me,
      // Level 9 with 3 units: fewer than level − 2, so not a real final board.
      { placement: 7, level: 9, units: [...sharing, ...units(1, 1)] },
      // Level 8 with 6 units: exactly level − 2, still a real final board.
      { placement: 1, level: 8, units: [...sharing, ...units(4, 1)] },
    ];
    expect(facts(scoreScouting(input(me, lobby)))?.contesters).toBe(1);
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

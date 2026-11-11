import { describe, expect, it } from "vitest";
import { AREA_INFO, SPARSE_BOARD_LESSON_ID } from "@/content/grading";
import { gradeGame } from "@/lib/rating/grade";
import { summarize } from "@/lib/rating/summary";
import type { AreaResult, GameGrade } from "@/lib/rating/types";
import {
  components,
  finished,
  input,
  lobbyAround,
  player,
  roundOfStage,
  trait,
  unit,
  units,
} from "./helpers/ratingFakes";

// docs/lesson-content.md: never "bad" or "wrong". docs/rating-spec.md: never rank, rating, MMR, ELO.
const BANNED = /\b(bad|wrong|rank|ranked|ranking|rating|mmr|elo)\b/i;

function graded(area: AreaResult["area"], score: number, facts: object): AreaResult {
  return { area, status: "graded", score, letter: "B", facts } as AreaResult;
}

/** A spread of games: every placement, gold amounts, levels and item situations. */
function manyGrades(): GameGrade[] {
  const grades: GameGrade[] = [];
  for (let placement = 1; placement <= 8; placement++) {
    for (const goldLeft of [0, 15, 35, 70]) {
      for (const level of [4, 6, 8, 10]) {
        for (const itemSet of [[finished(3)], [components(2), finished(1)], []]) {
          const me = player({
            placement,
            goldLeft,
            level,
            lastRound: roundOfStage(Math.max(3, level - 3), 2),
            units: [...itemSet.map((items) => unit(3, 2, items)), ...units(level, 2, 1)],
            traits: level > 6 ? [trait(4), trait(0), trait(0), trait(0)] : [trait(1)],
          });
          grades.push(gradeGame(input(me)));
        }
      }
    }
  }
  return [...grades, ...targetedGrades()];
}

/**
 * 5th-place games that score 100 everywhere except one area, so every
 * "next time" sentence (and each items and traits variant) is produced.
 */
function targetedGrades(): GameGrade[] {
  const strong = () =>
    player({
      placement: 5,
      level: 8,
      lastRound: roundOfStage(5, 2),
      goldLeft: 0,
      units: [unit(3, 2, finished(3)), ...units(7, 3, 2)], // value 72, median 48 → 100
      traits: [trait(4), trait(4), trait(2)], // 8 points at level 8 → 100
    });
  const variants: ((me: ReturnType<typeof player>) => void)[] = [
    (me) => (me.units = units(8, 1, 1)), // board
    (me) => me.units.push(unit(1, 1, components(4))), // items: loose parts
    (me) => (me.units[0] = unit(3, 2, finished(2))), // items: no full carry
    (me) => me.units.push(...Array.from({ length: 4 }, () => unit(1, 1, finished(1)))), // items: spread
    (me) => (me.traits = []), // traits: too few points
    (me) => me.traits.push(trait(0), trait(0), trait(0), trait(0), trait(0)), // traits: inactive
    (me) => (me.goldLeft = 60), // economy
    (me) => (me.level = 5), // levelling
  ];
  return variants.map((change) => {
    const me = strong();
    change(me);
    return gradeGame(input(me, lobbyAround(me, [48])));
  });
}

describe("game summary", () => {
  it("praises the best area and suggests a fix for the weakest, ignoring Result", () => {
    const summary = summarize([
      graded("result", 100, { placement: 1 }),
      graded("board", 90, { boardValue: 40, top4Median: 30 }),
      graded("items", 80, {
        looseComponents: 0,
        unitsWithFinishedItems: 3,
        hasFullCarry: false,
        carryRuleApplies: true,
        penalties: { looseComponents: 0, noFullCarry: 20, spread: 0 },
      }),
      graded("traits", 75, { level: 8, points: 6, expectedPoints: 6, inactiveTraits: 1, inactivePenalty: 0 }),
      graded("economy", 35, { goldLeft: 38, placement: 6 }),
      graded("levelling", 100, { level: 8, expectedLevel: 8, stage: 5 }),
    ]);
    expect(summary.praise.area).toBe("result");
    expect(summary.praise.text).toMatch(/1st/);
    expect(summary.nextTime?.area).toBe("economy");
    expect(summary.nextTime?.text).toMatch(/^Next time, try/);
    expect(summary.nextTime?.text).toMatch(/38 gold/);
    expect(summary.lessonId).toBe(AREA_INFO.economy.lessonId);
  });

  it("breaks ties toward the area that counts for more", () => {
    const summary = summarize([
      graded("result", 0, { placement: 8 }),
      graded("items", 35, {
        looseComponents: 3,
        unitsWithFinishedItems: 0,
        hasFullCarry: false,
        carryRuleApplies: true,
        penalties: { looseComponents: 45, noFullCarry: 20, spread: 0 },
      }),
      graded("economy", 35, { goldLeft: 45, placement: 8 }),
    ]);
    expect(summary.nextTime?.area).toBe("items");
    expect(summary.nextTime?.text).toMatch(/3 item parts/);
  });

  it("does not praise and fix the same area", () => {
    const summary = summarize([
      graded("result", 0, { placement: 8 }),
      graded("economy", 35, { goldLeft: 45, placement: 8 }),
    ]);
    expect(summary.nextTime?.area).toBe("economy");
    expect(summary.praise.area).not.toBe("economy");
    expect(summary.praise.text.length).toBeGreaterThan(0);
  });

  it("praises a top-4 finish first", () => {
    const summary = summarize([
      graded("result", 71.4, { placement: 3 }),
      graded("economy", 100, { goldLeft: 0, placement: 3 }),
      graded("levelling", 65, { level: 7, expectedLevel: 8, stage: 5 }),
    ]);
    expect(summary.praise.area).toBe("result");
    expect(summary.praise.text).toMatch(/3rd/);
  });

  it("makes a near-empty final board the thing to try, with the level lesson", () => {
    const summary = summarize(
      [
        graded("result", 85.7, { placement: 2 }),
        { area: "board", status: "not-enough-data", reason: "sparse-board" },
        { area: "items", status: "not-enough-data", reason: "sparse-board" },
        { area: "traits", status: "not-enough-data", reason: "sparse-board" },
        graded("economy", 100, { goldLeft: 0, placement: 2 }),
        graded("levelling", 100, { level: 8, expectedLevel: 8, stage: 6 }),
      ],
      { level: 8, unitCount: 1 },
    );
    expect(summary.nextTime?.text).toMatch(/^Next time, try filling every slot/);
    expect(summary.nextTime?.text).toMatch(/1 unit/);
    expect(summary.nextTime?.text).toMatch(/level 8/);
    expect(summary.lessonId).toBe(SPARSE_BOARD_LESSON_ID);
    expect(summary.praise.area).toBe("result");
  });

  it("has no 'next time' line when every area is strong", () => {
    const summary = summarize([
      graded("result", 57.1, { placement: 4 }),
      graded("economy", 100, { goldLeft: 3, placement: 4 }),
      graded("levelling", 100, { level: 8, expectedLevel: 8, stage: 5 }),
    ]);
    expect(summary.nextTime).toBeNull();
    expect(summary.lessonId).toBeNull();
  });

  it("skips areas without enough data", () => {
    const summary = summarize([
      graded("result", 85.7, { placement: 2 }),
      { area: "board", status: "not-enough-data", reason: "sparse-board" },
      graded("levelling", 65, { level: 8, expectedLevel: 9, stage: 6 }),
    ]);
    expect(summary.nextTime?.area).toBe("levelling");
  });

  it("writes a different sentence for each kind of items and traits fix", () => {
    const lines = targetedGrades().map((grade) => grade.summary.nextTime);
    expect(lines.map((line) => line?.area)).toEqual([
      "board", "items", "items",
      // Spread alone costs 10 points, leaving 90 (an S), so there is nothing to fix.
      undefined,
      "traits", "traits", "economy", "levelling",
    ]);
    const texts = lines.flatMap((line) => (line ? [line.text] : []));
    expect(new Set(texts).size).toBe(texts.length);
  });

  it("quotes a number in every sentence and never uses banned words", () => {
    const grades = manyGrades();
    const nextAreas = new Set(grades.map((g) => g.summary.nextTime?.area));
    expect([...nextAreas].filter(Boolean).sort()).toEqual(["board", "economy", "items", "levelling", "traits"]);
    for (const grade of grades) {
      const lines = [grade.summary.praise, grade.summary.nextTime].filter((line) => line !== null);
      for (const line of lines) {
        expect(line.text).not.toMatch(BANNED);
        if (line.area) expect(line.text).toMatch(/\d/);
      }
    }
  });
});

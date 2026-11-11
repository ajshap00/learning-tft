import { describe, expect, it } from "vitest";
import { AREA_WEIGHTS, RATING_CONFIG_VERSION } from "@/config/rating";
import { gradeGame, isLetterCapped, letterFor, overallScore } from "@/lib/rating/grade";
import type { AreaKey, GameGrade, LobbyBoard } from "@/lib/rating/types";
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

function areaScores(grade: GameGrade): Record<string, number | null> {
  return Object.fromEntries(
    grade.areas.map((area) => [area.area, area.status === "graded" ? area.score : null]),
  );
}

describe("weights", () => {
  it("add up to 100", () => {
    expect(Object.values(AREA_WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });
});

describe("letters", () => {
  it.each([
    [100, "S"],
    [90, "S"],
    [89.9, "A"],
    [75, "A"],
    [74.9, "B"],
    [60, "B"],
    [59.9, "C"],
    [45, "C"],
    [44.9, "D"],
    [0, "D"],
  ])("%d is %s", (value, letter) => {
    expect(letterFor(value)).toBe(letter);
  });
});

// The four worked examples in docs/rating-spec.md ("Tests to write first").
describe("worked examples from the rating spec", () => {
  it("1. strong win: every area 100, overall 100, S", () => {
    // Top-4 boards worth 24 each; the player's board is 36 (a third above) and is in the top 4,
    // so the median of [36, 24, 24, 24] is 24 and 36 / 24 × 75 = 112.5 → clamped to 100.
    const me = player({
      placement: 1,
      level: 8,
      lastRound: roundOfStage(5, 4), // stage 5 expects level 8
      goldLeft: 37,
      units: [unit(4, 1, finished(3)), ...units(8, 4, 1)], // 9 units × 4 = 36
      traits: [trait(4), trait(4), trait(2)], // 3 + 3 + 2 = 8 points, expected 6 → 100
    });
    const grade = gradeGame(input(me));
    expect(areaScores(grade)).toEqual({
      result: 100,
      board: 100,
      items: 100,
      traits: 100,
      economy: 100,
      levelling: 100,
    });
    expect(grade.overall).toBe(100);
    expect(grade.letter).toBe("S");
    expect(grade.configVersion).toBe(RATING_CONFIG_VERSION);
  });

  it("2. rough loss: overall 21.8 (22.4 before Traits went from 10 to 5), D, Levelling weakest", () => {
    // Out in stage 4 at level 5, 45 gold left, 3 loose components, no full carry,
    // board worth half the top-4 median, 2 trait points.
    const me = player({
      placement: 8,
      level: 5,
      lastRound: roundOfStage(4, 3),
      goldLeft: 45,
      units: [unit(1, 1, components(2)), unit(1, 1, components(1)), unit(1, 1)], // value 3
      traits: [trait(2)],
    });
    const top4: LobbyBoard[] = [1, 2, 3, 4].map((placement) => ({
      placement,
      level: 8,
      units: units(6, 1), // value 6
    }));
    const others: LobbyBoard[] = [5, 6, 7].map((placement) => ({ placement, level: 7, units: units(5, 1) }));
    const grade = gradeGame(input(me, [me, ...top4, ...others]));
    expect(areaScores(grade)).toEqual({
      result: 0,
      board: 37.5,
      items: 35,
      traits: 50,
      economy: 35,
      levelling: 30,
    });
    // 0 + 37.5 × 0.20 + 35 × 0.15 + 50 × 0.05 + 35 × 0.10 + 30 × 0.10 = 21.75
    expect(grade.overall).toBe(21.8);
    expect(grade.letter).toBe("D");
    expect(grade.summary.nextTime?.area).toBe("levelling");
  });

  it("3. average 4th: every other area at 75 gives 67.9, B", () => {
    const scores: Record<AreaKey, number> = {
      result: (8 - 4) / 7 * 100,
      board: 75,
      items: 75,
      traits: 75,
      economy: 75,
      levelling: 75,
    };
    expect(overallScore(scores)).toBe(67.9);
    expect(letterFor(overallScore(scores))).toBe("B");
  });

  it("4. short game: no 20-point item penalty when the game ended in stage 3", () => {
    const me = player({
      placement: 7,
      level: 6,
      lastRound: roundOfStage(3, 5),
      units: [unit(2, 2, finished(2)), ...units(5, 2)],
    });
    const grade = gradeGame(input(me));
    expect(areaScores(grade).items).toBe(100);
  });
});

describe("overall grade with missing areas", () => {
  it("is weighted over the graded areas only", () => {
    // Result 40 × 100, Economy 10 × 50, Levelling 10 × 50 → 5000 / 60 = 83.3
    expect(overallScore({ result: 100, board: null, items: null, traits: null, economy: 50, levelling: 50 })).toBe(83.3);
  });

  it("still grades a 2nd place game whose final board had 1 unit", () => {
    const me = player({ placement: 2, level: 9, lastRound: roundOfStage(6, 2), goldLeft: 5, units: [unit(5, 2, finished(3))] });
    const grade = gradeGame(input(me));
    const scores = areaScores(grade);
    expect(scores.board).toBeNull();
    expect(scores.items).toBeNull();
    expect(scores.traits).toBeNull();
    // Result 85.7 × 40 + Economy 100 × 10 + Levelling 100 × 10 = 5428.6 / 60 = 90.5
    expect(grade.overall).toBe(90.5);
    // 3 of 6 areas missing: the letter stops at A (config/rating.ts PARTIAL_GRADE).
    expect(grade.letter).toBe("A");
    expect(isLetterCapped(grade)).toBe(true);
  });

  it("keeps an S when fewer areas are missing than the cap needs", () => {
    const me = player({ placement: 1, level: 8, lastRound: roundOfStage(1, 3), units: units(8, 4, 2) });
    const grade = gradeGame(input(me));
    // Only Levelling is missing (stage 1 has no expectation).
    expect(grade.areas.filter((a) => a.status !== "graded")).toHaveLength(1);
    expect(isLetterCapped(grade)).toBe(false);
  });
});

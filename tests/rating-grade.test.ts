import { describe, expect, it } from "vitest";
import { AREA_WEIGHTS, RATING_CONFIG_VERSION } from "@/config/rating";
import { gradeGame, isLetterCapped, letterFor, overallScore } from "@/lib/rating/grade";
import type { AreaKey, GameGrade, GradeUnit, LobbyBoard } from "@/lib/rating/types";
import { components, finished, input, player, roundOfStage, trait, unit, units } from "./helpers/ratingFakes";

function areaScores(grade: GameGrade): Record<string, number | null> {
  return Object.fromEntries(grade.areas.map((a) => [a.area, a.status === "graded" ? a.score : null]));
}

function named(id: string, cost: number, stars = 1, items: GradeUnit["items"] = []): GradeUnit {
  return { characterId: id, cost, stars, items };
}

describe("weights", () => {
  it("add up to 100 over five areas", () => {
    expect(Object.keys(AREA_WEIGHTS)).toEqual(["team", "economy", "items", "execution", "flexibility"]);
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

// The worked examples in docs/rating-spec.md (version 2).
describe("worked examples from the rating spec", () => {
  it("1. strong win: every area 100, overall 100, S", () => {
    // Others in the top 4: 24 units of 1-cost 1-star (value 24, 0 upgrades).
    // Player: 1st, level 8 in stage 5, a carry with 3 items, value 12 + 8 × 3 = 36, 9 upgrades.
    const me = player({
      placement: 1,
      level: 8,
      lastRound: roundOfStage(5, 4),
      goldLeft: 37,
      units: [named("carry", 4, 2, finished(3)), ...Array.from({ length: 8 }, (_, i) => named(`u${i}`, 1, 2))],
      traits: [trait(4)],
    });
    const grade = gradeGame(input(me));
    expect(areaScores(grade)).toEqual({ team: 100, economy: 100, items: 100, execution: 100, flexibility: 100 });
    expect(grade.overall).toBe(100);
    expect(grade.letter).toBe("S");
    expect(grade.configVersion).toBe(RATING_CONFIG_VERSION);
  });

  it("2. rough loss: overall 44.2, D, Economy weakest", () => {
    // 8th, out in stage 4 at level 5 with 45 gold, 3 loose parts, no full carry,
    // board worth half the top-4 median and no upgrades (top 4 have 2 each),
    // and 2 other players were building the same core.
    const me = player({
      placement: 8,
      level: 5,
      lastRound: roundOfStage(4, 3),
      goldLeft: 45,
      units: [named("a", 1, 1, components(2)), named("b", 1, 1, components(1)), named("c", 1)], // value 3
    });
    const top4: LobbyBoard[] = [1, 2, 3, 4].map((placement) => ({
      placement,
      level: 4,
      // value 6 = two 2-star 1-costs; 2 upgrades (level 4, so 2 units is a real board). Placements 1 and 2 hold "a" and "b": they contest.
      units: placement <= 2 ? [named("a", 1, 2), named("b", 1, 2)] : [named(`p${placement}`, 1, 2), named(`q${placement}`, 1, 2)],
    }));
    const others: LobbyBoard[] = [5, 6, 7].map((placement) => ({ placement, level: 5, units: units(4, 1) }));
    const grade = gradeGame(input(me, [me, ...top4, ...others]));
    expect(areaScores(grade)).toEqual({ team: 37.5, economy: 23, items: 35, execution: 75, flexibility: 45 });
    // 37.5 × 0.25 + 23 × 0.20 + 35 × 0.20 + 75 × 0.25 + 45 × 0.10 = 44.225
    expect(grade.overall).toBe(44.2);
    expect(grade.letter).toBe("D");
    expect(grade.summary.nextTime?.area).toBe("economy");
  });

  it("3. average game: every area 75 gives 75, A", () => {
    const scores: Record<AreaKey, number> = { team: 75, economy: 75, items: 75, execution: 75, flexibility: 75 };
    expect(overallScore(scores)).toBe(75);
    expect(letterFor(overallScore(scores))).toBe("A");
  });

  it("4. short game: no 20-point item penalty when the game ended in stage 3", () => {
    const me = player({ placement: 7, level: 6, lastRound: roundOfStage(3, 5), units: [unit(2, 2, finished(2)), ...units(5, 2)] });
    expect(areaScores(gradeGame(input(me))).items).toBe(100);
  });
});

describe("overall grade with missing areas", () => {
  it("is weighted over the graded areas only", () => {
    // Economy 20 × 50 + Execution 25 × 100 → 3500 / 45 = 77.8
    expect(overallScore({ team: null, economy: 50, items: null, execution: 100, flexibility: null })).toBe(77.8);
  });

  it("caps a sparse-board game at A and says so", () => {
    const me = player({ placement: 2, level: 9, lastRound: roundOfStage(6, 2), goldLeft: 5, units: [unit(5, 2, finished(3))] });
    const grade = gradeGame(input(me));
    const scores = areaScores(grade);
    expect(scores.team).toBeNull();
    expect(scores.items).toBeNull();
    expect(scores.execution).toBeNull();
    expect(scores.flexibility).toBeNull();
    expect(scores.economy).toBe(100); // gold 100 and level 100; no upgrades part
    expect(grade.overall).toBe(100);
    expect(grade.letter).toBe("A");
    expect(isLetterCapped(grade)).toBe(true);
  });
});

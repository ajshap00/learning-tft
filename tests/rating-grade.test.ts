import { describe, expect, it } from "vitest";
import { AREA_WEIGHTS, RATING_CONFIG_VERSION } from "@/config/rating";
import { gradeGame, isLetterCapped, letterFor, overallScore } from "@/lib/rating/grade";
import type { AreaKey, GameGrade, GradeUnit, LobbyBoard } from "@/lib/rating/types";
import { components, defensive, finished, input, offensive, player, roundOfStage, trait, unit, units } from "./helpers/ratingFakes";

function scores(grade: GameGrade): Record<string, number | null> {
  return Object.fromEntries(grade.areas.map((a) => [a.area, a.status === "graded" ? a.score : null]));
}

function named(id: string, cost: number, stars = 1, items: GradeUnit["items"] = []): GradeUnit {
  return { characterId: id, cost, stars, items };
}

describe("weights", () => {
  it("add up to 100 over six subjects", () => {
    expect(Object.keys(AREA_WEIGHTS)).toEqual(["gold", "levelling", "upgrades", "items", "positioning", "scouting"]);
    expect(Object.values(AREA_WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });
});

describe("letters", () => {
  it.each([
    [100, "S"],
    [90, "S"],
    [89.9, "A"],
    [80, "A"],
    [79.9, "B"],
    [70, "B"],
    [69.9, "C"],
    [60, "C"],
    [59.9, "D"],
    [0, "D"],
  ])("%d is %s", (value, letter) => {
    expect(letterFor(value)).toBe(letter);
  });
});

// The worked examples in docs/rating-spec.md (version 4.1).
describe("worked examples from the rating spec", () => {
  it("1. strong win: every subject 100, overall 100, S", () => {
    // High-cost board, level 9 in stage 6, a carry with 3 offensive items and a tank with 3 defensive ones.
    const me = player({
      placement: 1,
      level: 9,
      lastRound: roundOfStage(6, 4),
      goldLeft: 37,
      units: [
        named("carry", 4, 2, offensive(3)),
        { ...named("tank", 5, 2, defensive(3)), side: "front" },
        ...Array.from({ length: 4 }, (_, i) => named(`h${i}`, 4, 2)),
        ...Array.from({ length: 3 }, (_, i) => named(`u${i}`, 1, 2)),
      ],
      traits: [trait(4)],
    });
    const grade = gradeGame(input(me));
    expect(scores(grade)).toEqual({ gold: 100, levelling: 100, upgrades: 100, items: 100, positioning: 100, scouting: 100 });
    expect(grade.overall).toBe(100);
    expect(grade.letter).toBe("S");
    expect(grade.configVersion).toBe(RATING_CONFIG_VERSION);
  });

  it("2. rough loss: overall 24.5, D, Upgrades weakest", () => {
    // 8th, out in stage 4 at level 5 with 45 gold, 3 loose parts, no finished items, no defensive items,
    // no upgrades (top 4 have upgrade value 8 each), weakest board in the lobby, 2 players contesting.
    const me = player({
      placement: 8,
      level: 5,
      lastRound: roundOfStage(4, 3),
      goldLeft: 45,
      units: [named("a", 1, 1, components(2)), named("b", 1, 1, components(1)), named("c", 1)],
    });
    const top4: LobbyBoard[] = [1, 2, 3, 4].map((placement) => ({
      placement,
      level: 4,
      units:
        placement <= 2
          ? [named("a", 1, 2), named("b", 1, 2), named(`y${placement}`, 3, 2), named(`z${placement}`, 3, 2)]
          : [named(`p${placement}`, 4, 2), named(`q${placement}`, 4, 2)],
    }));
    const others: LobbyBoard[] = [5, 6, 7].map((placement) => ({ placement, level: 5, units: units(4, 1) }));
    const grade = gradeGame(input(me, [me, ...top4, ...others]));
    // Items: 100 − 3 loose parts × 15 − no main carry (3 items short × 10) − front line 3 short × 5 = 10.
    expect(scores(grade)).toEqual({ gold: 35, levelling: 30, upgrades: 0, items: 10, positioning: 75, scouting: 45 });
    // 35 × .05 + 30 × .10 + 0 × .35 + 10 × .25 + 75 × .20 + 45 × .05 = 24.5
    expect(grade.overall).toBe(24.5);
    expect(grade.letter).toBe("D");
    expect(grade.summary.nextTime?.area).toBe("upgrades");
  });

  it("3. average game: every subject 75 gives 75, B", () => {
    const all75: Record<AreaKey, number> = { gold: 75, levelling: 75, upgrades: 75, items: 75, positioning: 75, scouting: 75 };
    expect(overallScore(all75)).toBe(75);
    expect(letterFor(overallScore(all75))).toBe("B");
  });

  it("9. an 8th place with good numbers still earns a B", () => {
    const good: Record<AreaKey, number> = { gold: 100, levelling: 100, upgrades: 45, items: 90, positioning: 75, scouting: 100 };
    expect(overallScore(good)).toBe(73.3);
    expect(letterFor(overallScore(good))).toBe("B");
  });

  it("4. short game: no full-carry or front-line penalty when the game ended in stage 3", () => {
    const me = player({ placement: 7, level: 6, lastRound: roundOfStage(3, 5), units: [unit(2, 2, finished(2)), ...units(5, 2)] });
    expect(scores(gradeGame(input(me))).items).toBe(100);
  });
});

describe("overall grade with missing subjects", () => {
  it("is weighted over the graded subjects only", () => {
    // Gold 5 × 50 + Positioning 20 × 100 → 2250 / 25 = 90
    expect(overallScore({ gold: 50, levelling: null, upgrades: null, items: null, positioning: 100, scouting: null })).toBe(90);
  });

  it("caps a sparse-board game at A and says so", () => {
    const me = player({ placement: 2, level: 9, lastRound: roundOfStage(6, 2), goldLeft: 5, units: [unit(5, 2, finished(3))] });
    const grade = gradeGame(input(me));
    const s = scores(grade);
    expect([s.upgrades, s.items, s.positioning, s.scouting]).toEqual([null, null, null, null]);
    expect([s.gold, s.levelling]).toEqual([100, 100]);
    expect(grade.overall).toBe(100);
    expect(grade.letter).toBe("A");
    expect(isLetterCapped(grade)).toBe(true);
  });
});

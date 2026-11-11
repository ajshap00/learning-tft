import { describe, expect, it } from "vitest";
import { AREA_INFO, SPARSE_BOARD_LESSON_ID } from "@/content/grading";
import { gradeGame } from "@/lib/rating/grade";
import { summarize } from "@/lib/rating/summary";
import type { AreaResult, GameGrade, GradeUnit, LobbyBoard } from "@/lib/rating/types";
import { components, finished, input, lobbyAround, player, roundOfStage, unit, units } from "./helpers/ratingFakes";

// docs/lesson-content.md: never "bad" or "wrong". docs/rating-spec.md: never rank, rating, MMR, ELO.
const BANNED = /\b(bad|wrong|rank|ranked|ranking|rating|mmr|elo)\b/i;

function graded(area: AreaResult["area"], score: number, facts: object): AreaResult {
  return { area, status: "graded", score, letter: "B", facts } as AreaResult;
}

const economyFacts = (over: object = {}) => ({
  goldLeft: 38,
  placement: 6,
  level: 8,
  expectedLevel: 8,
  stage: 5,
  starPoints: 4,
  top4MedianStarPoints: 4,
  parts: { gold: 35, level: 100, upgrades: 75 },
  ...over,
});

describe("game summary", () => {
  it("praises a top-4 finish first and suggests a fix for the weakest area", () => {
    const summary = summarize(
      [
        graded("team", 90, { boardValue: 40, top4Median: 30 }),
        graded("economy", 50, economyFacts()),
        graded("execution", 80, { placement: 3, expectedPlacement: 4, boardsRanked: 8 }),
      ],
      { level: 8, unitCount: 8, placement: 3 },
    );
    expect(summary.praise.text).toMatch(/3rd out of 8/);
    expect(summary.nextTime?.area).toBe("economy");
    expect(summary.nextTime?.text).toMatch(/^Next time, try spending more of your gold/);
    expect(summary.nextTime?.text).toMatch(/38 gold/);
    expect(summary.lessonId).toBe(AREA_INFO.economy.lessonId);
  });

  it("picks the economy part that scored lowest for the fix", () => {
    const summary = summarize([
      graded("economy", 40, economyFacts({ parts: { gold: 100, level: 30, upgrades: 60 }, level: 6 })),
    ]);
    expect(summary.nextTime?.text).toMatch(/levelling up sooner/);
    expect(summary.nextTime?.text).toMatch(/level 6/);
  });

  it("praises the best area outside the top 4, never the same area as the fix", () => {
    const summary = summarize(
      [
        graded("items", 100, {
          looseComponents: 0,
          unitsWithFinishedItems: 3,
          hasFullCarry: true,
          carryRuleApplies: true,
          penalties: { looseComponents: 0, noFullCarry: 0, spread: 0 },
        }),
        graded("execution", 25, { placement: 6, expectedPlacement: 2, boardsRanked: 8 }),
      ],
      { level: 8, unitCount: 8, placement: 6 },
    );
    expect(summary.praise.area).toBe("items");
    expect(summary.nextTime?.area).toBe("execution");
    expect(summary.nextTime?.text).toMatch(/put you at about 2nd of 8, and you finished 6th/);
  });

  it("never says 'but' when you finished where your team's strength put you", () => {
    const summary = summarize([graded("execution", 75, { placement: 4, expectedPlacement: 4, boardsRanked: 8 })], {
      level: 8,
      unitCount: 8,
      placement: 4,
    });
    expect(summary.nextTime?.text).toMatch(/right where your team's strength put you/);
    expect(summary.nextTime?.text).not.toMatch(/but/);
  });

  it("breaks ties toward the area that counts for more", () => {
    const summary = summarize([
      graded("flexibility", 45, { contesters: 2, coreUnitIds: ["a"] }),
      graded("items", 45, {
        looseComponents: 2,
        unitsWithFinishedItems: 1,
        hasFullCarry: false,
        carryRuleApplies: true,
        penalties: { looseComponents: 30, noFullCarry: 20, spread: 0 },
      }),
    ]);
    expect(summary.nextTime?.area).toBe("items");
    expect(summary.nextTime?.text).toMatch(/2 item parts were/);
  });

  it("has no 'next time' line when every area is strong", () => {
    const summary = summarize([graded("team", 95, { boardValue: 40, top4Median: 30 })], {
      level: 8,
      unitCount: 8,
      placement: 1,
    });
    expect(summary.nextTime).toBeNull();
    expect(summary.lessonId).toBeNull();
  });

  it("makes a near-empty final board the thing to try, with the level lesson", () => {
    const summary = summarize(
      [
        { area: "team", status: "not-enough-data", reason: "sparse-board" },
        graded("economy", 100, economyFacts({ parts: { gold: 100, level: 100, upgrades: null } })),
      ],
      { level: 8, unitCount: 1, placement: 2 },
    );
    expect(summary.nextTime?.text).toMatch(/^Next time, try filling every slot/);
    expect(summary.nextTime?.text).toMatch(/1 unit on the board at level 8/);
    expect(summary.lessonId).toBe(SPARSE_BOARD_LESSON_ID);
  });
});

/** A spread of games across placements, gold, levels, items and contested cores. */
function manyGrades(): GameGrade[] {
  const grades: GameGrade[] = [];
  const core: GradeUnit[] = [
    { characterId: "x", cost: 5, stars: 2, items: [] },
    { characterId: "y", cost: 4, stars: 2, items: [] },
    { characterId: "z", cost: 4, stars: 1, items: [] },
  ];
  for (let placement = 1; placement <= 8; placement++) {
    for (const goldLeft of [0, 15, 60]) {
      for (const level of [5, 8]) {
        for (const itemSet of [[finished(3)], [components(2)], []]) {
          for (const contested of [0, 3]) {
            const me = player({
              placement,
              goldLeft,
              level,
              lastRound: roundOfStage(level === 5 ? 4 : 5, 2),
              units: [...core, ...itemSet.map((items) => unit(3, 1, items)), ...units(level, 1, 1)],
            });
            const lobby: LobbyBoard[] = lobbyAround(me, [40]).map((b, i) =>
              i > 0 && i <= contested ? { ...b, units: [...b.units, core[0], core[1]] } : b,
            );
            grades.push(gradeGame(input(me, lobby)));
          }
        }
      }
    }
  }
  return grades;
}

describe("summary wording across many games", () => {
  const grades = manyGrades();

  it("reaches every area's 'next time' sentence", () => {
    const areas = new Set(grades.map((g) => g.summary.nextTime?.area).filter(Boolean));
    expect([...areas].sort()).toEqual(["economy", "execution", "flexibility", "items", "team"]);
  });

  it("quotes a number in every area sentence and never uses banned words", () => {
    for (const grade of grades) {
      for (const line of [grade.summary.praise, grade.summary.nextTime]) {
        if (!line) continue;
        expect(line.text).not.toMatch(BANNED);
        if (line.area) expect(line.text).toMatch(/\d/);
      }
    }
  });
});

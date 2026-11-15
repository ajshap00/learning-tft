import { describe, expect, it } from "vitest";
import { AREA_INFO, SPARSE_BOARD_LESSON_ID } from "@/content/grading";
import { gradeGame } from "@/lib/rating/grade";
import { summarize } from "@/lib/rating/summary";
import type { AreaResult, GameGrade, GradeUnit, LobbyBoard } from "@/lib/rating/types";
import { components, finished, input, itemFacts, lobbyAround, player, roundOfStage, unit, units } from "./helpers/ratingFakes";

// docs/lesson-content.md: never "bad" or "wrong". docs/rating-spec.md: never rank, rating, MMR, ELO.
const BANNED = /\b(bad|wrong|rank|ranked|ranking|rating|mmr|elo)\b/i;

function graded(area: AreaResult["area"], score: number, facts: object): AreaResult {
  return { area, status: "graded", score, letter: "B", facts } as AreaResult;
}

describe("game summary", () => {
  it("praises a top-4 finish first and suggests a fix for the weakest subject", () => {
    const summary = summarize(
      [
        graded("upgrades", 90, { upgradeValue: 18, top4MedianUpgradeValue: 15, best: null }),
        graded("gold", 35, { goldLeft: 38, placement: 3 }),
        graded("positioning", 80, { placement: 3, expectedPlacement: 4, boardsRanked: 8 }),
      ],
      { level: 8, unitCount: 8, placement: 3 },
    );
    expect(summary.praise.text).toMatch(/3rd out of 8/);
    expect(summary.nextTime?.area).toBe("gold");
    expect(summary.nextTime?.text).toMatch(/^Next time, try spending more of your gold/);
    expect(summary.nextTime?.text).toMatch(/38 gold/);
    expect(summary.lessonId).toBe(AREA_INFO.gold.lessonId);
  });

  it("praises the best subject outside the top 4, never the same subject as the fix", () => {
    const summary = summarize(
      [
        graded("items", 100, itemFacts({ unitsWithFinishedItems: 3 })),
        graded("positioning", 25, { placement: 6, expectedPlacement: 2, boardsRanked: 8 }),
      ],
      { level: 8, unitCount: 8, placement: 6 },
    );
    expect(summary.praise.area).toBe("items");
    expect(summary.nextTime?.area).toBe("positioning");
    expect(summary.nextTime?.text).toMatch(/put you at about 2nd of 8, and you finished 6th/);
  });

  it("gives no Positioning nudge when you finished where your team's strength put you", () => {
    const summary = summarize([graded("positioning", 75, { placement: 4, expectedPlacement: 4, boardsRanked: 8 })], {
      level: 8,
      unitCount: 8,
      placement: 4,
    });
    expect(summary.nextTime).toBeNull();
  });

  it("never nudges a subject that matched or beat the top 4: a winner whose upgrades beat them gets no upgrade line", () => {
    const winner = summarize(
      [
        graded("upgrades", 87.9, { upgradeValue: 34, top4MedianUpgradeValue: 29, best: { name: "Krug", cost: 3, stars: 3 } }),
        graded("positioning", 100, { placement: 1, expectedPlacement: 1, boardsRanked: 8 }),
      ],
      { level: 9, unitCount: 9, placement: 1 },
    );
    expect(winner.nextTime).toBeNull();
    expect(winner.lessonId).toBeNull();
    expect(winner.praise.text).toMatch(/^You won the game/);
  });

  it("skips a lower subject without a shortfall and nudges the weakest one that has one", () => {
    const summary = summarize(
      [
        graded("upgrades", 80, { upgradeValue: 24, top4MedianUpgradeValue: 22.5, best: { name: "Ashe", cost: 4, stars: 2 } }),
        graded("items", 85, itemFacts({ frontLineDefensive: 0, hasFrontLine: false, penalties: { noFrontLine: 15 } })),
      ],
      { level: 8, unitCount: 8, placement: 3 },
    );
    expect(summary.nextTime?.area).toBe("items");
    expect(summary.nextTime?.text).toMatch(/defensive items/);
  });

  it("breaks ties toward the subject that counts for more", () => {
    const summary = summarize([
      graded("scouting", 45, { contesters: 2, coreUnitIds: ["a"], coreNames: ["A"] }),
      graded(
        "items",
        45,
        itemFacts({ looseComponents: 2, looseOn: ["A"], carryItems: 1, hasFullCarry: false, penalties: { looseComponents: 30, noFullCarry: 20 } }),
      ),
    ]);
    expect(summary.nextTime?.area).toBe("items");
    expect(summary.nextTime?.text).toMatch(/2 components were/);
  });

  it("suggests moving defensive items off a back-line unit when that cost the most", () => {
    const summary = summarize([
      graded("items", 70, itemFacts({ wrongRole: [{ unit: "Caster", items: ["Vest", "Cloak"] }], penalties: { wrongRole: 15 } })),
    ]);
    expect(summary.nextTime?.text).toMatch(/^Next time, try giving defensive items to your front line\. Caster held/);
  });

  it("has no 'next time' line when every subject is strong", () => {
    const summary = summarize([graded("gold", 95, { goldLeft: 3, placement: 1 })], { level: 8, unitCount: 8, placement: 1 });
    expect(summary.nextTime).toBeNull();
    expect(summary.lessonId).toBeNull();
  });

  it("makes a near-empty final board the thing to try, with the level lesson", () => {
    const summary = summarize(
      [
        { area: "upgrades", status: "not-enough-data", reason: "sparse-board" },
        graded("gold", 100, { goldLeft: 0, placement: 2 }),
      ],
      { level: 8, unitCount: 1, placement: 2 },
    );
    expect(summary.nextTime?.text).toMatch(/^Next time, try filling every slot/);
    expect(summary.nextTime?.text).toMatch(/1 unit on the board at level 8/);
    expect(summary.lessonId).toBe(SPARSE_BOARD_LESSON_ID);
  });

  it("gives leveling advice that depends on the board style (owner, 2026-11-15)", () => {
    const short = (style: object, stage: number, level: number, expectedLevel: number) =>
      summarize([graded("levelling", 30, { level, expectedLevel, stage, style })], { level, unitCount: level, placement: 6 }).nextTime?.text;
    expect(short({ kind: "standard", rerollCost: null }, 4, 6, 7)).toMatch(/^Next time, try keeping your levels on pace/);
    expect(short({ kind: "high-cost", rerollCost: null }, 6, 8, 9)).toMatch(/^Next time, try pushing on to level 9/);
    expect(short({ kind: "high-cost", rerollCost: null }, 4, 6, 7)).toMatch(/on pace/);
    // A 3-cost reroll board stays at 7 (data/levelling.json): short of 7 it reaches its level; a 1-cost board past 5 levels again.
    expect(short({ kind: "reroll", rerollCost: 3 }, 4, 6, 7)).toMatch(/^Next time, try reaching the level your reroll board rolls at/);
    expect(short({ kind: "reroll", rerollCost: 1 }, 5, 6, 7)).toMatch(/^Next time, try leveling again once your reroll units are 3-star/);
    for (const style of [{ kind: "standard" }, { kind: "reroll", rerollCost: 2 }]) expect(short({ rerollCost: null, ...style }, 5, 6, 7)).not.toMatch(/a little earlier/);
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
            for (const stars of [1, 2]) {
              const me = player({
                placement,
                goldLeft,
                level,
                lastRound: roundOfStage(level === 5 ? 4 : 5, 2),
                units: [...core, ...itemSet.map((items) => unit(3, 1, items)), ...units(level, 1, stars)],
              });
              const lobby: LobbyBoard[] = lobbyAround(me, [40]).map((b, i) => {
                const withUpgrades = b.placement <= 4 && b !== me ? { ...b, units: b.units.map((u, j) => (j < 6 ? { ...u, stars: 3 } : u)) } : b;
                return i > 0 && i <= contested ? { ...withUpgrades, units: [...withUpgrades.units, core[0], core[1]] } : withUpgrades;
              });
              grades.push(gradeGame(input(me, lobby)));
            }
          }
        }
      }
    }
  }
  return grades;
}

describe("summary wording across many games", () => {
  const grades = manyGrades();

  it("reaches every subject's 'next time' sentence", () => {
    const subjects = new Set(grades.map((g) => g.summary.nextTime?.area).filter(Boolean));
    expect([...subjects].sort()).toEqual(["gold", "items", "levelling", "positioning", "scouting", "upgrades"]);
  });

  it("quotes a number in every subject sentence and never uses banned words", () => {
    for (const grade of grades) {
      for (const line of [grade.summary.praise, grade.summary.nextTime]) {
        if (!line) continue;
        expect(line.text).not.toMatch(BANNED);
        if (line.area) expect(line.text).toMatch(/\d/);
      }
    }
  });
});

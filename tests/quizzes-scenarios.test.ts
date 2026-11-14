import { describe, expect, it } from "vitest";
import levelOrRollFile from "@/content/quizzes/level-or-roll.json";
import rules from "@/data/rules.json";
import { LEVEL_OR_ROLL_GUIDE } from "@/config/quiz";
import { LEVELLING } from "@/config/rating";
import { validateScenarios } from "@/lib/quizzes/kit";
import type { LevelOrRollScenario } from "@/lib/quizzes/types";

const levelOrRoll = levelOrRollFile.scenarios;
const scenarios = validateScenarios(levelOrRollFile, rules);

/** Expected level for a stage, as config/rating.ts has it (later stages use the last value). */
function expectedLevel(stage: string): number {
  const n = Number(stage.split("-")[0]);
  const table = LEVELLING.expectedLevelByStage;
  const known = Object.keys(table).map(Number).sort((a, b) => a - b);
  const at = known.filter((k) => k <= n).pop();
  return at === undefined ? 0 : table[at];
}

/**
 * The guide the scenarios follow (quick-start lesson "Level up or reroll"):
 * behind the expected level: buy experience; at pace with several pairs and
 * low health: refresh the shop; at pace, healthy, little to buy: save.
 * Anything else is a borderline case and must not be in the bank.
 */
function guideAnswer(s: LevelOrRollScenario): LevelOrRollScenario["answer"] | "borderline" {
  const g = LEVEL_OR_ROLL_GUIDE;
  if (s.level < expectedLevel(s.stage)) {
    // Buying experience early must not break the beginner gold floor, and low health with pairs would argue for rolling.
    const lowWithPairs = s.health <= g.lowHealth && s.pairs >= g.severalPairs;
    return s.gold >= rules.beginnerGoldFloor && !lowWithPairs ? "level" : "borderline";
  }
  if (s.pairs >= g.severalPairs && s.health <= g.lowHealth) return "roll";
  if (s.pairs < g.severalPairs && s.health >= g.healthy && s.gold < rules.beginnerGoldFloor) return "save";
  return "borderline";
}

describe("level-or-roll scenarios", () => {
  it("has at least twelve scenarios covering all three answers", () => {
    expect(scenarios.length).toBeGreaterThanOrEqual(12);
    expect(new Set(scenarios.map((s) => s.answer))).toEqual(new Set(["level", "roll", "save"]));
  });

  for (const s of scenarios) {
    it(`${s.id}: the answer follows the lesson and the expected level`, () => {
      expect(guideAnswer(s)).toBe(s.answer);
      expect(s.explanation).not.toMatch(/\{\{|\bwrong\b|\bbad\b/i);
    });
  }

  it("rejects a malformed scenario, naming it", () => {
    const broken = [{ ...levelOrRoll[0], answer: "sell" }];
    expect(() => validateScenarios(broken, rules)).toThrow(new RegExp(levelOrRoll[0].id));
    expect(() => validateScenarios([{ ...levelOrRoll[0], stage: "late" }], rules)).toThrow(/stage/);
    expect(() => validateScenarios([levelOrRoll[0], levelOrRoll[0]], rules)).toThrow(/duplicate/);
  });
});

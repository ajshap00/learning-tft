import { describe, expect, it } from "vitest";
import levelOrRollFile from "@/content/quizzes/level-or-roll.json";
import rules from "@/data/rules.json";
import { LEVEL_OR_ROLL_GUIDE } from "@/config/quiz";
import { LEVELLING } from "@/config/rating";
import { lessonValues } from "@/lib/lessons";
import { getLevelling, roundKey } from "@/lib/levelling";
import { validateScenarios } from "@/lib/quizzes/kit";
import type { LevelOrRollScenario } from "@/lib/quizzes/types";

const levelOrRoll = levelOrRollFile.scenarios;
const values = { ...lessonValues(), ...rules };
const scenarios = validateScenarios(levelOrRollFile, values);

/** Expected level for a stage, as config/rating.ts has it (later stages use the last value). */
function expectedLevel(stage: string): number {
  const n = Number(stage.split("-")[0]);
  const table = LEVELLING.expectedLevelByStage;
  const known = Object.keys(table).map(Number).sort((a, b) => a - b);
  const at = known.filter((k) => k <= n).pop();
  return at === undefined ? 0 : table[at];
}

/**
 * Whether the scenario's round is the usual one (or later) for its next level
 * on a board that levels up: the first round of data/levelling.json's
 * mixed-results cell, the pace the lessons teach.
 */
function levelDue(s: LevelOrRollScenario): boolean {
  const row = getLevelling().normal.find((r) => r.level === s.level + 1);
  return row !== undefined && roundKey(s.stage) >= roundKey(row.mixed);
}

/**
 * A scenario's plan, when its stem names one (owner, 2026-11-15, "Early rolls
 * should have a purpose"): a reroll board that rolls at its level on purpose,
 * a small spend to keep a strong win streak, or a few rolls for pairs of units
 * the final board keeps. Without one, the board is a usual leveling board.
 * Kept in the file only for this check; the loader ignores it.
 */
type Plan = "reroll" | "streak" | "final-board" | undefined;
const planOf = (id: string): Plan => (levelOrRoll.find((s) => s.id === id) as { plan?: Plan } | undefined)?.plan;

/**
 * The guide the scenarios follow (quick-start lesson "Level up or reroll"):
 * a reroll board rolls at its level once it holds more than full-interest gold
 * or its health is low; behind the expected level: buy experience; on a
 * leveling board, rolling at your level needs a purpose (low health with
 * several pairs, a strong win streak to keep, or several pairs of units the
 * final board keeps, with gold left to stay on pace and no level due); on the
 * usual round for the next level, with more than the gold floor and health
 * above low: level on pace, even with pairs (pairs alone never mean a roll);
 * healthy and short of the gold floor: save, even with pairs. Anything else is
 * a borderline case and must not be in the bank.
 */
function guideAnswer(s: LevelOrRollScenario): LevelOrRollScenario["answer"] | "borderline" {
  const g = LEVEL_OR_ROLL_GUIDE;
  const plan = planOf(s.id);
  if (plan === "reroll") return s.gold > rules.maxInterestGold || s.health <= g.lowHealth ? "roll" : "borderline";
  if (s.level < expectedLevel(s.stage)) {
    // Buying experience early must not break the beginner gold floor, and low health with pairs would argue for rolling.
    const lowWithPairs = s.health <= g.lowHealth && s.pairs >= g.severalPairs;
    return s.gold >= rules.beginnerGoldFloor && !lowWithPairs && !plan ? "level" : "borderline";
  }
  if (plan === "streak") return s.pairs >= g.severalPairs && s.health >= g.healthy && !levelDue(s) ? "roll" : "borderline";
  if (plan === "final-board") return s.pairs >= g.severalPairs && s.gold >= rules.beginnerGoldFloor && s.health > g.lowHealth && !levelDue(s) ? "roll" : "borderline";
  if (s.pairs >= g.severalPairs && s.health <= g.lowHealth) return "roll";
  if (levelDue(s)) return s.gold > rules.beginnerGoldFloor && s.health > g.lowHealth ? "level" : "borderline";
  if (s.health >= g.healthy && s.gold < rules.beginnerGoldFloor) return "save";
  return "borderline";
}

describe("level-or-roll scenarios", () => {
  it("has at least twelve scenarios covering all three answers", () => {
    expect(scenarios.length).toBeGreaterThanOrEqual(12);
    expect(new Set(scenarios.map((s) => s.answer))).toEqual(new Set(["level", "roll", "save"]));
  });

  it("tells the strategies apart: a reroll board, a streak, final-board pairs, low health, and leveling on pace over pairs", () => {
    const g = LEVEL_OR_ROLL_GUIDE;
    const has = (test: (s: LevelOrRollScenario) => boolean) => scenarios.some(test);
    expect(has((s) => planOf(s.id) === "reroll" && s.answer === "roll" && s.gold > rules.maxInterestGold)).toBe(true);
    expect(has((s) => planOf(s.id) === "streak" && s.answer === "roll")).toBe(true);
    expect(has((s) => planOf(s.id) === "final-board" && s.answer === "roll")).toBe(true);
    expect(has((s) => !planOf(s.id) && s.answer === "roll" && s.health <= g.lowHealth)).toBe(true);
    expect(has((s) => !planOf(s.id) && s.answer === "level" && s.pairs >= g.severalPairs && levelDue(s))).toBe(true);
    expect(has((s) => !planOf(s.id) && s.answer === "save" && s.level === 7 && Number(s.stage[0]) === 4)).toBe(true);
  });

  it("never gives gold above full interest as a reason to roll or a reason saving is pointless", () => {
    for (const s of levelOrRoll) {
      for (const text of [s.context, s.explanation, ...Object.values(s.notes)]) {
        expect(text, s.id).not.toMatch(/adds no interest|earns nothing|free to spend|spare gold/i);
      }
    }
  });

  for (const s of scenarios) {
    it(`${s.id}: the answer follows the lesson and the expected level`, () => {
      expect(guideAnswer(s)).toBe(s.answer);
      expect(s.explanation).not.toMatch(/\{\{|\bwrong\b|\bbad\b/i);
    });
  }

  it("rejects a malformed scenario, naming it", () => {
    const broken = [{ ...levelOrRoll[0], answer: "sell" }];
    expect(() => validateScenarios(broken, values)).toThrow(new RegExp(levelOrRoll[0].id));
    expect(() => validateScenarios([{ ...levelOrRoll[0], stage: "late" }], values)).toThrow(/stage/);
    expect(() => validateScenarios([levelOrRoll[0], levelOrRoll[0]], values)).toThrow(/duplicate/);
  });
});

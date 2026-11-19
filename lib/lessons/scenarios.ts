// Worked situations: the Advanced lessons' main teaching part
// (docs/lesson-content.md, "Advanced lessons"). A lesson whose `visual` is
// "situations" carries 2 or 3 of them. Each is one realistic game moment
// (stage, health, gold, level, recent results), a picture of the board built
// from a recommended board by rule (./scenario-scene, never a unit by name),
// a question with options and the risk of each, then a walkthrough: what
// matters, why one option wins here, how the answer changes when the moment
// is different, and when the usual rule bends. Study material only: nothing
// here reads a live game.
//
// This file holds the types, the derived numbers a situation's text may use
// as {{placeholders}} (worked out from its own moment and data/rules.json, so
// no derived number is ever typed), and the pure check the lesson loader
// runs. Safe to import from server and client code.
import rules from "@/data/rules.json";
import { HEALTH_BANDS } from "@/config/quiz";
import { lossDamage, stageBaseDamage } from "@/lib/game/player-damage";
import { streakGold, streakOf, type FightResult } from "./streaks";
import type { FigureSpec } from "./figures";
import { isRecord } from "@/lib/util/is-record";

/** The lesson `visual` that draws a lesson's situations instead of a picture of its own. */
export const SITUATIONS_VISUAL = "situations";

/** How many situations a lesson with them carries. */
export const SCENARIO_COUNT = { min: 2, max: 3 } as const;

/** Word and line limits for a situation's own text (same voice rules as lesson lines). */
export const SCENARIO_LIMITS = {
  titleWords: 8,
  setupLines: { min: 2, max: 4 },
  options: { min: 3, max: 3 },
  optionWords: 14,
  matters: { min: 2, max: 4 },
  why: { min: 2, max: 4 },
  changes: { min: 2, max: 4 },
  changeIfWords: 10,
} as const;

/** Most gold a situation may hold (the game has no cap; this keeps moments believable). */
export const MAX_SCENARIO_GOLD = 90;
/** A situation's health sits at least this far from a band's edge, so "high", "medium" or "low" is never in doubt. */
export const BAND_MARGIN = 5;

/** Which kind of recommended board the picture uses: one that stays at a level and rolls, or one that levels first. */
export const SCENE_PLANS = ["reroll", "fast-level"] as const;
export type ScenePlan = (typeof SCENE_PLANS)[number];
export const SCENE_HIGHLIGHTS = ["carry", "tank", "carry-and-tank"] as const;
export type SceneHighlight = (typeof SCENE_HIGHLIGHTS)[number];

/**
 * The situation's picture, by rule (./scenario-scene): the first general
 * recommended board of `plan` (and `carryCost`, when given) in popularity
 * order, at the situation's own stage and level as the board's stage walk has
 * it then. The extras make it a made-up moment (labelled so).
 */
export type SceneSpec = {
  plan: ScenePlan;
  /** Only boards whose carry costs this much. */
  carryCost?: number;
  /** Every unit on the board drawn at 2 stars or more (a late board that is upgraded nearly everywhere). Applied before `carryStars`. */
  upgraded?: true;
  /** The carry drawn at this star level (it must be on the board at this stage and level). */
  carryStars?: 1 | 2 | 3;
  /** Board units at 1 star with one more copy on the bench, each a copy short of a 2-star (the carry first when it is drawn at 1 star). */
  pairs?: number;
  /** The next unit the board's walk adds waits on the bench, ready for a level up. */
  waiting?: true;
  /** Components on the bench: the components of the carry's saved items it does not hold yet. */
  parts?: number;
  /** No unit holds an item (an opening before any item is built). */
  noItems?: true;
  highlight?: SceneHighlight;
  /** The board's trait list beside it. */
  traits?: true;
  /**
   * The situation's id, set by the loader (never written in the JSON): the board is the most popular one whose
   * picture shows what the situation's words say (lib/lessons/scene-claims `SCENE_CLAIMS`).
   */
  claim?: string;
};

export type ScenarioState = {
  /** Stage-round, "4-2". */
  stage: string;
  health: number;
  gold: number;
  level: number;
  /** Experience already gained towards the next level (0 when left out). */
  xp?: number;
  /** Recent player fights, oldest first, as W and L ("LLWW"). */
  results?: string;
  /** For pool counts: copies of the carry you hold and copies you have seen on other boards. */
  copies?: { mine: number; seen: number };
};

export type ScenarioOption = {
  id: string;
  /** The move, short: "Level to 8, then roll". */
  text: string;
  /** What this move risks or gives up, 1 or 2 sentences. */
  risk: string;
};

export type ScenarioChange = {
  /** The changed moment, short: "With 80 health". */
  if: string;
  /** What you would do then, and why. */
  then: string;
};

export interface LessonScenario {
  id: string;
  /** A short name for the moment: "A 4-cost carry at level 7". */
  title: string;
  /** The moment in 2 to 4 sentences. */
  setup: string[];
  state: ScenarioState;
  scene: SceneSpec;
  question: string;
  options: ScenarioOption[];
  bestOptionId: string;
  /** What information matters here, and what it tells you. */
  matters: string[];
  /** Why the best option wins in this moment, and what to put first. */
  why: string[];
  /** How the answer changes when health, gold, the board or the lobby differ. */
  changes: ScenarioChange[];
  /** When the usual rule does not apply. */
  exception?: string;
  /** One card figure for the walkthrough (the shop odds, a loss in numbers...). */
  figure?: FigureSpec;
}

export type HealthBandWord = "high" | "medium" | "low";

/** The teaching health band (config/quiz.ts, a simplification) a health sits in. */
export function bandOf(health: number): HealthBandWord {
  if (health >= HEALTH_BANDS.high) return "high";
  if (health <= HEALTH_BANDS.low) return "low";
  return "medium";
}

const STAGE = /^(\d+)-(\d+)$/;
const parseStage = (stage: string) => {
  const m = STAGE.exec(stage);
  return m ? { stage: Number(m[1]), round: Number(m[2]) } : null;
};
export const stageNumber = (stage: string) => parseStage(stage)?.stage ?? 0;

const interestOn = (gold: number) => Math.min(Math.floor(gold / rules.interestPerGold) * rules.interestPerStep, rules.maxInterest);
const poolOf = (cost: number) => (rules as Record<string, unknown>)[`poolCopiesCost${cost}`] as number | undefined;
const xpTo = (level: number) => (rules as Record<string, unknown>)[`xpToLevel${level}`] as number | undefined;

/**
 * The numbers a situation's text may name, worked out from its own moment:
 * {{interest}} (paid on this gold), {{spareGold}} (gold above the interest
 * step reached, so spending it keeps the interest), {{rolls}} (rerolls this
 * gold buys), {{xpToNext}} and {{levelGold}} (experience the next level
 * takes, and the gold that buys what is still missing after `xp`), {{goldAfterLevel}}
 * and {{rollsAfterLevel}}, {{stageDamage}} and {{lossWith2}} to
 * {{lossWith6}} (health a loss costs at this stage with that many enemy units
 * left), {{streakLength}} and {{streakGold}} (from the results), and with
 * `copies` and a carry cost {{pool}}, {{copiesHeld}} (yours and the copies
 * seen elsewhere), {{poolLeft}}, {{toTwoStar}} and {{toThreeStar}}. Lesson-wide placeholders (data/rules.json, level timings)
 * still work alongside these.
 */
export function scenarioValues(state: ScenarioState, carryCost?: number): Record<string, number> {
  const stage = stageNumber(state.stage);
  const out: Record<string, number> = {
    interest: interestOn(state.gold),
    spareGold: state.gold - Math.min(Math.floor(state.gold / rules.interestPerGold) * rules.interestPerGold, rules.maxInterestGold),
    rolls: Math.floor(state.gold / rules.rerollCost),
    stageDamage: stageBaseDamage(stage),
  };
  for (let n = 2; n <= 6; n++) out[`lossWith${n}`] = lossDamage(stage, n);
  const xp = state.level < rules.maxLevel ? xpTo(state.level + 1) : undefined;
  if (xp !== undefined) {
    const levelGold = Math.ceil(Math.max(0, xp - (state.xp ?? 0)) / rules.xpPerBuy) * rules.xpCost;
    out.xpToNext = xp;
    out.levelGold = levelGold;
    out.goldAfterLevel = Math.max(0, state.gold - levelGold);
    out.rollsAfterLevel = Math.floor(Math.max(0, state.gold - levelGold) / rules.rerollCost);
  }
  if (state.results) {
    const streak = streakOf([...state.results].map((c): FightResult => (c === "W" ? "win" : "loss")));
    out.streakLength = streak.length;
    out.streakGold = streakGold(streak.length);
  }
  const pool = carryCost ? poolOf(carryCost) : undefined;
  if (state.copies && pool !== undefined) {
    out.pool = pool;
    out.copiesHeld = state.copies.mine + state.copies.seen;
    out.poolLeft = pool - state.copies.mine - state.copies.seen;
    out.toTwoStar = Math.max(0, rules.copiesToUpgrade - state.copies.mine);
    out.toThreeStar = Math.max(0, rules.copiesForThreeStar - state.copies.mine);
  }
  return out;
}

type Text = (value: unknown, field: string, extra?: Record<string, number>) => string;

const isWhole = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
const words = (value: string) => value.trim().split(/\s+/).length;

/**
 * Check one raw situation and return it with placeholders resolved. `text`
 * resolves placeholders (with the situation's own numbers as `extra`),
 * `sentences` applies the lesson sentence limit, `figure` checks a card
 * figure spec. Bad moments fail: a stage the game does not have, a level
 * above the top, a board picture asking for more than it can draw, health on
 * a band's edge, an answer that is not one of the options.
 */
export function validateScenario(
  raw: unknown,
  at: string,
  fail: (problem: string) => never,
  text: Text,
  sentences: (value: string, field: string) => void,
  figure: (raw: unknown, at: string) => FigureSpec,
): LessonScenario {
  if (!isRecord(raw)) return fail(`"${at}" must be an object`);
  const L = SCENARIO_LIMITS;

  const rawState = raw.state;
  if (!isRecord(rawState)) return fail(`"${at}.state" must be an object`);
  const stage = typeof rawState.stage === "string" ? parseStage(rawState.stage) : null;
  const stageRounds = Math.max(rules.monsterRound, rules.carouselRound);
  if (!stage || stage.stage < 2 || stage.stage > rules.playerDamageBaseByStage.length || stage.round < 1 || stage.round > stageRounds) {
    fail(`"${at}.state.stage" must be a stage-round from stage 2 on, such as "4-2"`);
  }
  if (stage && (stage.round === rules.carouselRound || stage.round === rules.monsterRound)) {
    fail(`"${at}.state.stage" must be a round you fight a player in, not a carousel or monster round`);
  }
  if (!isWhole(rawState.health, 1, rules.startingHealth)) fail(`"${at}.state.health" must be a whole number from 1 to ${rules.startingHealth}`);
  const health = rawState.health as number;
  for (const edge of [HEALTH_BANDS.high, HEALTH_BANDS.low]) {
    if (Math.abs(health - edge) < BAND_MARGIN) fail(`"${at}.state.health" must sit at least ${BAND_MARGIN} from a health band's edge, so its band is clear`);
  }
  if (!isWhole(rawState.gold, 0, MAX_SCENARIO_GOLD)) fail(`"${at}.state.gold" must be a whole number from 0 to ${MAX_SCENARIO_GOLD}`);
  if (!isWhole(rawState.level, 3, rules.maxLevel)) fail(`"${at}.state.level" must be a whole number from 3 to ${rules.maxLevel}`);
  const state: ScenarioState = { stage: rawState.stage as string, health, gold: rawState.gold as number, level: rawState.level as number };
  if (rawState.xp !== undefined) {
    const need = (rules as Record<string, unknown>)[`xpToLevel${state.level + 1}`] as number | undefined;
    if (need === undefined || !isWhole(rawState.xp, 0, need - 1)) fail(`"${at}.state.xp" must be a whole number below the experience the next level takes`);
    state.xp = rawState.xp as number;
  }
  if (rawState.results !== undefined) {
    if (typeof rawState.results !== "string" || !/^[WL]{1,10}$/.test(rawState.results)) fail(`"${at}.state.results" must be 1 to 10 fights written as W and L`);
    state.results = rawState.results as string;
  }
  if (rawState.copies !== undefined) {
    const c = rawState.copies;
    if (!isRecord(c) || !isWhole(c.mine, 0, rules.copiesForThreeStar) || !isWhole(c.seen, 0, 30)) fail(`"${at}.state.copies" must be { mine, seen } whole numbers`);
    state.copies = { mine: (c as { mine: number }).mine, seen: (c as { seen: number }).seen };
  }
  for (const key of Object.keys(rawState)) if (!["stage", "health", "gold", "level", "xp", "results", "copies"].includes(key)) fail(`"${at}.state" has an unknown key "${key}"`);

  const rawScene = raw.scene;
  if (!isRecord(rawScene)) return fail(`"${at}.scene" must be an object`);
  if (!SCENE_PLANS.includes(rawScene.plan as ScenePlan)) fail(`"${at}.scene.plan" must be one of ${SCENE_PLANS.join(", ")}`);
  const scene: SceneSpec = { plan: rawScene.plan as ScenePlan };
  if (rawScene.carryCost !== undefined) {
    if (!isWhole(rawScene.carryCost, rules.minUnitCost, rules.maxUnitCost)) fail(`"${at}.scene.carryCost" must be a cost from ${rules.minUnitCost} to ${rules.maxUnitCost}`);
    scene.carryCost = rawScene.carryCost as number;
  }
  if (rawScene.upgraded !== undefined) {
    if (rawScene.upgraded !== true) fail(`"${at}.scene.upgraded" must be true (or left out)`);
    scene.upgraded = true;
  }
  if (rawScene.carryStars !== undefined) {
    if (!isWhole(rawScene.carryStars, 1, 3)) fail(`"${at}.scene.carryStars" must be 1, 2 or 3`);
    scene.carryStars = rawScene.carryStars as 1 | 2 | 3;
  }
  if (rawScene.pairs !== undefined) {
    if (!isWhole(rawScene.pairs, 0, 3)) fail(`"${at}.scene.pairs" must be 0 to 3`);
    scene.pairs = rawScene.pairs as number;
  }
  if (rawScene.waiting !== undefined) {
    if (rawScene.waiting !== true) fail(`"${at}.scene.waiting" must be true (or left out)`);
    scene.waiting = true;
  }
  if (rawScene.parts !== undefined) {
    if (!isWhole(rawScene.parts, 0, 4)) fail(`"${at}.scene.parts" must be 0 to 4`);
    scene.parts = rawScene.parts as number;
  }
  if (rawScene.noItems !== undefined) {
    if (rawScene.noItems !== true) fail(`"${at}.scene.noItems" must be true (or left out)`);
    scene.noItems = true;
  }
  if (rawScene.highlight !== undefined) {
    if (!SCENE_HIGHLIGHTS.includes(rawScene.highlight as SceneHighlight)) fail(`"${at}.scene.highlight" must be one of ${SCENE_HIGHLIGHTS.join(", ")}`);
    scene.highlight = rawScene.highlight as SceneHighlight;
  }
  if (rawScene.traits !== undefined) {
    if (rawScene.traits !== true) fail(`"${at}.scene.traits" must be true (or left out)`);
    scene.traits = true;
  }
  for (const key of Object.keys(rawScene)) {
    if (!["plan", "carryCost", "upgraded", "carryStars", "pairs", "waiting", "parts", "noItems", "highlight", "traits"].includes(key)) fail(`"${at}.scene" has an unknown key "${key}"`);
  }
  if (state.copies && !scene.carryCost) fail(`"${at}.state.copies" needs "scene.carryCost", so the pool size is known`);
  // The bench holds the pairs' copies, the waiting unit and nothing else of the board's.
  if ((scene.pairs ?? 0) + (scene.waiting ? 1 : 0) > rules.benchSize) fail(`"${at}.scene" puts more on the bench than it holds`);

  const extra = scenarioValues(state, scene.carryCost);
  const line = (value: unknown, field: string) => {
    const resolved = text(value, field, extra);
    sentences(resolved, field);
    return resolved;
  };
  const lines = (value: unknown, field: string, limit: { min: number; max: number }) => {
    if (!Array.isArray(value) || value.length < limit.min || value.length > limit.max) fail(`"${field}" must have ${limit.min} to ${limit.max} lines`);
    return (value as unknown[]).map((v, i) => line(v, `${field}[${i}]`));
  };

  const id = text(raw.id, `${at}.id`);
  if (!/^[a-z0-9-]+$/.test(id)) fail(`"${at}.id" must be lower-case words joined by "-"`);
  const title = line(raw.title, `${at}.title`);
  if (words(title) > L.titleWords) fail(`"${at}.title" must be at most ${L.titleWords} words`);
  const setup = lines(raw.setup, `${at}.setup`, L.setupLines);
  const question = line(raw.question, `${at}.question`);

  if (!Array.isArray(raw.options) || raw.options.length < L.options.min || raw.options.length > L.options.max) {
    fail(`"${at}.options" must have ${L.options.min} to ${L.options.max} options`);
  }
  const seen = new Set<string>();
  const options = (raw.options as unknown[]).map((o, i): ScenarioOption => {
    const of = `${at}.options[${i}]`;
    if (!isRecord(o)) return fail(`"${of}" must be an object`);
    const optionId = text(o.id, `${of}.id`);
    if (seen.has(optionId)) fail(`duplicate option id "${optionId}" in ${at}`);
    seen.add(optionId);
    const optionText = line(o.text, `${of}.text`);
    if (words(optionText) > L.optionWords) fail(`"${of}.text" must be at most ${L.optionWords} words`);
    return { id: optionId, text: optionText, risk: line(o.risk, `${of}.risk`) };
  });
  const bestOptionId = text(raw.bestOptionId, `${at}.bestOptionId`);
  if (!seen.has(bestOptionId)) fail(`"${at}.bestOptionId" "${bestOptionId}" is not one of the options`);

  const matters = lines(raw.matters, `${at}.matters`, L.matters);
  const why = lines(raw.why, `${at}.why`, L.why);
  if (!Array.isArray(raw.changes) || raw.changes.length < L.changes.min || raw.changes.length > L.changes.max) {
    fail(`"${at}.changes" must have ${L.changes.min} to ${L.changes.max} entries`);
  }
  const changes = (raw.changes as unknown[]).map((c, i): ScenarioChange => {
    const of = `${at}.changes[${i}]`;
    if (!isRecord(c)) return fail(`"${of}" must be an object`);
    const when = line(c.if, `${of}.if`);
    if (words(when) > L.changeIfWords) fail(`"${of}.if" must be at most ${L.changeIfWords} words`);
    return { if: when, then: line(c.then, `${of}.then`) };
  });
  const exception = raw.exception === undefined ? undefined : line(raw.exception, `${at}.exception`);
  const fig = raw.figure === undefined ? undefined : figure(raw.figure, `${at}.figure`);
  for (const key of Object.keys(raw)) {
    if (!["id", "title", "setup", "state", "scene", "question", "options", "bestOptionId", "matters", "why", "changes", "exception", "figure"].includes(key)) {
      fail(`"${at}" has an unknown key "${key}"`);
    }
  }
  return {
    id,
    title,
    setup,
    state,
    scene: { ...scene, claim: id },
    question,
    options,
    bestOptionId,
    matters,
    why,
    changes,
    ...(exception ? { exception } : {}),
    ...(fig ? { figure: fig } : {}),
  };
}

/** Every line of a situation's text, for the wording tests. */
export function scenarioText(s: LessonScenario): string[] {
  return [
    s.title,
    ...s.setup,
    s.question,
    ...s.options.flatMap((o) => [o.text, o.risk]),
    ...s.matters,
    ...s.why,
    ...s.changes.flatMap((c) => [c.if, c.then]),
    ...(s.exception ? [s.exception] : []),
  ];
}

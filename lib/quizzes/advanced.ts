/**
 * The advanced quiz scenarios: authored game moments for the "Item decisions"
 * and "Game decisions" subjects, read from data/sets/<set>/advanced-quiz.json
 * (set-specific names live only there). This file holds the file's shape, its
 * checks and the text placeholders; lib/quizzes/load.ts reads the file on the
 * server, and the makers turn each scenario into one question.
 *
 * Text fields may use placeholders, so names and recipes always match the set
 * data and the picture: {{unit:ID}}, {{item:ID}}, {{trait:ID}} (the name),
 * {{parts:ID}} ("Part A + Part B", the item's recipe), {{left:ID}} (the parts
 * still held after building that item from the scenario's `components`), and
 * {{key}} for a number in data/rules.json. Trait counts are worked out from
 * the board, never entered. Pure: no file access, no set data imports.
 */

import { holderFit } from "@/lib/game/item-fit";
import { fightsBefore, healthProblem, streakResults, type HealthReachRules } from "@/lib/game/player-damage";
import { plays, traitCounts } from "@/lib/lessons/augment-choice";
import type { ItemStat } from "@/lib/sets/lookup";
import type { UnitRole } from "@/lib/sets/roles";
import { SCENARIO_KINDS, KIND_SUBJECT, type Difficulty, type QuizSubject, type ScenarioKind } from "./types";

/** A unit on a scenario's board. Where it stands is never entered: lib/boards/positioning places the board by our rules. */
export type ScenarioPiece = { unitId: string; stars: number; itemIds?: string[] };
export type ScenarioBenchUnit = { unitId: string; stars: number };
export type ScenarioOption = { id: string; text?: string; itemId?: string; unitId?: string; note: string };

export type AdvancedScenario = {
  id: string;
  subject: QuizSubject;
  kind: ScenarioKind;
  difficulty: Difficulty;
  /** `xp`: experience already gained towards the next level (shown with what that level takes). */
  facts: { round: string; level: number; health: number; gold: number; streak?: number; xp?: number };
  board: ScenarioPiece[];
  /**
   * The side the board's carry stands on, for a moment about where units
   * stand (the text names that side); the board is still placed by our rules
   * (lib/boards/positioning). Left when not given.
   */
  carrySide?: "left" | "right";
  bench?: ScenarioBenchUnit[];
  /** Item parts on the bench. */
  components?: string[];
  /** Finished items on the bench, not yet given to a unit. */
  items?: string[];
  /**
   * The unit the item choice serves (it may not be on the board yet). When
   * given, the answer's item must be a good fit for it (lib/game/item-fit
   * holderFit: on the unit's usual list, or good by its role and the item's
   * stats); at difficulty 1 every other item option must be a poor fit (off
   * the list, and nothing in its stats serves the unit), so the one idea
   * asked is clear.
   */
  carry?: string;
  prompt: string;
  context: string;
  options: ScenarioOption[];
  answer: string;
  explanation: string;
  takeaway: string;
  lesson: { track: string; id: string };
};

export type AdvancedQuizFile = {
  _note?: string;
  _sources?: Record<string, string>;
  checkedOn: string;
  scenarios: AdvancedScenario[];
};

/** What the checks need from the set data and the lessons. */
export type AdvancedCatalogue = {
  /**
   * A unit of the current set with a picture, or null; its role judges which
   * items it uses. `slots`: team spaces it takes when more than one; `bonus`:
   * what its own trait adds to another trait's count beyond the one it is
   * (both read from the game's trait text, lib/boards/derive unitEffects).
   */
  unit(id: string): { name: string; traits: string[]; role?: UnitRole; usualItems?: string[]; slots?: number; bonus?: Record<string, number> } | null;
  /** An item of the current set (parts, finished, radiant, artifacts), or null; its stat values judge who uses it. */
  item(id: string): { id: string; name: string; isComponent: boolean; category?: string; recipe: [string, string] | null; stats?: ItemStat[]; radiantOf?: { id: string } } | null;
  trait(id: string): { name: string; breakpoints: number[] } | null;
  lessonExists(track: string, id: string): boolean;
};

/** The rules the checks read from data/rules.json (and its numbers for {{key}} placeholders). */
export type AdvancedRules = {
  startingHealth: number;
  eliminatedAtHealth: number;
  maxLevel: number;
  benchSize: number;
  itemsPerUnit: number;
  copiesToUpgrade: number;
  carouselRound: number;
  monsterRound: number;
  playerDamageBaseByStage: number[];
  playerDamagePerUnit: number;
} & HealthReachRules;

export const SCENARIO_SUBJECTS: readonly QuizSubject[] = ["item-decisions", "game-decisions"];

/** Kinds whose item options must each be built from the scenario's held parts. */
const FROM_PARTS: ReadonlySet<ScenarioKind> = new Set(["item-from-parts", "item-slam"]);

const ROUND = /^[1-9]-[1-9]$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TOKEN = /\{\{(unit|item|trait|parts|left):([^}]+)\}\}/g;
const RULE_TOKEN = /\{\{(\w+)\}\}/g;

/** The parts left after taking an item's recipe out of the held parts (each part once), or null when they can't build it. */
export function partsLeft(held: readonly string[], recipe: readonly [string, string] | null): string[] | null {
  if (!recipe) return null;
  const left = [...held];
  for (const part of recipe) {
    const at = left.indexOf(part);
    if (at < 0) return null;
    left.splice(at, 1);
  }
  return left;
}

/**
 * Fill a scenario's placeholders. Throws naming the placeholder when an id is
 * unknown or an item can't be built from the held parts.
 */
export function resolveScenarioText(text: string, s: Pick<AdvancedScenario, "components">, cat: AdvancedCatalogue, rules: Record<string, unknown>): string {
  const named = text.replace(TOKEN, (_m, kind: string, id: string) => {
    if (kind === "unit") return cat.unit(id)?.name ?? fail(`unknown unit ${id}`);
    if (kind === "trait") return cat.trait(id)?.name ?? fail(`unknown trait ${id}`);
    const item = cat.item(id) ?? fail(`unknown item ${id}`);
    if (kind === "item") return item.name;
    if (!item.recipe) return fail(`${id} has no recipe`);
    if (kind === "parts") return item.recipe.map((p) => cat.item(p)?.name ?? fail(`unknown component ${p}`)).join(" + ");
    const left = partsLeft(s.components ?? [], item.recipe) ?? fail(`${id} can't be built from the held components`);
    if (left.length === 0) return "no components";
    return left.map((p) => cat.item(p)?.name ?? p).join(" and ");
  });
  const filled = named.replace(RULE_TOKEN, (_m, key: string) => {
    const value = rules[key];
    if (typeof value !== "number" && typeof value !== "string") return fail(`unknown placeholder {{${key}}}`);
    return String(value);
  });
  if (filled.includes("{{") || filled.includes("}}")) fail("a placeholder is malformed");
  return filled;
}

function fail(problem: string): never {
  throw new Error(problem);
}

const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);
const isText = (t: unknown): t is string => typeof t === "string" && t.trim() !== "";

/** Experience the level after `level` takes (data/rules.json xpToLevelN), or undefined at the top level. */
export function xpToNext(level: number, rules: Record<string, unknown>): number | undefined {
  const need = rules[`xpToLevel${level + 1}`];
  return typeof need === "number" ? need : undefined;
}

/**
 * Checks an advanced quiz file against the set data, the lessons and
 * data/rules.json. Returns the problems (empty when good):
 * ids unique; subject and kind known and agreeing; difficulty 1 to 3; facts
 * possible by the rules (a round like 3-2, level 1 to max, `xp` below what
 * the next level takes, health above 0 and inside what the damage rules can
 * reach by that round with the streak as the latest results, lib/game/player-damage
 * healthRange; a streak no longer than the fights so far); no board positions
 * entered (lib/boards/positioning places every board; `carrySide` left or
 * right when given); no more team spaces than the level (a unit can take more than
 * one), stars 1 to 3, at most
 * `itemsPerUnit` finished items each and no emblems (traits are counted from
 * units alone); a bench that fits; no three same-star copies (they would have
 * combined); every unit and item id in the current set; `components` are
 * item parts and `items` finished items; options unique, each with a note;
 * item options built from the held parts for item-from-parts and item-slam;
 * the `carry` rule (the answer's item is a good fit for the carry by role and
 * stats; at difficulty 1 the other items are poor fits); when one finished
 * item waits on the bench and the options are units, the answer's unit has a
 * free slot and is a good fit for it; the answer among the options; the
 * lesson exists; every placeholder fills.
 *
 * Fit comes from lib/game/item-fit (role and stats), never from whether an
 * item is on a unit's usual list. These checks keep the answer a sound
 * holder and a beginner's misfits clear; whether a good-fit distractor
 * loses for the reason its note gives (stage, health, parts left, a holder
 * about to be replaced) is the author's to check against the board.
 */
export function validateAdvancedQuiz(file: AdvancedQuizFile, cat: AdvancedCatalogue, rules: AdvancedRules & Record<string, unknown>): string[] {
  const problems: string[] = [];
  if (!DAY.test(file?.checkedOn ?? "")) problems.push(`file: checkedOn "${file?.checkedOn}" is not a date`);
  if (!Array.isArray(file?.scenarios)) return [...problems, "file: scenarios must be a list"];
  const ids = new Set<string>();
  for (const [i, s] of file.scenarios.entries()) {
    const where = `scenario ${isText(s?.id) ? s.id : `#${i}`}`;
    const say = (what: string) => problems.push(`${where}: ${what}`);
    if (!isText(s?.id) || ids.has(s.id)) say("id is missing or repeated");
    ids.add(s?.id);
    if (!SCENARIO_SUBJECTS.includes(s.subject)) say(`subject "${s.subject}" is not ${SCENARIO_SUBJECTS.join(" or ")}`);
    if (!SCENARIO_KINDS.includes(s.kind)) say(`kind "${s.kind}" is unknown`);
    else if (KIND_SUBJECT[s.kind] !== s.subject) say(`kind ${s.kind} belongs to ${KIND_SUBJECT[s.kind]}, not ${s.subject}`);
    if (![1, 2, 3].includes(s.difficulty)) say(`difficulty ${s.difficulty} is not 1, 2 or 3`);

    // Facts against the rules.
    const f = s.facts ?? ({} as AdvancedScenario["facts"]);
    const streak = f.streak ?? 0;
    if (!ROUND.test(f.round ?? "")) say(`round "${f.round}" must look like 3-2`);
    const fights = fightsBefore(f.round ?? "", rules);
    if (!isInt(f.level) || f.level < 1 || f.level > rules.maxLevel) say(`level ${f.level} is not 1 to ${rules.maxLevel}`);
    if (!isInt(f.health) || f.health <= rules.eliminatedAtHealth || f.health > rules.startingHealth)
      say(`health ${f.health} is not above ${rules.eliminatedAtHealth} and at most ${rules.startingHealth}`);
    if (!isInt(f.gold) || f.gold < 0) say(`gold ${f.gold} is not a whole number of 0 or more`);
    if (f.xp !== undefined) {
      const need = xpToNext(f.level, rules);
      if (need === undefined || !isInt(f.xp) || f.xp < 0 || f.xp >= need) say(`xp ${f.xp} must be a whole number below the ${need ?? "(none at the top level)"} experience the next level takes`);
    }
    if (!isInt(streak) || Math.abs(streak) > fights.length) say(`a streak of ${streak} is longer than the ${fights.length} player fights before ${f.round}`);
    // Health the damage rules can reach by this round, with the streak as the latest results (lib/game/player-damage).
    const healthWrong = isInt(f.health) && f.health > rules.eliminatedAtHealth && f.health <= rules.startingHealth && isInt(streak) && Math.abs(streak) <= fights.length ? healthProblem(f.round, f.health, streakResults(streak, fights.length), rules) : null;
    if (healthWrong) say(healthWrong);

    // The board and bench.
    const board = Array.isArray(s.board) ? s.board : [];
    const bench = Array.isArray(s.bench) ? s.bench : [];
    if (board.length === 0) say("the board is empty");
    const spaces = board.reduce((n, p) => n + (cat.unit(p.unitId)?.slots ?? 1), 0);
    if (isInt(f.level) && spaces > f.level)
      say(`${board.length} units${spaces > board.length ? ` taking ${spaces} team spaces` : ""} on the board is more than level ${f.level} allows`);
    if (bench.length > rules.benchSize) say(`${bench.length} units do not fit a bench of ${rules.benchSize}`);
    if (s.carrySide !== undefined && s.carrySide !== "left" && s.carrySide !== "right") say(`carrySide "${s.carrySide}" is not left or right`);
    for (const p of board) {
      const at = `${p.unitId} on the board`;
      if (!cat.unit(p.unitId)) say(`unit ${p.unitId} is not in the set data`);
      // Positions come from our own rules, never from the file (owner, 2026-11-16).
      for (const field of ["row", "col", "hex", "hexes"]) if (Object.hasOwn(p, field)) say(`${at}: "${field}" is entered; where units stand comes from lib/boards/positioning`);
      if (![1, 2, 3].includes(p.stars)) say(`${at}: stars ${p.stars} is not 1 to 3`);
      const held = p.itemIds ?? [];
      if (held.length > rules.itemsPerUnit) say(`${at} holds more than ${rules.itemsPerUnit} items`);
      for (const id of held) {
        const item = cat.item(id);
        if (!item) say(`${at}: item ${id} is not in the set data`);
        else if (item.isComponent) say(`${at}: ${id} is a component; units on the board hold finished items here`);
        else if (item.category === "emblem") say(`${at}: ${id} is an emblem, which would change the trait counts`);
      }
    }
    for (const b of bench) {
      if (!cat.unit(b.unitId)) say(`bench unit ${b.unitId} is not in the set data`);
      if (![1, 2, 3].includes(b.stars)) say(`bench ${b.unitId}: stars ${b.stars} is not 1 to 3`);
    }
    const copies = new Map<string, number>();
    for (const u of [...board, ...bench]) if (u.stars < 3) copies.set(`${u.unitId}:${u.stars}`, (copies.get(`${u.unitId}:${u.stars}`) ?? 0) + 1);
    for (const [key, n] of copies) if (n >= rules.copiesToUpgrade) say(`${n} copies of ${key.replace(":", " at ")} stars would have combined`);
    for (const id of s.components ?? []) if (!cat.item(id)?.isComponent) say(`component ${id} is not a component of the set`);
    for (const id of s.items ?? []) {
      const item = cat.item(id);
      if (!item || item.isComponent) say(`item ${id} is not a finished item of the set`);
    }

    // Options and the answer.
    const options = Array.isArray(s.options) ? s.options : [];
    if (options.length < 2 || options.length > 4) say(`${options.length} options; give 2 to 4`);
    const optionIds = new Set<string>();
    for (const o of options) {
      if (!isText(o.id) || optionIds.has(o.id)) say(`option id "${o.id}" is missing or repeated`);
      optionIds.add(o.id);
      if (!isText(o.note)) say(`option ${o.id} has no note`);
      if (!isText(o.text) && !o.itemId && !o.unitId) say(`option ${o.id} needs text, an item or a unit`);
      if (o.unitId && !cat.unit(o.unitId)) say(`option ${o.id}: unit ${o.unitId} is not in the set data`);
      if (o.itemId) {
        const item = cat.item(o.itemId);
        if (!item) say(`option ${o.id}: item ${o.itemId} is not in the set data`);
        else if (FROM_PARTS.has(s.kind) && !partsLeft(s.components ?? [], item.recipe))
          say(`option ${o.id}: ${o.itemId} can't be built from the held components`);
      }
    }
    if (!optionIds.has(s.answer)) say(`answer "${s.answer}" is not one of the options`);
    const answer = options.find((o) => o.id === s.answer);
    if (s.carry !== undefined) {
      const carry = cat.unit(s.carry);
      if (!carry) say(`carry ${s.carry} is not in the set data`);
      const fit = (o: ScenarioOption) => {
        const item = o.itemId ? cat.item(o.itemId) : null;
        return carry && item ? holderFit(item, carry) : "unknown";
      };
      if (carry && answer?.itemId && fit(answer) !== "good") say(`the answer's item ${answer.itemId} is not a good fit for ${s.carry} by its role and the item's stats`);
      if (carry && s.difficulty === 1)
        for (const o of options.filter((x) => x.itemId && x.id !== s.answer && fit(x) !== "poor"))
          say(`option ${o.id}: at difficulty 1 a wrong item should be a poor fit for ${s.carry}, and ${o.itemId} is not`);
    }
    const benchItem = s.items?.length === 1 ? cat.item(s.items[0]) : null;
    if (benchItem && answer?.unitId) {
      const holder = cat.unit(answer.unitId);
      const piece = board.find((p) => p.unitId === answer.unitId);
      if ((piece?.itemIds?.length ?? 0) >= rules.itemsPerUnit) say(`the answer's unit ${answer.unitId} has no free item slot`);
      if (holder && holderFit(benchItem, holder) !== "good") say(`${s.items![0]} is not a good fit for the answer's unit ${answer.unitId} by its role and the item's stats`);
    }

    // Text and lesson.
    for (const field of ["prompt", "context", "explanation", "takeaway"] as const) if (!isText(s[field])) say(`"${field}" must be a non-empty string`);
    if (!s.lesson || !cat.lessonExists(s.lesson.track, s.lesson.id)) say(`lesson ${s.lesson?.track}/${s.lesson?.id} does not exist`);
    const texts = [s.prompt, s.context, s.explanation, s.takeaway, ...options.flatMap((o) => [o.text ?? "", o.note])];
    for (const text of texts) {
      if (typeof text !== "string") continue;
      try {
        resolveScenarioText(text, s, cat, rules);
      } catch (e) {
        say(`"${text.slice(0, 40)}...": ${(e as Error).message}`);
      }
    }
    const shown = options.map((o) => optionText(o, s, cat, rules));
    if (new Set(shown).size !== shown.length) say("two options read the same");
  }
  return problems;
}

/** An option's words: its text, else its item's or unit's name. */
export function optionText(o: ScenarioOption, s: Pick<AdvancedScenario, "components">, cat: AdvancedCatalogue, rules: Record<string, unknown>): string {
  try {
    if (o.text) return resolveScenarioText(o.text, s, cat, rules);
  } catch {
    return o.text ?? "";
  }
  return (o.itemId && cat.item(o.itemId)?.name) || (o.unitId && cat.unit(o.unitId)?.name) || o.id;
}

/** A unit's traits as counted on the board: its own, plus each trait its bonus adds (listed once more per extra count). */
function countedTraits(id: string, cat: AdvancedCatalogue): string[] {
  const unit = cat.unit(id);
  if (!unit) return [];
  return [...unit.traits, ...Object.entries(unit.bonus ?? {}).flatMap(([trait, n]) => Array.from({ length: n }, () => trait))];
}

/** Traits switched on by the board (each unit once, with its trait bonus), most units first. */
export function scenarioTraitsOn(board: readonly ScenarioPiece[], cat: AdvancedCatalogue): { id: string; name: string; count: number }[] {
  const counts = traitCounts(
    board.map((p) => p.unitId),
    (id) => countedTraits(id, cat),
  );
  return [...counts]
    .flatMap(([id, count]) => {
      const trait = cat.trait(id);
      return trait && plays(counts, trait.breakpoints, id) ? [{ id, name: trait.name, count }] : [];
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

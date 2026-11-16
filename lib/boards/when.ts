/**
 * The "Play it when / Skip it when" box on a recommended board: does this
 * game give you a realistic path to the board? Owner, 2026-11-13: not a
 * checklist of units by a round, but the game state an experienced player
 * reads, specific to the board, and only real conditions. Every line is built
 * from the board's facts (`whenSignals`), in four groups:
 *
 * - what the board depends on: an emblem a source says it needs, or an item
 *   part its carry's main items need (`emblemFact`, `partDependency`); an
 *   emblem that only makes it stronger gets a play line, no skip; a missing
 *   part is no skip either (audit B-7), but a Commit or pivot line;
 * - economy: a fast board banks gold for its roll, with how often that
 *   level's shops show the cost it rolls for; a board that rolls in stage 4
 *   banks through stage 3 while buying copies;
 * - health and tempo: a fast 9 board can wait for level 9 on a strong start
 *   (or the plan's win streak), a board that rolls in stage 3 is how you stop
 *   losing early, a board that rolls in stage 4 can't wait when health runs
 *   low, and the plan's own fallback (no upgrade asked for before the plan's
 *   own roll for it: owner's brief, 2026-11-14);
 * - which early units lead in and which of them stay on the final board;
 * - contest, judged from the shared pool: how many rivals the carry's star
 *   target bears (`contestFact`), the one threshold the skip, commit and
 *   pivot lines all use.
 *
 * Owner's brief, 2026-11-14: the heading already names the board, so the
 * carry's name appears at most once a list (`checkWhen`), and each line is
 * one decision, worded from what differs (cost, star target, roll stage).
 *
 * A Niche board (weaker on average) leads its play list with up to two
 * viability conditions from real numbers (owner, 2026-11-13): an emblem, the
 * carry's full build or an item with which its games place clearly better
 * than its own average (`lifts`, saved by `npm run fetch-meta-boards`).
 *
 * Under both lists, "Commit or pivot" (config/boards.ts `BOARD_DECIDE`): when
 * the game has given you enough to go all in (for a carry the plan takes to 3
 * stars, a few copies with no more rivals than it bears; the emblem the board
 * depends on; parts for the items of a carry that depends on an item part),
 * what to do without that part, and the saved board to move to if the carry
 * is contested (`pivotFact`, worked out over every saved board), with what
 * carries over. Every item a line names is one the same card shows on the
 * carry (`topItems`, audit B-6).
 *
 * A round is written only where the stage plan has one (a level, a roll, a
 * fallback). `checkWhen` rebuilds each fact and tests every line against it.
 * Pure: names come from the context, never from code.
 */

import { listWords } from "@/lib/format";
import { BOARD_DECIDE, BOARD_WHEN } from "@/config/boards";
import { parseRound, roundOrder, type StageKey } from "./notes";
import type { Strength } from "./strength";
import { reachedAt, spacesOf, splitTerms, term, traitCounts, wordCount, type TextPart, type TipInput, type TipUnit } from "./tips";

/** An item as the box needs it. */
export type WhenItem = { id: string; name: string; component: boolean; emblemTraitId?: string; parts: string[] };

/** What the box is built and checked from. */
export type WhenContext = {
  tipInput: TipInput;
  /** Item lookup (catalogue). */
  item(id: string): WhenItem | null;
  /** Trait names and breakpoints (catalogue). */
  trait(id: string): { name: string; breakpoints: number[] } | null;
  /** The carry's items in the picture. */
  carryItems: string[];
  /** The carry's recommended items, most recommended first (unit-items.json; ids in order, no play numbers). */
  recommended: string[];
  /** Emblems on the shown board and who holds them. */
  emblems: { item: string; holder: string }[];
  /** Every item on the shown board and who holds it, in board order (for naming a team item's holder). */
  heldItems?: { item: string; holder: string }[];
  /** Copies of each unit in the shared pool by cost, 1-cost first (data/rules.json poolCopiesCost1..5). */
  pool: number[];
  /** Copies that make a 2-star (data/rules.json copiesToUpgrade); a 3-star takes `tipInput.copiesForThreeStar`. */
  copiesToUpgrade: number | null;
  /** Emblems a source says this board needs (board-notes.json `emblemRequired`). */
  emblemRequired: string[];
  /** The board's strength label (lib/boards/strength.ts); a Niche board leads with its viability conditions. */
  strength?: Strength;
  /** When the board places clearly better than its own average (meta-boards.json `lifts`), best first. */
  lifts?: Lift[];
  /** The saved board to move to if the carry is contested (`pivotFact` over every saved board), or null when none fits. */
  pivot?: PivotFact | null;
  /**
   * Units that could hold the carry's items if it is contested away: every unit of the set with its recommended
   * items (unit-items.json, most recommended first), for `holderFact`. Empty or missing: no holder is named.
   */
  holderPool?: (TipUnit & { items: string[] })[];
  /** The units an item is best on (unit-items.json `itemUsers`, best first), for ranking holders. */
  itemUsers?(itemId: string): string[];
  /** Carries of saved boards that take them to 3 stars: their worth is the 3-star, so they are no holder to switch to. */
  rerollCarries?: string[];
  /** The carry of the `pivot` board: the stop line may name it as the holder when the long-term pivot's level finds it. */
  pivotCarry?: string;
};

/** A saved board as the pivot rule weighs it (`pivotBoard`). */
export type PivotBoard = {
  id: string;
  /** The board's name on the page. */
  name: string;
  carry: string;
  /** Every unit on the final board. */
  units: string[];
  /** The carry's finished items as the card shows them (`topItems`), at most `BOARD_DECIDE.pivotTopItems`, best first. */
  items: string[];
  /** All the finished items the card shows on the carry (`topItems`): what a carry moving here takes over. */
  allItems: string[];
  /** Every finished item the carry can use: those shown and its recommended ones. A pivot here must suit the items moving over. */
  uses?: string[];
  /** The carry's cost: a 1- or 2-cost carry may sit on another board that a pivot moves to. */
  carryCost: number;
  /** The level the plan finds the carry at (`carryLevelOf`), or null. */
  carryLevel: number | null;
  /** That level's shop share (per 100) at the carry's cost: under `BOARD_WHEN.econMinShare` the board is a high roll, no rescue. */
  carryShare: number | null;
  strength: Strength;
  /** The level the board rolls at (`rollLevelOf`), or null. */
  level: number | null;
  /** The plan takes the carry to 3 stars. */
  rerolls: boolean;
  /** A source says it needs an emblem, or an emblem on it holds up a step it depends on. */
  needsEmblem: boolean;
  /** A variation, shown as a tab on its main board. */
  variant: boolean;
  /** 1 is the most played. */
  popularity: number;
};

/** The board to move to: its id and name, the carry's items it shares (best first) out of how many, the units both boards field, and whether it rerolls. */
export type PivotFact = {
  board: string;
  name: string;
  items: string[];
  of: number;
  units: number;
  match: "items" | "units";
  rerolls: boolean;
  /** The level the board finds its carry at (`carryLevelOf`). */
  level: number | null;
  /**
   * "now": a fast board at this board's level or lower, playable with what you have; "later": one that needs more
   * levels (a fast board from a reroll board, or a higher level), a long-term option with its condition.
   */
  when: "now" | "later";
};

/** A unit that can hold the carry's items: its id, the carry's top items it uses (best first), and whether it is on the board. */
export type HolderFact = { unit: string; items: string[]; onBoard: boolean; level?: true };

/** A condition under which the board's games place better than its own average: an emblem, the carry's full build, or an item. */
export type Lift = { kind: "emblem" | "item" | "build"; items: string[]; unit?: string; count: number; avgPlace: number; base: number };
/** Viability conditions a Niche board's play list leads with, at most. */
export const NICHE_VIABILITY_LINES = 2;

/** One line of the box. Units and items are catalogue ids; the sentence is written by `signalText`. */
export type WhenSignal =
  /** Play: you hold an emblem the board depends on or that takes a trait a step. */
  | { kind: "emblem"; item: string }
  /** Play: you have the item part the carry's main items share. */
  | { kind: "part"; item: string }
  /** Play, fast board: you can bank gold for the roll at its level; `odds` is the share of that level's shop slots (per 100) at `cost`. */
  | {
      kind: "econ";
      level: number;
      at?: string;
      cost: number;
      odds: number;
      /** The roll's 2-star targets, when it looks for two or more: what the banked gold has to find. */
      targets?: string[];
      /** The carry's cost is under `BOARD_WHEN.econMinShare` of this level's shops: the next level that shows it more, and its share. */
      rare?: { level: number; odds: number };
      /** The plan's next level after the roll and its round, said in place of the shop share. */
      then?: { level: number; at: string };
    }
  /** Play, a board that rolls in stage 4: you can bank gold through stage `through` while buying copies for the roll. */
  | { kind: "save"; level: number; through: number; at?: string }
  /** Play, fast board: a strong start (or the plan's win streak) lets you wait for the roll at `level`. */
  | { kind: "streak"; level: number; at?: string; plan: boolean }
  /** Play, a board that rolls by stage 3: it is how you stop losing early. */
  | { kind: "stabilise"; level: number; stage?: number; at?: string }
  /** Play: the early units that lead into the board (the line says which of them stay). */
  | { kind: "path"; units: string[] }
  /** Play, a Niche board: a condition its games place clearly better under (`lifts`): places better by `gain`; `also` on the second one. */
  | { kind: "viable"; lift: "emblem" | "item" | "build"; items: string[]; unit?: string; gain: number; also?: true; team?: true; holder?: string }
  /** Skip: no copy of the emblem the board depends on (by the round the board rolls, when that is in stage 4 or later). */
  | { kind: "no-emblem"; item: string; by?: string }
  /**
   * Decide: no copy of the item part the carry's items share by the plan's first roll; the board can still be played,
   * the card's other item first (audit B-7: one component is no reason to skip a board).
   */
  | { kind: "no-part"; item: string; by?: string }
  /** Skip: the stage plan's own fallback (low on health at a round: stop saving and stabilize), and the roll it would otherwise save for. */
  | { kind: "losing"; by: string; then: "other-board" | "four-cost-board"; roll?: string }
  /** Skip: how many rivals the carry's star target bears (`contestFact`). */
  | { kind: "contested"; units: string[]; stars: 2 | 3; need: number; pool: number; rivals: number }
  /** Skip, a board that rolls in stage 4 or later: low on health in the stage before its roll at `by`. */
  | { kind: "low-health"; by: string; level: number; twoStars?: number }
  /**
   * Commit: for a carry the plan takes to 3 stars, a few copies with fewer rivals than `rivals` (the carry's
   * `contestFact`) collecting them (`unit`); the emblem the board depends on; parts for the items the card shows on
   * the carry built from the part it depends on; then the roll (`level`, `at`) as far as fits, said as a slow roll when the
   * plan's roll is one (`slow`).
   */
  | { kind: "commit"; unit?: string; rivals?: number; emblem?: string; items: string[]; level?: number; at?: string; slow?: true }
  /**
   * Stop: when contest makes the carry no longer worth chasing (the skip line's rivals; for a 3-star carry, one rival
   * unless you hold clearly more copies, docs/rules/spending.md rule 3b), stop rolling for it and give its items to `holder` (`holderFact`); a 2-star carry
   * (`reroll` false) is rolled as usual with `holder` as the backup if the roll misses (docs/rules/spending.md rule 3b).
   * Either names the items it uses as far as fits (`reason`), or with no holder, play your strongest board around them.
   */
  | { kind: "stop"; unit: string; rivals: number; holder?: string; items: string[]; onBoard?: boolean; level?: true; short?: true; reroll: boolean; reason: PivotReason }
  /**
   * Pivot: another saved board (`pivotFact`) that shares the carry's items or most of its units. "now": with the skip
   * line's rivals on the carry, play it at its level; "later": long-term, if healthy with gold for its level.
   */
  | {
      kind: "pivot";
      unit: string;
      board: string;
      name: string;
      items: string[];
      of: number;
      sharedUnits: number;
      match: "items" | "units";
      reason: PivotReason;
      /** The carry's `contestFact` rivals: the same threshold as the skip line. */
      rivals: number;
      when: "now" | "later";
      level: number;
    };

/**
 * How much of the pivot line's reason fits the word budget: the shared items
 * by name, how many it shares, or none. The trigger and "pivot to {board}"
 * always stay (owner's lead, 2026-11-14); only the reason shrinks.
 */
export type PivotReason = "named" | "count" | "none";

/** `decide`: the commit and pivot lines, under the play and skip lists. */
export type BoardWhen = { play: WhenSignal[]; skip: WhenSignal[]; decide?: WhenSignal[] };
export type WhenLine = { text: string; parts?: TextPart[]; signal: WhenSignal };
export type WhenBox = { play: WhenLine[]; skip: WhenLine[]; decide: WhenLine[] };

/** Lines in the box (play, skip, commit and pivot) and words a line; a commit or pivot line's budget is config/boards.ts `BOARD_WHEN.decideWords`. */
export const WHEN_LIMITS = { play: [1, 3], skip: [1, 3], decide: [0, 4], words: 16, decideWords: BOARD_WHEN.decideWords } as const;
export const PLAY_KINDS: readonly WhenSignal["kind"][] = ["viable", "emblem", "part", "econ", "save", "streak", "stabilise", "path"];
export const SKIP_KINDS: readonly WhenSignal["kind"][] = ["no-emblem", "losing", "contested", "low-health"];
export const DECIDE_KINDS: readonly WhenSignal["kind"][] = ["commit", "no-part", "stop", "pivot"];
/** Lines that come only from the play style and the usual timings: an unrated board leaves them out while it has others. */
const STYLE_KINDS: readonly WhenSignal["kind"][] = ["econ", "streak", "save", "stabilise"];
/** Signals about items and emblems: listed first, since the board depends on them. */
const DEPENDENCY_KINDS: readonly WhenSignal["kind"][] = ["emblem", "no-emblem", "part", "no-part"];
/** Glossary terms the box links. */
export const WHEN_TERMS = { streak: "streak", stabilise: "stabilize", contested: "contested", pivot: "pivot" } as const;

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const article = (word: string) => `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;
const stageOf = (round: string) => parseRound(round)?.[0] ?? 0;
const STAGE_NUMBER: Record<StageKey, number> = { "1-2": 2, "3": 3, "4": 4, "5+": 5 };
const NUMBER_WORDS = ["", "one", "two", "three", "four", "five", "six", "seven"];

const isFast = (ctx: WhenContext) => ctx.tipInput.notes?.pattern === "fast-8-9" || ctx.tipInput.style?.kind === "fast-level";

/** Units the box may name: the guide's early board and the final board. */
function unitsOf(ctx: WhenContext): TipUnit[] {
  return [...ctx.tipInput.board, ...ctx.tipInput.early];
}

/** The plan's steps in stage order, each with its stage. */
function planSteps(ctx: WhenContext) {
  const stages = ctx.tipInput.notes?.stages;
  return (["1-2", "3", "4", "5+"] as StageKey[]).flatMap((key) => (stages?.[key] ?? []).map((step) => ({ key, step })));
}

/** Rounds the plan names (levels, rolls, fallbacks): the only rounds a line may write. */
function planRounds(ctx: WhenContext): Set<string> {
  const rounds = new Set<string>();
  for (const { step } of planSteps(ctx)) {
    if ((step.do === "level" || step.do === "roll") && step.at) rounds.add(step.at);
    if (step.do === "fallback" && step.by) rounds.add(step.by);
  }
  return rounds;
}

/** The round the plan reaches a level, or undefined. */
const levelRound = (ctx: WhenContext, level: number) => planSteps(ctx).flatMap(({ step }) => (step.do === "level" && step.to === level && step.at ? [step.at] : []))[0];

/** `slow`: a slow roll (only the gold above the interest cap), not a roll-down. */
type Roll = { level: number; at?: string; stage: number; units: string[]; slow?: true };

/** A roll step as the box needs it: its round (its own, or when the plan reaches its level) and the stage it falls in. */
function toRoll(ctx: WhenContext, key: StageKey, step: { level: number; at?: string; slow?: true; for: { unit: string }[] }): Roll {
  const at = step.at ?? levelRound(ctx, step.level);
  const stage = at && stageOf(at) >= STAGE_NUMBER[key] ? stageOf(at) : STAGE_NUMBER[key];
  return { level: step.level, ...(at && stageOf(at) === stage ? { at } : {}), stage, units: [...new Set(step.for.map((t) => t.unit))], ...(step.slow ? { slow: true as const } : {}) };
}

/** The plan's first roll, or null. */
function firstRoll(ctx: WhenContext): Roll | null {
  const found = planSteps(ctx).find(({ step }) => step.do === "roll");
  return found && found.step.do === "roll" ? toRoll(ctx, found.key, found.step) : null;
}

/** Whether a roll of the plan looks for the carry (a key carry is bought copy by copy instead). */
const carryRolled = (ctx: WhenContext) => planSteps(ctx).some(({ step }) => step.do === "roll" && step.for.some((f) => f.unit === ctx.tipInput.carryId));

/** A fast board's big roll: the plan's roll for its carry, else its roll at the style's level (else 8), else its first roll. */
function fastRoll(ctx: WhenContext): Roll | null {
  const level = ctx.tipInput.style?.level ?? 8;
  const steps = planSteps(ctx);
  const found =
    steps.find(({ step }) => step.do === "roll" && step.for.some((t) => t.unit === ctx.tipInput.carryId)) ??
    steps.find(({ step }) => step.do === "roll" && step.level === level);
  return found && found.step.do === "roll" ? toRoll(ctx, found.key, found.step) : firstRoll(ctx);
}

/** Star level the plan rolls for (or the board shows) for a unit. */
function targetStars(ctx: WhenContext, id: string): number {
  let best = 0;
  for (const { step } of planSteps(ctx)) {
    if (step.do === "roll") for (const t of step.for) if (t.unit === id) best = Math.max(best, t.stars);
    if (step.do === "key" && step.unit === id) best = Math.max(best, step.stars);
  }
  if ((ctx.tipInput.board.find((u) => u.id === id)?.stars ?? 0) >= 3) best = 3;
  return best;
}

/** A finished item built from two parts, not an emblem: what the item-part rule weighs. */
function builtItem(ctx: WhenContext, id: string): WhenItem | null {
  const item = ctx.item(id);
  return item && !item.component && !item.emblemTraitId && item.parts.length === 2 ? item : null;
}

/**
 * The share of the carry's recommended items built from a part, weighted by
 * rank (with n items, the first weighs n and the last 1). The saved list has
 * ids in order but no play numbers, so rank stands in for games. For the report
 * and tests; the rule itself is `partDependency`.
 */
export function partShare(ctx: WhenContext, part: string): number {
  const list = ctx.recommended.flatMap((id) => builtItem(ctx, id) ?? []);
  const total = (list.length * (list.length + 1)) / 2;
  return total === 0 ? 0 : list.reduce((sum, item, i) => sum + (item.parts.includes(part) ? list.length - i : 0), 0) / total;
}

/**
 * The item part the carry really depends on, or null: its two most
 * recommended items (emblems left out) are both built from it, and so are
 * most of its items in the picture. Both top items sharing a part puts the
 * part's rank-weighted share (`partShare`) at 60% or more of a list of up to
 * five; a carry whose good items spread over several parts gets no item
 * signal (owner, 2026-11-13: "any of the units can use a variety of items").
 */
export function partDependency(ctx: WhenContext): { part: string; share: number } | null {
  const top = ctx.recommended.flatMap((id) => builtItem(ctx, id) ?? []).slice(0, 2);
  if (top.length < 2) return null;
  const shown = ctx.carryItems.flatMap((id) => builtItem(ctx, id) ?? []);
  const parts = [...new Set(top[0].parts)].filter((p) => top[1].parts.includes(p) && shown.filter((i) => i.parts.includes(p)).length * 2 > shown.length);
  const best = parts.map((part) => ({ part, share: partShare(ctx, part) })).sort((a, b) => b.share - a.share)[0];
  return best ?? null;
}

/**
 * What an emblem does for this board, or null when nothing the data shows.
 * `depends`: it is on the shown board and a source says the board needs it
 * (`emblemRequired`; the step it holds up alone cannot tell a need from a
 * boost: Lunar 3 falling to 2 still leaves a step). `held`: it is on the
 * shown board, not required, and taking it away drops its trait below the
 * step shown, so the board is stronger with it. Otherwise, when it is one of
 * the carry's recommended items, the carry lacks the trait and one more unit
 * reaches the trait's next step, an upgrade on the carry. `step`: the step
 * the trait reaches with it.
 */
export function emblemFact(ctx: WhenContext, id: string): { trait: string; holder: string; step: number; depends: boolean; held: boolean } | null {
  const trait = ctx.item(id)?.emblemTraitId;
  const tr = trait ? ctx.trait(trait) : null;
  if (!trait || !tr) return null;
  const count = traitCounts(ctx.tipInput.board).get(trait) ?? 0;
  // Held by a unit it gives the trait to (an emblem on a unit with the trait already adds nothing).
  const held = ctx.emblems.find((e) => e.item === id && ctx.tipInput.board.some((u) => u.id === e.holder && u.emblemTraitIds?.includes(trait)));
  if (held) {
    const step = reachedAt(tr.breakpoints, count);
    if (ctx.emblemRequired.includes(id)) return { trait, holder: held.holder, step, depends: true, held: true };
    return step > reachedAt(tr.breakpoints, count - 1) ? { trait, holder: held.holder, step, depends: false, held: true } : null;
  }
  const carry = ctx.tipInput.board.find((u) => u.id === ctx.tipInput.carryId);
  if (!carry || carry.traitIds.includes(trait) || count === 0 || !ctx.recommended.includes(id)) return null;
  const step = reachedAt(tr.breakpoints, count + 1);
  return step > reachedAt(tr.breakpoints, count) ? { trait, holder: carry.id, step, depends: false, held: false } : null;
}

/**
 * The most rivals a contest line may name. Seven opponents rarely put more than two on one unit, so a line that
 * needs three or more ("Five or more rivals contest Hecarim") would never fire; it is left out instead.
 */
export const MAX_CONTEST_RIVALS = 2;

/**
 * How much contest a unit bears, from the shared pool: a 3-star (a unit the
 * plan rolls to 3 stars or the board shows at 3) needs `copiesForThreeStar`
 * copies, any other key unit a 2-star's `copiesToUpgrade`. A 3-star target
 * bears no rival at any cost: one rival makes it much harder, so you race
 * only with clearly more copies (docs/rules/spending.md rule 3b). For a
 * 2-star, rivals chasing it each take as many; `rivals` is the fewest that
 * leave you no spare copies (rivals x need >= pool - need): a 4-cost 2-star
 * (3 of 10) bears two, since one rival barely changes a 2-star search. Null
 * when it would take more than `MAX_CONTEST_RIVALS` rivals: that many players
 * on one unit does not happen, so no line (skip, stop, commit or pivot) is
 * built on it.
 */
export function contestFact(ctx: WhenContext, id: string): { stars: 2 | 3; need: number; pool: number; rivals: number } | null {
  const unit = ctx.tipInput.board.find((u) => u.id === id);
  const stars = targetStars(ctx, id) >= 3 ? 3 : 2;
  const need = stars === 3 ? ctx.tipInput.copiesForThreeStar : ctx.copiesToUpgrade;
  const pool = unit ? ctx.pool[unit.cost - 1] : undefined;
  if (!need || !pool || pool <= need) return null;
  // One rival on a 3-star target already makes it much harder: race only with clearly more copies (docs/rules/spending.md rule 3b).
  if (stars === 3) return { stars, need, pool, rivals: 1 };
  let rivals = 1;
  while (pool - (rivals + 1) * need > BOARD_DECIDE.contestSpare * pool) rivals++;
  if (rivals > MAX_CONTEST_RIVALS) return null;
  return { stars, need, pool, rivals };
}

/** The level the board rolls at: a fast board's roll at its level, else the plan's first roll, the reroll tag or the style's level; null when none says. */
export function rollLevelOf(ctx: WhenContext): number | null {
  const t = ctx.tipInput;
  if (isFast(ctx)) return fastRoll(ctx)?.level ?? t.style?.level ?? null;
  return firstRoll(ctx)?.level ?? t.rollLevel ?? t.style?.level ?? null;
}

/**
 * The carry's finished items (emblems and components aside, each once) as the card shows them, most recommended
 * first, at most `n`: every item line in the box names items the same card shows (audit B-6). A card that shows the
 * carry holding no finished item falls back to its recommended list.
 */
export function topItems(ctx: WhenContext, n: number): string[] {
  const shown = [...new Set(ctx.carryItems)].filter((id) => builtItem(ctx, id));
  const rank = (id: string) => (ctx.recommended.includes(id) ? ctx.recommended.indexOf(id) : ctx.recommended.length);
  const list = shown.length > 0 ? shown.map((id, i) => ({ id, i })).sort((a, b) => rank(a.id) - rank(b.id) || a.i - b.i).map((x) => x.id) : ctx.recommended.filter((id) => builtItem(ctx, id));
  return list.slice(0, n);
}

/** The shown items (`topItems`) built from the part the carry depends on, best first, at most `n`. */
export function partItems(ctx: WhenContext, part: string, n = 99): string[] {
  return topItems(ctx, 99).filter((id) => builtItem(ctx, id)?.parts.includes(part)).slice(0, n);
}

/** The emblem the board depends on (`emblemFact` depends), or undefined. */
function neededEmblem(ctx: WhenContext): string | undefined {
  return [...new Set([...ctx.emblems.map((e) => e.item), ...ctx.recommended])].find((id) => emblemFact(ctx, id)?.depends);
}

/**
 * The commit line, or null. A carry the plan takes to 3 stars commits on a
 * few copies with no rival collecting them, never on an upgrade the plan's
 * own roll is there to find (owner's brief, 2026-11-14: a 2-star before the
 * roll is a high roll, not a baseline), with no more rivals collecting them
 * than the skip line tolerates (`contestFact`). The emblem the board depends
 * on. When the carry depends on an item part (`partDependency`), parts for
 * the items the card shows on the carry (`BOARD_DECIDE.commitItems`, all built from that
 * part; one beside the copies). Then the roll it
 * commits to: its level and round, as much as fits (the second item goes
 * first, then the level; the round stays as long as one item or the copies
 * can go with it). A carry that can use a variety
 * of items gets no item part (owner, 2026-11-13), and a board with none of
 * the three gets no commit line: the play style alone is no condition.
 */
export function commitSignal(ctx: WhenContext): WhenSignal | null {
  const t = ctx.tipInput;
  const rivals = contestFact(ctx, t.carryId)?.rivals;
  const unit = targetStars(ctx, t.carryId) >= 3 && rivals ? { unit: t.carryId, rivals } : {};
  const emblemId = neededEmblem(ctx);
  const emblem = emblemId ? { emblem: emblemId } : {};
  // Beside the copies, one item: "a few copies, parts for A and B and no rival" would not read. The items are the
  // card's own items built from that part (audit B-6).
  const dep = partDependency(ctx);
  const items = dep ? partItems(ctx, dep.part, "unit" in unit ? 1 : BOARD_DECIDE.commitItems) : [];
  if (!("unit" in unit) && !emblemId && items.length === 0) return null;
  const level = rollLevelOf(ctx);
  const roll = isFast(ctx) ? fastRoll(ctx) : firstRoll(ctx);
  const at = roll?.at && roll.level === level ? roll.at : undefined;
  // The roll's round outranks a second item, and one item outranks the roll's level: the second item goes first,
  // then the level, then the round, and a carry taken to 3 stars keeps its copies with no item before losing the round.
  const withRound = [level && at ? { level, at } : null, at ? { at } : null].filter((r) => r !== null);
  const without = [level ? { level } : null, {}].filter((r) => r !== null);
  const tries: WhenSignal[] = [];
  const add = (rolls: object[], from: number, to: number) => {
    for (const r of rolls) for (let n = from; n >= to; n--) tries.push({ kind: "commit", ...unit, ...emblem, items: items.slice(0, n), ...r, ...(roll?.slow ? { slow: true as const } : {}) });
  };
  const least = "unit" in unit || emblemId ? 0 : 1;
  add(withRound, items.length, Math.min(1, items.length));
  if (least === 0) add(withRound, 0, 0);
  add(without, items.length, least);
  return tries.find((c) => wordCount(signalText(ctx, c)) <= WHEN_LIMITS.decideWords) ?? null;
}

/**
 * The level the plan finds the carry at: the first roll that looks for it,
 * else the level reached by the stage of a step that buys every copy of it
 * (a key unit), else the board's roll level.
 */
export function carryLevelOf(ctx: WhenContext): number | null {
  const id = ctx.tipInput.carryId;
  const steps = planSteps(ctx);
  const roll = steps.find(({ step }) => step.do === "roll" && step.for.some((f) => f.unit === id));
  if (roll && roll.step.do === "roll") return roll.step.level;
  const key = steps.findIndex(({ step }) => step.do === "key" && step.unit === id);
  if (key >= 0) {
    const order = ["1-2", "3", "4", "5+"];
    const upTo = steps.filter(({ key: k }) => order.indexOf(k) <= order.indexOf(steps[key].key));
    const levels = upTo.flatMap(({ step }) => (step.do === "level" ? [step.to] : []));
    if (levels.length > 0) return Math.max(...levels);
  }
  return rollLevelOf(ctx);
}

/** A saved board as the pivot rule weighs it. */
export function pivotBoard(ctx: WhenContext, board: { id: string; name: string; variant: boolean; popularity: number }): PivotBoard {
  const t = ctx.tipInput;
  const carry = t.board.find((u) => u.id === t.carryId);
  const carryLevel = carryLevelOf(ctx);
  return {
    ...board,
    carry: t.carryId,
    units: [...new Set(t.board.map((u) => u.id))],
    items: topItems(ctx, BOARD_DECIDE.pivotTopItems),
    allItems: topItems(ctx, 99),
    uses: [...new Set([...topItems(ctx, 99), ...ctx.recommended.filter((id) => builtItem(ctx, id))])],
    carryCost: carry?.cost ?? 0,
    carryLevel,
    carryShare: carry && carryLevel ? shopShare(ctx, carryLevel, carry.cost) : null,
    strength: ctx.strength ?? "unrated",
    level: rollLevelOf(ctx),
    rerolls: targetStars(ctx, t.carryId) >= 3,
    needsEmblem: ctx.emblemRequired.length > 0 || neededEmblem(ctx) !== undefined,
  };
}

/**
 * The board to move to if `from`'s carry is contested, or null (the rule and
 * thresholds: config/boards.ts `BOARD_DECIDE`). Never a reroll board from a
 * reroll board (owner's brief, 2026-11-14: once the gold is in one reroll,
 * starting another is no recovery). Most shared items first, then a board
 * played the same way, most shared units, Strong before Playable, most
 * played. "now" when the target is a fast board at this board's level or
 * lower; "later" when it needs more levels. Strength and popularity are
 * internal only here (owner, 2026-11-15): they pick the target, and the
 * line names the board, never its numbers or label.
 */
export function pivotFact(from: PivotBoard, boards: PivotBoard[]): PivotFact | null {
  const targets: readonly Strength[] = BOARD_DECIDE.pivotTargets;
  const scored = boards.flatMap((b) => {
    if (b.id === from.id || b.variant || !targets.includes(b.strength) || b.carry === from.carry || b.needsEmblem) return [];
    // A 3-cost or dearer carry is the contested unit, so a board that fields it is no escape; a 1- or 2-cost carry on it is just a unit.
    if (b.units.includes(from.carry) && from.carryCost >= BOARD_DECIDE.pivotFieldsCarryFromCost) return [];
    if (b.rerolls && (from.rerolls || (b.level ?? 0) < (from.level ?? 0))) return [];
    // A board whose carry its own level rarely shows is a high roll, not a rescue.
    if ((b.carryShare ?? 0) < BOARD_WHEN.econMinShare) return [];
    const items = from.items.filter((id) => b.allItems.includes(id));
    const units = from.units.filter((id) => b.units.includes(id)).length;
    // The carry's items move with you, so the other carry must use them as a holder would (`holderFact`): a board
    // shared on units alone with a carry of another damage type strands the items.
    const fit = from.items.filter((id) => (b.uses ?? b.allItems).includes(id)).length;
    if (fit < Math.min(BOARD_DECIDE.holderSharedItems, from.items.length)) return [];
    const match: PivotFact["match"] | null = items.length >= BOARD_DECIDE.pivotSharedItems ? "items" : units >= BOARD_DECIDE.pivotSharedUnits ? "units" : null;
    return match ? [{ b, items, units, match }] : [];
  });
  const rank = (s: Strength) => targets.indexOf(s);
  // From a reroll board every pivot means leveling: the fewest levels to climb comes first.
  scored.sort(
    (x, y) =>
      (from.rerolls ? (x.b.carryLevel ?? 99) - (y.b.carryLevel ?? 99) : 0) ||
      y.items.length - x.items.length ||
      Number(y.b.rerolls === from.rerolls) - Number(x.b.rerolls === from.rerolls) ||
      y.units - x.units ||
      rank(x.b.strength) - rank(y.b.strength) ||
      x.b.popularity - y.b.popularity,
  );
  const best = scored[0];
  if (!best) return null;
  const when: PivotFact["when"] = !from.rerolls && !best.b.rerolls && (best.b.carryLevel ?? 99) <= (from.level ?? 0) ? "now" : "later";
  // A pivot for now happens when this board's own roll misses, so at the higher of the two levels (a 5-cost board misses at 9).
  const level = when === "now" && best.b.carryLevel !== null ? Math.max(best.b.carryLevel, from.level ?? 0) : best.b.carryLevel;
  return { board: best.b.id, name: best.b.name, items: best.items, of: from.items.length, units: best.units, match: best.match, rerolls: best.b.rerolls, level, when };
}

/**
 * The pivot line for the board's `pivot` fact, or null. "now": "With {n}
 * rivals on {carry}, pivot to {board} at level {n}, keeping {items}" (the
 * trigger is the skip line's own threshold). "later": "Long-term, if it's
 * contested and you're healthy with gold for level {n}: pivot to {board}, ...",
 * a condition, no promise (a pivot answers contest: docs/rules/spending.md 3b). "pivot to {board}" always stays (owner's lead, 2026-11-14); over
 * the budget the reason shrinks: the shared items by name, how many, none.
 */
export function pivotSignal(ctx: WhenContext): WhenSignal | null {
  const p = ctx.pivot;
  if (!p || !p.level) return null;
  const rivals = contestFact(ctx, ctx.tipInput.carryId)?.rivals;
  if (!rivals) return null;
  const base = { kind: "pivot" as const, unit: ctx.tipInput.carryId, board: p.board, name: p.name, items: p.items, of: p.of, sharedUnits: p.units, match: p.match, rivals, when: p.when, level: p.level };
  const all = p.match === "items" && p.items.length === p.of;
  const reasons: PivotReason[] = p.match === "units" || all ? ["count", "none"] : ["named", "count", "none"];
  return reasons.map((reason): WhenSignal => ({ ...base, reason })).find((c) => wordCount(signalText(ctx, c)) <= WHEN_LIMITS.decideWords) ?? null;
}

/**
 * Who can hold the carry's items if it is contested away, or null. A unit
 * whose own recommended items (unit-items.json) include at least
 * `BOARD_DECIDE.holderSharedItems` of the carry's top
 * `BOARD_DECIDE.pivotTopItems` items, no cheaper than the carry, and either
 * on the board already or one this board's roll level shows in at least
 * `BOARD_WHEN.econMinShare` of its shop slots (the long-term pivot's carry:
 * at that pivot's level, and then the line says to level), off the board
 * never cheaper than `BOARD_DECIDE.holderMinCost`. Never the 3-star carry of another saved board,
 * even on this one: handing it the items is starting a new reroll.
 * Ranked: on the board, more of the items shared, best user of more of them
 * (`itemUsers`), dearer, by name.
 */
export function holderFact(ctx: WhenContext): HolderFact | null {
  const t = ctx.tipInput;
  const carry = t.board.find((u) => u.id === t.carryId);
  const level = rollLevelOf(ctx);
  if (!carry || !level || !ctx.holderPool) return null;
  const top = topItems(ctx, BOARD_DECIDE.pivotTopItems);
  const reroll = new Set(ctx.rerollCarries ?? []);
  const later = ctx.pivot?.when === "later" && ctx.pivot.level ? { carry: ctx.pivotCarry, level: ctx.pivot.level } : null;
  const scored = ctx.holderPool.flatMap((u) => {
    if (u.id === carry.id || u.cost < carry.cost || reroll.has(u.id)) return [];
    const items = top.filter((id) => u.items.includes(id));
    if (items.length < BOARD_DECIDE.holderSharedItems) return [];
    const onBoard = t.board.some((b) => b.id === u.id);
    const now = (shopShare(ctx, level, u.cost) ?? 0) >= BOARD_WHEN.econMinShare;
    const atPivot = u.id === later?.carry && (shopShare(ctx, later.level, u.cost) ?? 0) >= BOARD_WHEN.econMinShare;
    if (!onBoard && ((!now && !atPivot) || u.cost < BOARD_DECIDE.holderMinCost)) return [];
    const best = items.filter((id) => (ctx.itemUsers?.(id) ?? []).includes(u.id)).length;
    return [{ u, items, onBoard, best, level: !onBoard && !now }];
  });
  scored.sort((x, y) => Number(y.onBoard) - Number(x.onBoard) || y.items.length - x.items.length || y.best - x.best || y.u.cost - x.u.cost || x.u.name.localeCompare(y.u.name));
  const pick = scored[0];
  return pick ? { unit: pick.u.id, items: pick.items, onBoard: pick.onBoard, ...(pick.level ? { level: true } : {}) } : null;
}

/**
 * The stop line, or null when the pivot line already says what to do now:
 * the skip line's rivals on the carry (and, for a 3-star carry, one rival
 * unless you hold clearly more copies than they do), then for a 3-star
 * carry stop rolling for it and give its items to `holderFact`'s unit; for a
 * 2-star carry roll as usual with that unit as the backup if the roll misses
 * (docs/rules/spending.md rule 3b). Either names the items it uses as far as
 * fits; with no holder, play your strongest board around the items (owner's
 * brief, 2026-11-14: sometimes that is the right advice).
 */
export function stopSignal(ctx: WhenContext): WhenSignal | null {
  if (ctx.pivot?.when === "now" && pivotSignal(ctx)) return null;
  const t = ctx.tipInput;
  const rivals = contestFact(ctx, t.carryId)?.rivals;
  if (!rivals) return null;
  const reroll = targetStars(ctx, t.carryId) >= 3;
  const holder = holderFact(ctx);
  const base = { kind: "stop" as const, unit: t.carryId, rivals, reroll };
  const tries: WhenSignal[] = holder
    ? (["named", "short", "count", "count-short", "none"] as const).map((r) => ({
        ...base,
        holder: holder.unit,
        items: holder.items.slice(0, 2),
        onBoard: holder.onBoard,
        ...(holder.level ? { level: true as const } : {}),
        reason: r === "short" ? ("named" as const) : r === "count-short" ? ("count" as const) : r,
        ...(r === "short" || r === "count-short" || r === "none" ? { short: true as const } : {}),
      }))
    : [];
  tries.push({ ...base, items: [], reason: "none" });
  return tries.find((c) => wordCount(signalText(ctx, c)) <= WHEN_LIMITS.decideWords) ?? null;
}

/** Share of a level's shop slots, per 100, at a cost (data/sets/<set> shop odds), or null. */
function shopShare(ctx: WhenContext, level: number, cost: number): number | null {
  const value = ctx.tipInput.shopOdds?.[level - 1]?.[cost - 1];
  return typeof value === "number" ? Math.round(value * 100) : null;
}

/**
 * The cost a fast board's gold line weighs: the carry's when it is a roll
 * target and its shops show it often enough (`BOARD_WHEN.econMinShare`),
 * else the dearest roll target's that does; null when none does.
 */
function econCost(ctx: WhenContext, roll: Roll): number | null {
  const board = ctx.tipInput.board;
  const carry = board.find((u) => u.id === ctx.tipInput.carryId);
  const targets = roll.units.length > 0 ? roll.units : carry ? [carry.id] : [];
  const others = targets.flatMap((id) => (id === carry?.id ? [] : (board.find((u) => u.id === id)?.cost ?? []))).sort((a, b) => b - a);
  const costs = [...(carry && targets.includes(carry.id) ? [carry.cost] : []), ...others];
  return costs.find((cost) => (shopShare(ctx, roll.level, cost) ?? 0) >= BOARD_WHEN.econMinShare) ?? null;
}

/**
 * The round a missing item part rules the board out by: the plan's first
 * roll when it falls in stage 3 or 4; for a roll in stage 5 or later, the
 * round the plan reaches level 8 (the stage 4 board already needs the items);
 * none for a roll in stage 2, when a part is still a matter of luck.
 */
function partDeadline(ctx: WhenContext): string | undefined {
  const first = firstRoll(ctx);
  if (!first?.at || first.stage <= 2) return undefined;
  if (first.stage <= 4) return first.at;
  const eight = levelRound(ctx, 8);
  return eight && stageOf(eight) <= 4 ? eight : undefined;
}

/**
 * The units whose contest the board bears worst: of the carry and every unit
 * the plan takes to 3 stars (coordinator, 2026-11-14), those with the fewest
 * rivals (`contestFact`) and, among those, the smallest pool (a 3-cost
 * 3-star leaves no spare copy where a 2-cost one leaves some), sharing one
 * pool, star target and threshold; the carry first, then in board order.
 */
export function contestUnits(ctx: WhenContext): { units: string[]; fact: { stars: 2 | 3; need: number; pool: number; rivals: number } } | null {
  const t = ctx.tipInput;
  const ids = [...new Set([t.carryId, ...t.board.filter((u) => targetStars(ctx, u.id) >= 3).map((u) => u.id)])];
  const facts = ids.flatMap((id) => {
    const f = contestFact(ctx, id);
    return f ? [{ id, f }] : [];
  });
  if (facts.length === 0) return null;
  const worst = facts.reduce((a, b) => (b.f.rivals < a.f.rivals || (b.f.rivals === a.f.rivals && b.f.pool < a.f.pool) ? b : a));
  const same = facts.filter((x) => x.f.rivals === worst.f.rivals && x.f.pool === worst.f.pool && x.f.stars === worst.f.stars && x.f.need === worst.f.need);
  return { units: same.map((x) => x.id), fact: worst.f };
}

/** A fast board's roll targets wanted at 2 stars, in the roll's order. */
function twoStarTargets(ctx: WhenContext, roll: Roll | null): string[] {
  if (!roll) return [];
  for (const { step } of planSteps(ctx)) if (step.do === "roll" && step.level === roll.level && (step.at ?? levelRound(ctx, step.level)) === roll.at) return [...new Set(step.for.filter((f) => f.stars === 2).map((f) => f.unit))];
  return [];
}

/**
 * A fast board's gold line: bank to the interest cap for the roll, with that
 * level's shop share for the cost it rolls for (`econCost`), or the 2-star
 * targets the roll must find when there are two or more. When the carry
 * itself is under `BOARD_WHEN.econMinShare` of that level's shops, the line
 * says so and names the next level that shows it more.
 */
function econSignal(ctx: WhenContext, roll: Roll): Extract<WhenSignal, { kind: "econ" }> | null {
  const carry = ctx.tipInput.board.find((u) => u.id === ctx.tipInput.carryId);
  const at = roll.at ? { at: roll.at } : {};
  if (carry && roll.units.includes(carry.id)) {
    const odds = shopShare(ctx, roll.level, carry.cost);
    if (odds !== null && odds < BOARD_WHEN.econMinShare) {
      for (let level = roll.level + 1; level <= (ctx.tipInput.shopOdds?.length ?? 0); level++) {
        const more = shopShare(ctx, level, carry.cost);
        if (more !== null && more >= BOARD_WHEN.econMinShare) return { kind: "econ", level: roll.level, ...at, cost: carry.cost, odds, rare: { level, odds: more } };
      }
    }
  }
  const cost = econCost(ctx, roll);
  const odds = cost ? shopShare(ctx, roll.level, cost) : null;
  if (!cost || odds === null) return null;
  const targets = twoStarTargets(ctx, roll);
  const next = planSteps(ctx).flatMap(({ step }) => (step.do === "level" && step.to > roll.level && step.at ? [{ level: step.to, at: step.at }] : []))[0];
  return { kind: "econ", level: roll.level, ...at, cost, odds, ...(targets.length >= 2 ? { targets } : {}), ...(next && roll.at ? { then: next } : {}) };
}

/** Early units a later upgrade takes the place of (the guide's late upgrades): they stay only as far as the shown board. */
const replacedLater = (ctx: WhenContext) => new Set(ctx.tipInput.upgrades.flatMap((up) => ("replaces" in up ? [up.replaces.id] : [])));

/** The early units that stay on the final board. */
const staying = (ctx: WhenContext, ids: string[]) => ids.filter((id) => ctx.tipInput.board.some((u) => u.id === id));

/** The sentence for one signal, with glossary words marked (`term`). */
function markedText(ctx: WhenContext, c: WhenSignal): string {
  const unitName = (id: string) => [...unitsOf(ctx), ...(ctx.holderPool ?? [])].find((u) => u.id === id)?.name ?? id;
  const itemName = (id: string) => ctx.item(id)?.name ?? id;
  const gold = ctx.tipInput.maxInterestGold;
  const by = "by" in c && c.by ? ` by ${c.by}` : "";
  // Plural part names ("Sparring Gloves", not "Tear of the Goddess") take no article.
  const plural = (name: string) => /[^s]s$/.test(name);
  const some = (name: string) => (plural(name) ? name : article(name));
  const count = (n: number) => NUMBER_WORDS[n] ?? String(n);
  switch (c.kind) {
    case "emblem": {
      const fact = emblemFact(ctx, c.item);
      if (!fact) return `You hold ${article(itemName(c.item))}.`;
      const on = fact.holder !== ctx.tipInput.carryId ? `on ${unitName(fact.holder)} ` : fact.held ? "" : "on the carry ";
      return `You hold ${article(itemName(c.item))}: ${on}it takes ${ctx.trait(fact.trait)?.name ?? fact.trait} to ${fact.step}.`;
    }
    case "part": {
      // The items named are the card's own (audit B-6): the shown items built from the part.
      const name = itemName(c.item);
      const items = partItems(ctx, c.item);
      const one = plural(name) ? "them" : "one";
      const lead = `Your early components include ${some(name)}`;
      const named = items.length === 1 ? `${itemName(items[0])} uses ${one}` : `${listWords(items.map(itemName))} use ${one}`;
      const line = `${lead}: ${items.length <= 2 ? named : `all ${count(items.length)} of the carry's items use ${one}`}.`;
      return wordCount(splitTerms(line, new Set()).text) <= WHEN_LIMITS.words ? line : `${lead}: ${count(items.length)} of the carry's items ${items.length === 1 ? "uses" : "use"} ${one}.`;
    }
    case "econ": {
      if (c.rare) return `You can level past ${c.at ?? `level ${c.level}`}: ${c.cost}-costs are ${c.odds}% of level ${c.level} shops, ${c.rare.odds}% at level ${c.rare.level}.`;
      if (!gold) return `You have strong economy: the big roll is at level ${c.level}${c.at ? `, ${c.at}` : ""}.`;
      // Why 50: interest stops growing there (data/rules.json maxInterestGold).
      const why = c.targets ? `the roll needs 2-star ${listWords(c.targets.map(unitName))}` : c.then ? `then reach level ${c.then.level} at ${c.then.at}` : `level ${c.level} shops are ${c.odds}% ${c.cost}-costs`;
      if (c.level >= 9 || !c.at) return `You can reach level ${c.level}${c.at ? ` by ${c.at}` : ""} with ${gold} gold, the interest cap, in hand.`;
      return c.then && !c.targets ? `You can hold ${gold} gold, the interest cap, until ${c.at}, ${why}.` : `You can hold ${gold} gold, the interest cap, until ${c.at}: ${why}.`;
    }
    case "save": {
      const roll = c.at ? `the ${c.at} roll` : `the level ${c.level} roll`;
      return gold ? `You can bank ${gold} gold through stage ${c.through} while buying copies for ${roll}.` : `You can save gold through stage ${c.through} while buying copies for ${roll}.`;
    }
    case "streak": {
      const wait = `level ${c.level}${c.at ? ` at ${c.at}` : ""}`;
      if (c.plan) return `You open on a ${term(WHEN_TERMS.streak, "win streak")}: its gold helps pay for ${wait}.`;
      return `You have a strong start and high health: you can wait for ${wait}.`;
    }
    case "stabilise":
      return `You need to ${term(WHEN_TERMS.stabilise, "stabilize")} early: this board rolls ${c.at ? `at ${c.at}` : `in stage ${c.stage}`}, at level ${c.level}.`;
    case "viable": {
      // The condition comes from the board's numbers (`gain`, checked by `checkWhen`), but the line says no number:
      // board statistics are internal only (owner, 2026-11-15).
      if (c.lift === "build") {
        // A repeated item is counted: "two Archangel's Staffs and a Hextech Gunblade" (audit B-19).
        const ids = [...new Set(c.items)];
        const twice = ids.some((id) => c.items.filter((x) => x === id).length > 1);
        const words = ids.map((id) => {
          const n = c.items.filter((x) => x === id).length;
          const name = itemName(id);
          return n > 1 ? `${count(n)} ${plural(name) ? name : `${name}s`}` : twice ? some(name) : name;
        });
        return `You can ${c.also ? "also " : ""}build ${listWords(words)}: this board works best with them.`;
      }
      const one = article(itemName(c.items[0]));
      // An item not on the carry's own list is a team item, never a dependency of the carry; the line names the
      // board's unit that uses it best (audit B-19: "on the team" left the holder unsaid).
      if (c.team) {
        const on = c.holder ? `on ${unitName(c.holder)}` : "on the team";
        return c.also ? `${cap(one)} ${on} helps too.` : `${cap(one)} ${on}: this board works best with one.`;
      }
      if (c.also) return `${c.lift === "emblem" ? `You also hold ${one}` : `You can also build ${one}`}: it helps this board too.`;
      return `${c.lift === "emblem" ? "You hold" : "You can build"} ${one}: this board works best with one.`;
    }
    case "path": {
      const list = listWords(c.units.map(unitName), "or");
      const stay = staying(ctx, c.units);
      // Every early unit stays: each early copy counts. None stays: an opener that gives way. Some: which ones stay.
      if (stay.length === c.units.length) return `You find early ${list}: ${c.units.length === 2 ? "both" : `all ${count(c.units.length)}`} stay ${stay.some((id) => replacedLater(ctx).has(id)) ? `into level ${spacesOf(ctx.tipInput.board)}` : "to the end"}.`;
      if (stay.length === 0) return `You open with ${list}: they lead in, then give way.`;
      const leave = c.units.filter((id) => !stay.includes(id));
      // The carry is already named in the list: the second mention says "the carry".
      const stayName = (id: string) => (id === ctx.tipInput.carryId ? "the carry" : unitName(id));
      const who =
        leave.length === 1 && stay.length >= 2 ? `all but ${unitName(leave[0])} stay` :
        stay.length === 1 ? `${stay[0] === ctx.tipInput.carryId ? "only the carry" : unitName(stay[0])} stays` :
        `${listWords(stay.map(stayName))} stay`;
      const lead = `You open with ${list}: ${who}`;
      // An early unit a later upgrade replaces stays only as far as the shown board's level.
      const tail = stay.some((id) => replacedLater(ctx).has(id)) ? ` into level ${spacesOf(ctx.tipInput.board)}` : " to the end";
      return wordCount(`${lead}${tail}.`) <= WHEN_LIMITS.words ? `${lead}${tail}.` : `${lead}.`;
    }
    case "no-emblem": {
      const fact = emblemFact(ctx, c.item);
      const trait = fact ? (ctx.trait(fact.trait)?.name ?? fact.trait) : "";
      return fact ? `No ${itemName(c.item)}${by}: without it ${trait} stops short of ${fact.step}.` : `No ${itemName(c.item)}${by}: this board depends on it.`;
    }
    case "no-part": {
      // One missing component is no reason to drop the board (audit B-7): it depends on how strong the board is now.
      // Build what the card's other item needs first; the part finishes its item later. The first form that fits is said.
      const part = itemName(c.item);
      const later = itemName(partItems(ctx, c.item, 1)[0] ?? c.item);
      const other = topItems(ctx, 99).find((id) => !ctx.item(id)?.parts.includes(c.item));
      const lead = `No ${part}${by}: if your board is strong,`;
      const forms = [
        ...(other ? [`${lead} play it with ${itemName(other)} first; a later ${part} finishes ${later}.`] : []),
        `${lead} still play it; a later ${part} finishes ${later}.`,
        `${lead} still play it and finish ${later} later.`,
      ];
      return forms.find((f) => wordCount(splitTerms(f, new Set()).text) <= WHEN_LIMITS.decideWords) ?? forms[forms.length - 1];
    }
    case "losing": {
      // Low health, not losing: a reroll board may lose on purpose for the streak gold. Low health stops the saving
      // (docs/rules/spending.md rule 7), as the low-health lines of boards that save for a stage 4 roll say.
      const stop = `stop saving and ${term(WHEN_TERMS.stabilise, "stabilize")}`;
      return c.roll ? `Low on health at ${c.by}: the ${c.roll} roll comes too late; ${stop}.` : `Low on health at ${c.by}: ${stop}.`;
    }
    case "contested": {
      // The fewest rivals that leave no spare copy: fewer than that is workable, so the line names this many.
      const who = c.rivals === 1 ? `Another player ${term(WHEN_TERMS.contested, "contests")}` : `${cap(count(c.rivals))} or more rivals ${term(WHEN_TERMS.contested, "contest")}`;
      const players = c.rivals + 1;
      const total = players * c.need;
      const why = total === c.pool ? `would use all ${c.pool} copies` : total < c.pool ? `need ${total} of ${c.pool} copies` : `need ${total} copies, and only ${c.pool} exist`;
      // A 2-star carry is skipped at choosing, while the stop line rolls on with a backup once committed (rule 3b): said when it fits.
      const line = (when: string) => `${who} ${listWords(c.units.map(unitName), "or")}${when}: ${count(players)} ${c.stars}-stars ${why}.`;
      return c.stars === 2 && wordCount(line(" before you commit")) <= WHEN_LIMITS.words ? line(" before you commit") : line("");
    }
    case "low-health": {
      const stage = stageOf(c.by) - 1;
      if (isFast(ctx) && c.level >= 9) return `Your health is low in stage ${stage}: you can't hold out for level ${c.level} at ${c.by}.`;
      if (isFast(ctx) && c.twoStars) return `Your health is low in stage ${stage}: the ${c.by} roll still has to find ${count(c.twoStars)} 2-stars.`;
      if (isFast(ctx)) return `Your health is low in stage ${stage}: holding gold until the ${c.by} roll costs too much.`;
      return `Your health is low in stage ${stage}: saving for the ${c.by} roll costs too many fights.`;
    }
    case "commit": {
      const held = [...(c.emblem ? [article(itemName(c.emblem))] : []), ...(c.items.length > 0 ? [`components for ${listWords(c.items.map(itemName))}`] : [])];
      // Copies are asked only of a 3-star carry, which bears no rival (`contestFact`, rule 3b).
      const lead = c.unit ? cap(listWords(["a few copies", ...held, "no rival collecting"])) : `You hold ${listWords(held)}`;
      // A slow roll is said as one, so the line never reads as a roll-down (docs/rules/spending.md rule 3).
      const roll = c.slow
        ? c.level && c.at ? `slow rolling at level ${c.level} from ${c.at}` : c.at ? `slow rolling from ${c.at}` : c.level ? `slow rolling at level ${c.level}` : "this board"
        : c.level && c.at ? `the level ${c.level} roll at ${c.at}` : c.at ? `the ${c.at} roll` : c.level ? `the level ${c.level} roll` : "this board";
      return `${lead}: commit to ${roll}.`;
    }
    case "stop": {
      // The skip line's threshold: as many rivals as leave no spare copy; a 3-star carry close to done is still worth it.
      const rivals = c.rivals === 1 ? "a rival" : `${count(c.rivals)} rivals`;
      // A 3-star carry: two rivals means stop whatever the copies, one rival unless you hold clearly more copies (rule 3b).
      const trigger = c.reroll ? `With two rivals on ${unitName(c.unit)}, or one close in copies` : `With ${rivals} on ${unitName(c.unit)}`;
      // A carry no roll looks for (bought copy by copy while leveling) misses by staying 1-star.
      const rolled = carryRolled(ctx);
      if (!c.holder) return c.reroll ? `${trigger}, level up and play your strongest board.` : `${trigger}, ${rolled ? "roll as usual; if it misses" : "keep buying copies; if it stays 1-star"}, play your strongest board with the items.`;
      // A 2-star search is rolled as usual, with the holder as the backup if it misses (docs/rules/spending.md rule 3b).
      if (!c.reroll) {
        const uses = c.reason === "named" ? listWords(c.items.map(itemName)) : `${count(c.items.length)} of the carry's items`;
        const backup = `${trigger}, ${c.level ? `level up for ${unitName(c.holder)}` : `${unitName(c.holder)} is your backup`} ${rolled ? "if the roll misses" : "if it stays 1-star"}`;
        return c.reason === "none" ? `${backup}.` : `${backup}: it uses ${uses}.`;
      }
      const floor = (shopShare(ctx, rollLevelOf(ctx) ?? 0, [...(ctx.holderPool ?? [])].find((u) => u.id === c.holder)?.cost ?? 0) ?? 0) <= BOARD_WHEN.econMinShare;
      // "level up" is the short form of "stop and level", so the items can still be named.
      const stop = c.level || !c.onBoard || floor ? (c.short ? "level up" : "stop and level") : "stop";
      if (c.reason === "none") return `${trigger}, ${stop}: ${unitName(c.holder)} takes its items.`;
      const uses = c.reason === "named" ? listWords(c.items.map(itemName)) : `${count(c.items.length)} of its items`;
      return `${trigger}, ${stop}: ${unitName(c.holder)} uses ${uses}.`;
    }
    case "pivot": {
      const to = `${term(WHEN_TERMS.pivot, "pivot")} to ${c.name}`;
      const lead =
        c.when === "now"
          ? `With ${c.rivals === 1 ? "a rival" : `${count(c.rivals)} rivals`} on ${unitName(c.unit)}, ${to} at level ${c.level} ${carryRolled(ctx) ? "if the roll misses" : "if it stays 1-star"}`
          : `Long-term, if it's contested and you're healthy with gold for level ${c.level}: ${to}`;
      if (c.reason === "none") return `${lead}.`;
      if (c.match === "units") return `${lead}, keeping ${c.sharedUnits} of these units.`;
      // A pivot for now carries its condition ("if the roll misses"), so all its items are said in fewer words.
      if (c.reason === "count" && c.items.length === c.of) return c.when === "now" ? `${lead}, keeping your items.` : `${lead}, which uses the same items.`;
      if (c.reason === "count") return `${lead}, keeping ${count(c.items.length)} items.`;
      return `${lead}, keeping ${listWords(c.items.map(itemName))}.`;
    }
  }
}

/** The plain sentence for one signal. */
export const signalText = (ctx: WhenContext, c: WhenSignal): string => splitTerms(markedText(ctx, c), new Set()).text;

/** The box's lines; glossary words are marked the first time they appear in the box. */
export function whenLines(ctx: WhenContext, when: BoardWhen): WhenBox {
  const seen = new Set<string>();
  const line = (signal: WhenSignal): WhenLine => ({ ...splitTerms(markedText(ctx, signal), seen), signal });
  return { play: when.play.map(line), skip: when.skip.map(line), decide: (when.decide ?? []).map(line) };
}

/** As many of `ids` as keep the line within the word budget (at least `min`), or null. */
function fit(ctx: WhenContext, ids: string[], make: (ids: string[]) => WhenSignal, min = 1): WhenSignal | null {
  for (let n = ids.length; n >= min; n--) {
    const c = make(ids.slice(0, n));
    if (wordCount(signalText(ctx, c)) <= WHEN_LIMITS.words) return c;
  }
  return null;
}

/** A signal when it fits the word budget, else null. */
const fits = (ctx: WhenContext, c: WhenSignal): WhenSignal | null => (wordCount(signalText(ctx, c)) <= WHEN_LIMITS.words ? c : null);

/** Whether one more unit of an emblem's trait reaches a step the shown board does not. */
function emblemAddsStep(ctx: WhenContext, id: string): boolean {
  const trait = ctx.item(id)?.emblemTraitId;
  const tr = trait ? ctx.trait(trait) : null;
  if (!trait || !tr) return false;
  const count = traitCounts(ctx.tipInput.board).get(trait) ?? 0;
  return reachedAt(tr.breakpoints, count + 1) > reachedAt(tr.breakpoints, count);
}

/** Whether an item is on the carry's own list: its recommended items or the items it holds in the picture. */
const carryUses = (ctx: WhenContext, id: string) => ctx.recommended.includes(id) || ctx.carryItems.includes(id);

/**
 * Who a team item goes to: the unit holding it in the picture, else the board's unit that uses it best
 * (`itemUsers`, best first), the carry aside; undefined when neither names one (the line then says "on the team").
 */
function teamHolder(ctx: WhenContext, item: string): string | undefined {
  const carry = ctx.tipInput.carryId;
  const held = ctx.heldItems?.find((h) => h.item === item && h.holder !== carry)?.holder;
  if (held) return held;
  const onBoard = new Set(ctx.tipInput.board.map((u) => u.id));
  return (ctx.itemUsers?.(item) ?? []).find((id) => onBoard.has(id) && id !== carry);
}

/** A Niche board's viability conditions, best first: an item already in an earlier full build says nothing new and is left out. */
function viabilitySignals(ctx: WhenContext): WhenSignal[] {
  const out: WhenSignal[] = [];
  const built = new Set<string>();
  for (const l of ctx.lifts ?? []) {
    if (out.length >= NICHE_VIABILITY_LINES) break;
    if (l.kind === "item" && l.items.every((id) => built.has(id))) continue;
    // An emblem whose trait reaches no new step with one more unit is a correlation, not a condition.
    if (l.kind === "emblem" && !emblemAddsStep(ctx, l.items[0])) continue;
    const isTeam = l.kind === "item" && !carryUses(ctx, l.items[0]);
    // A team item names who holds it (`teamHolder`), when the picture or the item's best users say.
    const holder = isTeam ? teamHolder(ctx, l.items[0]) : undefined;
    const team = isTeam ? { team: true as const, ...(holder ? { holder } : {}) } : {};
    const c: WhenSignal = { kind: "viable", lift: l.kind, items: l.items, ...(l.unit ? { unit: l.unit } : {}), gain: Math.round((l.base - l.avgPlace) * 100) / 100, ...(out.length > 0 ? { also: true as const } : {}), ...team };
    if (!fits(ctx, c)) continue;
    out.push(c);
    if (l.kind === "build") for (const id of l.items) built.add(id);
  }
  return out;
}

/**
 * The box for a board, from its facts, most important first.
 * Play: the emblem the board depends on, the item part its carry depends on,
 * an emblem that takes a trait a step; then on a fast board banking gold for
 * the roll at its level (with that level's shop share for the carry's cost)
 * and, at level 9 or with a streak in the plan, a strong start that can wait;
 * on a board that rolls by stage 3 (or a reroll board with no plan), a losing
 * start that pays for the early roll; on one that rolls in stage 4, banking
 * gold while buying copies; last, the early units that lead in and which of
 * them stay.
 * Skip: the missing emblem (by the roll in stage 4 or later), the plan's fallback, how many rivals the carry's star target
 * bears, and on a board that rolls in stage 4 or later with no fallback
 * before it, low health in the stage before the roll.
 * Decide: when to commit (`commitSignal`), what to do without the part the
 * carry depends on (by `partDeadline`), the stop line and, when `ctx.pivot` names one,
 * the board to pivot to if the carry is contested (`pivotSignal`).
 * A board with no play numbers (unrated) drops lines from the play style
 * alone (econ, streak, save, stabilise, and low health before a roll from the
 * usual timings) while the list keeps a line of its own.
 */
export function whenSignals(ctx: WhenContext): BoardWhen {
  const t = ctx.tipInput;
  const play: (WhenSignal | null)[] = [];
  const skip: (WhenSignal | null)[] = [];
  const fast = isFast(ctx);
  const first = firstRoll(ctx);
  const roll = fast ? fastRoll(ctx) : first;
  const late = first !== null && first.stage >= 4;
  const by = late && first?.at ? { by: first.at } : {};

  // A Niche board leads with when it is a good choice: its viability conditions, as many as fit (at most two).
  if (ctx.strength === "niche") play.push(...viabilitySignals(ctx));

  const emblems = [...new Set([...ctx.emblems.map((e) => e.item), ...ctx.recommended])].flatMap((id) => {
    const fact = emblemFact(ctx, id);
    return fact ? [{ id, ...fact }] : [];
  });
  for (const e of emblems.filter((x) => x.depends)) {
    play.push(fits(ctx, { kind: "emblem", item: e.id }));
    skip.push(fits(ctx, { kind: "no-emblem", item: e.id, ...by }));
  }
  const dep = partDependency(ctx);
  // A missing part is a decision, not a reason to skip (audit B-7): its line goes under Commit or pivot.
  let noPart: WhenSignal | null = null;
  if (dep) {
    play.push(fits(ctx, { kind: "part", item: dep.part }));
    const by = partDeadline(ctx);
    const decides = (c: WhenSignal) => (wordCount(signalText(ctx, c)) <= WHEN_LIMITS.decideWords ? c : null);
    noPart = decides({ kind: "no-part", item: dep.part, ...(by ? { by } : {}) }) ?? decides({ kind: "no-part", item: dep.part });
  }
  for (const e of emblems.filter((x) => !x.depends)) play.push(fits(ctx, { kind: "emblem", item: e.id }));

  const early = [...new Set(t.early.map((u) => u.id))];
  const path = early.length >= 2 ? fit(ctx, early, (units) => ({ kind: "path", units }), 2) : null;
  if (fast && roll) {
    const econ = econSignal(ctx, roll);
    play.push(econ ? (fits(ctx, econ) ?? (econ.targets ? fits(ctx, { ...econ, targets: undefined }) : null)) : null);
    // The early units come before the strong-start line: that line's other half is the low-health skip line.
    play.push(path);
    const streakInPlan = planSteps(ctx).some(({ step }) => step.do === "streak");
    if (roll.level >= 9 || streakInPlan) play.push(fits(ctx, { kind: "streak", level: roll.level, ...(roll.at ? { at: roll.at } : {}), plan: streakInPlan }));
  } else if (roll && roll.stage <= 3) {
    play.push(fits(ctx, { kind: "stabilise", level: roll.level, ...(roll.at ? { at: roll.at } : { stage: roll.stage }) }));
  } else if (roll) {
    play.push(fits(ctx, { kind: "save", level: roll.level, through: roll.stage - 1, ...(roll.at ? { at: roll.at } : {}) }));
  }
  if (!(fast && roll)) play.push(path);

  const fallbacks = planSteps(ctx).flatMap(({ step }) => (step.do === "fallback" && step.if === "shaky" && step.by ? [step] : []));
  for (const step of fallbacks) {
    const roll = first?.at && roundOrder(step.by!, first.at) < 0 ? { roll: first.at } : {};
    skip.push(fits(ctx, { kind: "losing", by: step.by!, then: step.then, ...roll }) ?? fits(ctx, { kind: "losing", by: step.by!, then: step.then }));
  }
  const contest = contestUnits(ctx);
  if (contest) skip.push(fit(ctx, contest.units, (units) => ({ kind: "contested", ...contest.fact, units })));
  // Low health before the roll is the same idea as a fallback that already says what to do when losing before it.
  const fallbackFirst = fallbacks.some((s) => first?.at && roundOrder(s.by!, first.at) < 0);
  const twoStars = fast ? twoStarTargets(ctx, first) : [];
  // On a fast board that rolls in stage 4, the gold line already says it waits for that roll; the health line
  // stays only where it adds something: the 2-stars the roll must find.
  const saidWait = fast && first?.stage === 4 && twoStars.length < 2 && play.some((c) => c?.kind === "econ");
  if (late && first?.at && !fallbackFirst && !saidWait) skip.push(fits(ctx, { kind: "low-health", by: first.at, level: first.level, ...(twoStars.length >= 2 ? { twoStars: twoStars.length } : {}) }));

  // A board with no play numbers says only what its own units and items show: lines from the play style alone,
  // and low health before a roll from the usual timings, go while the list keeps another line.
  const generic = (c: WhenSignal) => STYLE_KINDS.includes(c.kind) || (c.kind === "low-health" && t.notes?.derived === true);
  const keep = (list: (WhenSignal | null)[], max: number) => {
    const all = list.filter((c): c is WhenSignal => c !== null);
    const own = ctx.strength === "unrated" ? all.filter((c) => !generic(c)) : all;
    return (own.length >= 1 ? own : all).slice(0, max);
  };
  // The missing-part line follows the commit line it is the other half of.
  const decide = [commitSignal(ctx), noPart, stopSignal(ctx), pivotSignal(ctx)].filter((c): c is WhenSignal => c !== null);
  return { play: keep(play, WHEN_LIMITS.play[1]), skip: keep(skip, WHEN_LIMITS.skip[1]), decide };
}

/** How often a unit's name appears in a line (whole words). */
function mentions(text: string, name: string): number {
  return text.split(new RegExp(`(?<!\\w)${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`)).length - 1;
}

/**
 * Checks the box against the board's facts. Returns every problem (empty when
 * all is well): the budget (play and skip counts, words per line, one
 * sentence a line, no line twice); play kinds only in the play list and skip
 * kinds only in the skip list; units on the early or final board, written in
 * the line; the carry named at most once a list (the heading already names
 * the board); no line that asks for an upgrade before the plan's own roll for
 * it, or names a missing upgrade as the reason to quit; an emblem line only
 * where `emblemFact` backs it (a skip line only where the board depends on
 * it); a part line only for `partDependency`'s part; gold and streak lines
 * only on a fast board, at its level, with that level's real shop share;
 * saving and the losing start only where the plan's first roll falls (stage
 * 4, or by stage 3), at its level; early units only from the guide's early
 * board; the plan's own fallback; contest numbers as `contestFact` works them
 * out for the carry; low health only before a roll in stage 4 or later; every
 * round one the plan names; item and emblem lines first. Commit: copies only
 * for a carry the plan takes to 3 stars, the carry's most recommended items in
 * order, the board's roll level and round. Pivot: the board `pivotFact` picks,
 * over the thresholds, with its items written. An unrated board keeps no
 * play-style line beside lines of its own.
 */
export function checkWhen(ctx: WhenContext, box: WhenBox): string[] {
  const problems: string[] = [];
  const t = ctx.tipInput;
  if (box.play.length > WHEN_LIMITS.play[1] || box.play.length < WHEN_LIMITS.play[0]) problems.push(`${box.play.length} play lines, not ${WHEN_LIMITS.play[0]} to ${WHEN_LIMITS.play[1]}`);
  if (box.skip.length > WHEN_LIMITS.skip[1] || box.skip.length < WHEN_LIMITS.skip[0]) problems.push(`${box.skip.length} skip lines, not ${WHEN_LIMITS.skip[0]} to ${WHEN_LIMITS.skip[1]}`);
  const units = unitsOf(ctx);
  const names = [...new Set(units.map((u) => u.name))].sort((a, b) => b.length - a.length);
  const rounds = planRounds(ctx);
  const fast = isFast(ctx);
  const first = firstRoll(ctx);
  const dep = partDependency(ctx);
  const texts = [...box.play, ...box.skip, ...box.decide].map((l) => l.text);
  const carryName = units.find((u) => u.id === t.carryId)?.name;

  // A Niche board leads with a viability condition backed by its numbers, when it has one; one with none is reported.
  const viableLines = box.play.filter((l) => l.signal.kind === "viable");
  if (ctx.strength === "niche") {
    if ((ctx.lifts ?? []).length === 0) problems.push("a Niche board with no viability condition in its numbers");
    else if (box.play[0]?.signal.kind !== "viable") problems.push("play: a Niche board leads with when it is worth playing");
  } else if (viableLines.length > 0) problems.push("play: viability lines are only for Niche boards");
  if (viableLines.length > NICHE_VIABILITY_LINES) problems.push(`play: ${viableLines.length} viability lines, over ${NICHE_VIABILITY_LINES}`);

  // Commit and pivot lines: at most two, at most one of each.
  if (box.decide.length > WHEN_LIMITS.decide[1]) problems.push(`${box.decide.length} commit and pivot lines, over ${WHEN_LIMITS.decide[1]}`);
  for (const kind of DECIDE_KINDS) if (box.decide.filter((l) => l.signal.kind === kind).length > 1) problems.push(`decide: more than one ${kind} line`);
  // A board with no play numbers keeps lines from the play style alone only when it has nothing of its own to say.
  if (ctx.strength === "unrated") {
    for (const [name, lines] of [["play", box.play], ["skip", box.skip]] as const) {
      const generic = lines.filter((l) => STYLE_KINDS.includes(l.signal.kind) || (l.signal.kind === "low-health" && t.notes?.derived === true));
      if (generic.length > 0 && generic.length < lines.length) problems.push(`${name}: an unrated board says what its own units and items show, not ${generic.map((l) => l.signal.kind).join(", ")}`);
    }
  }

  /** The round the plan first rolls a unit to at least `stars`, or null. */
  const upgradeRound = (id: string, stars: number) => {
    for (const { key, step } of planSteps(ctx)) if (step.do === "roll" && step.for.some((f) => f.unit === id && f.stars >= stars)) return toRoll(ctx, key, step).at ?? null;
    return null;
  };

  const lists: ["play" | "skip" | "decide", WhenLine[]][] = [["play", box.play], ["skip", box.skip], ["decide", box.decide]];
  for (const [list, lines] of lists) {
    // Viability lines lead a Niche board's list; the item and emblem lines come first after them.
    const rest = lines.filter((l) => l.signal.kind !== "viable");
    const firstNonViable = lines.findIndex((l) => l.signal.kind !== "viable");
    if (firstNonViable >= 0 && lines.slice(firstNonViable).some((l) => l.signal.kind === "viable")) problems.push(`${list}: viability lines come first`);
    // (Under Commit or pivot, the missing-part line follows the commit line it answers.)
    const firstOther = rest.findIndex((l) => !DEPENDENCY_KINDS.includes(l.signal.kind));
    if (list !== "decide" && firstOther >= 0 && rest.slice(firstOther).some((l) => DEPENDENCY_KINDS.includes(l.signal.kind))) problems.push(`${list}: item and emblem lines come first`);
    // The heading names the board: the carry's name once a list is enough (owner's brief, 2026-11-14).
    if (carryName) {
      const n = lines.reduce((sum, l) => sum + mentions(l.text, carryName), 0);
      if (n > 1) problems.push(`${list}: names ${carryName} ${n} times, over once`);
    }
    const limit = list === "decide" ? WHEN_LIMITS.decideWords : WHEN_LIMITS.words;
    for (const { text, signal: c } of lines) {
      const at = `${list}: "${text}"`;
      const words = wordCount(text);
      if (words > limit) problems.push(`${at} has ${words} words, over ${limit}`);
      const bare = names.reduce((s, n) => s.split(n).join("X"), text).replace(/B\.F\./g, "BF");
      if (/[.?!]\s+\S/.test(bare)) problems.push(`${at} is more than one sentence`);
      if (texts.filter((x) => x === text).length > 1) problems.push(`${at} is in the box twice`);
      if (/\brank|\bmmr\b|\belo\b|\bclimb|hand-written|tier list|metatft|tactics\.tools|tft academy/i.test(text)) problems.push(`${at} has banned wording`);
      // Upgrades: a missing upgrade is no reason to quit, and no upgrade is expected before the plan's own roll for it.
      if (/\b(no|without)\s+(a\s+)?[23]-star\b/i.test(text)) problems.push(`${at} names a missing upgrade as the reason`);
      for (const u of units) {
        for (const m of text.matchAll(new RegExp(`\\b([23])-star ${u.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g"))) {
          const round = text.match(/\b[1-9]-[1-7]\b/)?.[0];
          const when = upgradeRound(u.id, Number(m[1]));
          if (round && (!when || roundOrder(round, when) < 0)) problems.push(`${at} expects a ${m[1]}-star ${u.name} by ${round}, before the plan's roll for it${when ? ` at ${when}` : ""}`);
        }
      }
      const kinds = list === "play" ? PLAY_KINDS : list === "skip" ? SKIP_KINDS : DECIDE_KINDS;
      if (!kinds.includes(c.kind)) problems.push(`${at} is a ${c.kind} signal in the ${list} list`);
      // Units: written, except where the line refers to the carry without its name (a build, the copies to commit on).
      const implied = c.kind === "viable" || c.kind === "commit" || (c.kind === "pivot" && c.when === "later");
      const ids = "units" in c ? c.units : "unit" in c && c.unit && !implied ? [c.unit] : [];
      for (const id of ids) {
        const u = units.find((x) => x.id === id);
        if (!u) problems.push(`${at} names ${id}, which is on neither the early nor the final board`);
        else if (!text.includes(u.name)) problems.push(`${at} does not write ${u.name}`);
      }
      // Rounds: only those the plan names.
      const round = "by" in c ? c.by : undefined;
      if (round !== undefined && !rounds.has(round)) problems.push(`${at}: round ${round} is not a level, roll or fallback round of the plan`);
      if (round !== undefined && !text.includes(round)) problems.push(`${at}: round ${round} is not written`);
      switch (c.kind) {
        case "emblem":
        case "no-emblem": {
          const fact = emblemFact(ctx, c.item);
          if (!fact) problems.push(`${at}: ${ctx.item(c.item)?.name ?? c.item} neither holds up a trait step on the board nor lifts the carry's trait a step`);
          else if (c.kind === "no-emblem" && !fact.depends) problems.push(`${at}: the board does not depend on ${ctx.item(c.item)?.name ?? c.item}`);
          else if (!text.includes(`to ${fact.step}`) && !text.includes(`of ${fact.step}`)) problems.push(`${at}: the step the emblem holds up is ${fact.step}`);
          if (c.kind === "no-emblem" && c.by && (!first || first.stage < 4 || first.at !== c.by)) problems.push(`${at}: an emblem's round is the board's roll in stage 4 or later`);
          break;
        }
        case "part":
        case "no-part":
          if (!dep) problems.push(`${at}: the carry's two main items share no part, so no item line`);
          else if (c.item !== dep.part) problems.push(`${at}: ${ctx.item(c.item)?.name ?? c.item} is not the part the carry's main items share`);
          if (c.kind === "no-part" && c.by && partDeadline(ctx) !== c.by) problems.push(`${at}: a missing part's round is ${partDeadline(ctx) ?? "none"}`);
          // Item names are the card's own (audit B-6), and a missing part never rules the board out (audit B-7).
          if (dep) {
            const shown = partItems(ctx, dep.part).map((id) => ctx.item(id)?.name ?? id);
            if (c.kind === "no-part" && !shown.some((n) => text.includes(`finishes ${n}`) || text.includes(`finish ${n}`))) problems.push(`${at}: the item a later part finishes is one the card shows (${shown.join(", ")})`);
            if (c.kind === "no-part" && !/if your board is strong, (still )?play it/.test(text)) problems.push(`${at}: a missing part depends on the board's strength, never a reason to skip it alone`);
            const names = [...new Set([...ctx.carryItems, ...ctx.recommended])].map((id) => ctx.item(id)?.name ?? id);
            for (const n of names) if (text.includes(n) && !topItems(ctx, 99).some((id) => (ctx.item(id)?.name ?? id) === n) && n !== (ctx.item(dep.part)?.name ?? dep.part)) problems.push(`${at}: names ${n}, which the card's carry does not hold`);
          }
          break;
        case "econ":
        case "streak": {
          const roll = fastRoll(ctx);
          if (!fast || !roll) {
            problems.push(`${at}: only a fast board`);
            break;
          }
          if (c.level !== roll.level) problems.push(`${at}: level ${c.level} is not the level the board rolls at`);
          if (c.at !== undefined && c.at !== roll.at) problems.push(`${at}: the board rolls at ${roll.at ?? "no round"}`);
          if (c.kind === "econ" && c.level === roll.level) {
            const want = econSignal(ctx, roll);
            if (!want || c.cost !== want.cost || c.odds !== want.odds || JSON.stringify(c.rare) !== JSON.stringify(want.rare)) problems.push(`${at}: level ${roll.level} shops are ${want?.odds}% ${want?.cost}-costs${want?.rare ? `, ${want.rare.odds}% at level ${want.rare.level}` : ""}`);
            else if (c.targets && c.targets.join() !== (want.targets ?? []).join()) problems.push(`${at}: the roll's 2-star targets are ${(want.targets ?? []).join(", ") || "none"}`);
            else if (c.rare && !text.includes(`${c.odds}% of level ${c.level} shops`)) problems.push(`${at}: the carry's shop share is not written`);
            else if (JSON.stringify(c.then) !== JSON.stringify(want.then)) problems.push(`${at}: the plan's next level is ${want.then ? `${want.then.level} at ${want.then.at}` : "none"}`);
            else if (c.then && !c.targets && !text.includes(`level ${c.then.level} at ${c.then.at}`)) problems.push(`${at}: the next level is not written`);
            else if (!c.rare && !c.targets && !c.then && c.level < 9 && c.at && t.maxInterestGold && !text.includes(`${c.odds}% ${c.cost}-costs`)) problems.push(`${at}: the shop share is not written`);
          } else if (c.kind === "streak") {
            const streakInPlan = planSteps(ctx).some(({ step }) => step.do === "streak");
            if (roll.level < 9 && !streakInPlan) problems.push(`${at}: only a level 9 board or a plan that streaks`);
            if (c.plan !== streakInPlan) problems.push(`${at}: the plan ${streakInPlan ? "streaks" : "has no streak"}`);
          }
          break;
        }
        case "save":
        case "stabilise":
          if (fast) problems.push(`${at}: only a board that rolls before it levels`);
          else if (!first) problems.push(`${at}: only a board whose stage plan rolls`);
          else if (c.level !== first.level) problems.push(`${at}: level ${c.level} is not the plan's first roll`);
          else if (c.kind === "save" ? first.stage < 4 || c.through !== first.stage - 1 : first.stage > 3 || (c.stage !== undefined && c.stage !== first.stage)) problems.push(`${at}: the plan's first roll is in stage ${first.stage}`);
          else if (c.at !== undefined && c.at !== first.at) problems.push(`${at}: the plan's first roll is at ${first.at ?? "no round"}`);
          break;
        case "path":
          if (c.units.some((id) => !t.early.some((u) => u.id === id))) problems.push(`${at} names a unit that is not an early unit`);
          {
            // Which early units stay is a fact of the final board: the line's claim must match it.
            const stay = staying(ctx, c.units);
            const tail = text.split(":").slice(1).join(":");
            const nameOf = (id: string) => (id === t.carryId && !tail.includes(units.find((u) => u.id === id)?.name ?? id) ? "the carry" : (units.find((u) => u.id === id)?.name ?? id));
            const leave = c.units.filter((id) => !stay.includes(id));
            const said =
              stay.length === c.units.length ? /stay (to the end|into level \d+)/.test(tail) :
              stay.length === 0 ? /give way/.test(text) :
              tail.includes(`all but ${nameOf(leave[0])}`) ? leave.length === 1 : stay.every((id) => tail.includes(nameOf(id))) && leave.every((id) => !tail.includes(nameOf(id)));
            if (!said) problems.push(`${at}: the early units that stay are ${stay.map(nameOf).join(", ") || "none"}`);
          }
          break;
        case "viable": {
          const lift = (ctx.lifts ?? []).find((l) => l.kind === c.lift && l.unit === c.unit && l.items.join() === c.items.join());
          if (!lift) problems.push(`${at}: no such condition in the board's numbers`);
          else if (Math.abs(lift.base - lift.avgPlace - c.gain) > 0.005 + 1e-9 || c.gain <= 0) problems.push(`${at}: the numbers say ${(lift.base - lift.avgPlace).toFixed(2)} places better`);
          // Board statistics are internal only (owner, 2026-11-15): the line must not write the gain or any number like it.
          if (/\d\.\d\d|places better/.test(text)) problems.push(`${at}: writes a number from the board's statistics`);
          for (const id of c.items) if (!text.includes(ctx.item(id)?.name ?? id)) problems.push(`${at} does not write ${ctx.item(id)?.name ?? id}`);
          if (c.lift === "emblem" && !ctx.item(c.items[0])?.emblemTraitId) problems.push(`${at}: ${ctx.item(c.items[0])?.name ?? c.items[0]} is not an emblem`);
          if (c.lift === "build" && c.unit !== t.carryId) problems.push(`${at}: a build line is the carry's`);
          if (c.lift === "emblem" && !emblemAddsStep(ctx, c.items[0])) problems.push(`${at}: one more ${ctx.item(c.items[0])?.name ?? c.items[0]} unit reaches no new step`);
          if (Boolean(c.team) !== (c.lift === "item" && !carryUses(ctx, c.items[0]))) problems.push(`${at}: ${c.team ? "the carry uses this item" : "an item off the carry's list is a team item"}`);
          if (c.team && (c.holder !== teamHolder(ctx, c.items[0]) || (c.holder && !text.includes(`on ${units.find((u) => u.id === c.holder)?.name ?? c.holder}`)))) problems.push(`${at}: a team item names who holds it (${teamHolder(ctx, c.items[0]) ?? "none"})`);
          break;
        }
        case "losing":
          if (!planSteps(ctx).some(({ step }) => step.do === "fallback" && step.if === "shaky" && step.by === c.by && step.then === c.then)) problems.push(`${at}: the stage plan gives no such fallback`);
          if (c.roll !== undefined && (c.roll !== first?.at || roundOrder(c.by, c.roll) >= 0 || !text.includes(c.roll))) problems.push(`${at}: the roll it saves for is the plan's first, after the fallback`);
          break;
        case "contested": {
          const worst = contestUnits(ctx);
          if (!worst || c.rivals !== worst.fact.rivals || c.units.some((id) => !worst.units.includes(id)) || c.units[0] !== worst.units[0]) problems.push(`${at}: the units whose contest the board bears worst are ${worst?.units.join(", ") ?? "none"}`);
          for (const id of c.units) {
            const fact = contestFact(ctx, id);
            if (!fact || fact.stars !== c.stars || fact.need !== c.need || fact.pool !== c.pool || fact.rivals !== c.rivals) problems.push(`${at}: the pool numbers for ${id} say ${fact ? `${fact.need} of ${fact.pool} for a ${fact.stars}-star, ${fact.rivals} rivals` : "nothing"}`);
          }
          if (!new RegExp(`\\b${c.pool} (copies|exist)`).test(text) || !text.includes(`${c.stars}-stars`)) problems.push(`${at}: the pool numbers are not written`);
          break;
        }
        case "low-health":
          if (!first || first.stage < 4 || first.at !== c.by || first.level !== c.level) problems.push(`${at}: low health is a reason to skip only before a roll in stage 4 or later`);
          if (c.twoStars !== undefined && (!fast || twoStarTargets(ctx, first).length !== c.twoStars || c.twoStars < 2)) problems.push(`${at}: the roll looks for ${twoStarTargets(ctx, first).length} 2-stars`);
          break;
        case "commit": {
          const name = (id: string) => ctx.item(id)?.name ?? id;
          if (!c.unit && !c.emblem && c.items.length === 0) problems.push(`${at}: a commit line names copies, an emblem or an item`);
          if (c.unit !== undefined) {
            if (c.unit !== t.carryId || targetStars(ctx, c.unit) < 3) problems.push(`${at}: copies are asked only of a carry the plan takes to 3 stars`);
            if (!/\bcopies\b/.test(text)) problems.push(`${at} does not say copies`);
            if (c.rivals !== contestFact(ctx, t.carryId)?.rivals) problems.push(`${at}: the rivals it tolerates are not the skip line's`);
          }
          if (c.emblem !== undefined) {
            if (!emblemFact(ctx, c.emblem)?.depends) problems.push(`${at}: the board does not depend on ${name(c.emblem)}`);
            if (!text.includes(name(c.emblem))) problems.push(`${at} does not write ${name(c.emblem)}`);
          }
          // The card's own items built from the part, best first (audit B-6).
          const top = dep ? partItems(ctx, dep.part, BOARD_DECIDE.commitItems) : [];
          if (c.items.length > 0 && !dep) problems.push(`${at}: the carry depends on no item part, so the line names no item`);
          if (dep && c.items.join() !== top.slice(0, c.items.length).join()) problems.push(`${at}: the items are not the card's own items built from the part (${top.map(name).join(", ")})`);
          for (const id of c.items) if (!text.includes(name(id))) problems.push(`${at} does not write ${name(id)}`);
          if (c.level !== undefined && (c.level !== rollLevelOf(ctx) || !text.includes(`level ${c.level}`))) problems.push(`${at}: the board rolls at level ${rollLevelOf(ctx)}`);
          if (c.at !== undefined && (!rounds.has(c.at) || !text.includes(c.at))) problems.push(`${at}: round ${c.at} is not a roll round of the plan`);
          break;
        }
        case "pivot": {
          const p = ctx.pivot;
          if (!p) {
            problems.push(`${at}: no saved board fits the pivot rule`);
            break;
          }
          if (c.unit !== t.carryId) problems.push(`${at}: a pivot is for a contested carry`);
          if (c.board !== p.board || c.name !== p.name || c.items.join() !== p.items.join() || c.of !== p.of || c.sharedUnits !== p.units || c.match !== p.match) problems.push(`${at}: the pivot rule picks ${p.name}`);
          if (c.match === "items" ? c.items.length < BOARD_DECIDE.pivotSharedItems : c.sharedUnits < BOARD_DECIDE.pivotSharedUnits) problems.push(`${at}: the overlap is under the pivot threshold`);
          if (!text.includes(`pivot to ${c.name}`)) problems.push(`${at} does not say "pivot to ${c.name}"`);
          if (/same items|keeping your items/.test(text) && (p.match !== "items" || p.items.length !== p.of)) problems.push(`${at}: "the same items" only when all ${p.of} are shared`);
          if (c.reason === "named") for (const id of c.items) if (!text.includes(ctx.item(id)?.name ?? id)) problems.push(`${at} does not write ${ctx.item(id)?.name ?? id}`);
          if (c.rivals !== contestFact(ctx, t.carryId)?.rivals) problems.push(`${at}: the trigger is not the skip line's rivals`);
          const rerolls = targetStars(ctx, t.carryId) >= 3;
          if (rerolls && p.rerolls) problems.push(`${at}: no reroll board pivots to another reroll board`);
          if (c.when !== p.when || c.level !== p.level || !text.includes(`level ${c.level}`)) problems.push(`${at}: ${p.name} is a "${p.when}" pivot at level ${p.level}`);
          if (c.when === "now" && (rerolls || p.rerolls || (p.level ?? 99) > (rollLevelOf(ctx) ?? 0))) problems.push(`${at}: only a fast board at this level or lower is a pivot for now`);
          if (c.when === "later" && !/^Long-term, if /.test(text)) problems.push(`${at}: a long-term pivot says so, with its condition`);
          break;
        }
        case "stop": {
          const holder = holderFact(ctx);
          if (c.unit !== t.carryId) problems.push(`${at}: the stop line is for the carry`);
          if (c.rivals !== contestFact(ctx, t.carryId)?.rivals) problems.push(`${at}: the trigger is not the skip line's rivals`);
          const rerolls = targetStars(ctx, t.carryId) >= 3;
          if (c.reroll !== rerolls) problems.push(`${at}: the copy test is only a 3-star carry's (rule 3b)`);
          if (ctx.pivot?.when === "now" && pivotSignal(ctx)) problems.push(`${at}: the pivot line already says what to do now`);
          if ((c.holder ?? null) !== (holder?.unit ?? null)) problems.push(`${at}: the holder is ${holder?.unit ?? "none"}`);
          else if (holder) {
            const nameOf = (id: string) => ctx.holderPool?.find((u) => u.id === id)?.name ?? id;
            if (!text.includes(nameOf(holder.unit))) problems.push(`${at} does not write ${nameOf(holder.unit)}`);
            if (c.items.join() !== holder.items.slice(0, 2).join()) problems.push(`${at}: ${nameOf(holder.unit)} uses ${holder.items.join(", ")}`);
            if (Boolean(c.level) !== Boolean(holder.level)) problems.push(`${at}: ${nameOf(holder.unit)} is ${holder.level ? "found only at the long-term pivot's level" : "findable now"}`);
            if (c.onBoard !== holder.onBoard) problems.push(`${at}: ${nameOf(holder.unit)} is ${holder.onBoard ? "" : "not "}on the board`);
            if (c.reason === "named") for (const id of c.items) if (!text.includes(ctx.item(id)?.name ?? id)) problems.push(`${at} does not write ${ctx.item(id)?.name ?? id}`);
          }
          break;
        }
      }
    }
  }
  return problems;
}

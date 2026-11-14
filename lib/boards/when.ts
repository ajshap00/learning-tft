/**
 * The "Play it when / Skip it when" box on a recommended board: does this
 * game give you a realistic path to the board? Owner, 2026-11-13: not a
 * checklist of units by a round, but the game state an experienced player
 * reads, specific to the board, and only real conditions. Every line is built
 * from the board's facts (`whenSignals`), in four groups:
 *
 * - what the board depends on: an emblem a source says it needs, or an item
 *   part its carry's main items need (`emblemFact`, `partDependency`); an
 *   emblem that only makes it stronger gets a play line, no skip;
 * - economy: a fast board needs strong econ (an econ augment helps) to reach
 *   its level and roll; a board that rolls in stage 4 saves through stage 3;
 * - health and tempo: a fast board likes a win streak, a board that rolls in
 *   stage 3 is how you stop losing early, a board that rolls in stage 4 can't
 *   wait when health runs low, and the plan's own fallback;
 * - contest, judged as odds from the shared pool: how many rivals the key
 *   unit's star target can bear (`contestFact`).
 *
 * A Niche board (weaker on average) leads its play list with up to two
 * viability conditions from real numbers (owner, 2026-11-13): an emblem, the
 * carry's full build or an item with which its games place clearly better
 * than its own average (`lifts`, saved by `npm run fetch-meta-boards`).
 *
 * Under both lists, "Commit or pivot" (config/boards.ts `BOARD_DECIDE`): when
 * the game has given you enough to go all in (a 2-star of a carry the plan
 * takes to 3 stars, the emblem the board depends on, parts for the items of a
 * carry that depends on an item part), and the saved board to move to if the
 * carry is contested (`pivotFact`, worked out over every saved board).
 *
 * A round is written only where the stage plan has one (a level, a roll, a
 * fallback). `checkWhen` rebuilds each fact and tests every line against it.
 * Pure: names come from the context, never from code.
 */

import { BOARD_DECIDE } from "@/config/boards";
import { parseRound, type StageKey } from "./notes";
import type { Strength } from "./strength";
import { reachedAt, splitTerms, term, traitCounts, wordCount, type TextPart, type TipInput, type TipUnit } from "./tips";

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
};

/** A saved board as the pivot rule weighs it (`pivotBoard`). */
export type PivotBoard = {
  id: string;
  /** The board's name on the page. */
  name: string;
  carry: string;
  /** Every unit on the final board. */
  units: string[];
  /** The carry's most recommended finished items (emblems aside), at most `BOARD_DECIDE.pivotTopItems`, best first. */
  items: string[];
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

/** The board to move to: its id and name, the carry's items it shares (best first) out of how many, and the units both boards field. */
export type PivotFact = { board: string; name: string; items: string[]; of: number; units: number; match: "items" | "units" };

/** A condition under which the board's games place better than its own average: an emblem, the carry's full build, or an item. */
export type Lift = { kind: "emblem" | "item" | "build"; items: string[]; unit?: string; count: number; avgPlace: number; base: number };
/** Viability conditions a Niche board's play list leads with, at most. */
export const NICHE_VIABILITY_LINES = 2;

/** One line of the box. Units and items are catalogue ids; the sentence is written by `signalText`. */
export type WhenSignal =
  /** Play: you hold an emblem (by the round the board rolls, when that is in stage 4 or later). */
  | { kind: "emblem"; item: string; by?: string }
  /** Play: you have the item part the carry's main items share. */
  | { kind: "part"; item: string }
  /** Play, fast board: lots of gold or an economy augment, to roll for these units at the board's level. */
  | { kind: "econ"; units: string[]; level: number }
  /** Play, a board that rolls in stage 4: you can save gold until then. */
  | { kind: "save"; units: string[]; level: number; through: number }
  /** Play, fast board: a win streak with health to spare. */
  | { kind: "streak"; units: string[] }
  /** Play, a board that rolls by stage 3: it is how you stop losing early. */
  | { kind: "stabilise"; units: string[]; level: number; stage: number }
  /** Play: the early units that lead into the board. */
  | { kind: "path"; units: string[] }
  /** Play, a Niche board: a condition its games place clearly better under (`lifts`): places better by `gain`. */
  | { kind: "viable"; lift: "emblem" | "item" | "build"; items: string[]; unit?: string; gain: number }
  /** Skip: no copy of the emblem the board depends on. */
  | { kind: "no-emblem"; item: string; by?: string }
  /** Skip: no copy of the item part the carry's main items share. */
  | { kind: "no-part"; item: string }
  /** Skip: the stage plan's own fallback (still losing at a round with no 2-star carry). */
  | { kind: "losing"; by: string; then: "other-board" | "four-cost-board" }
  /** Skip: the key unit is held by this many rivals or more (`contestFact`). */
  | { kind: "contested"; unit: string; stars: 2 | 3; need: number; pool: number; rivals: number }
  /** Skip, a board that rolls in stage 4 or later: low on health before it rolls. */
  | { kind: "low-health"; by: string; units: string[] }
  /**
   * Commit: you hold a 2-star carry (`copies` copies, for a carry the plan takes to 3 stars), the emblem the board
   * depends on and parts for the carry's most recommended items; then roll at `level` when it fits the line.
   */
  | { kind: "commit"; unit?: string; copies?: number; emblem?: string; items: string[]; level?: number }
  /** Pivot: if the carry is contested, another saved board (`pivotFact`) shares its items or most of its units. */
  | { kind: "pivot"; unit: string; board: string; name: string; items: string[]; of: number; sharedUnits: number; match: "items" | "units"; reason: PivotReason };

/**
 * How much of the pivot line's reason fits the word budget: the shared items
 * by name, how many it shares, or none. "{carry} is contested: pivot to
 * {board}" always stays (owner's lead, 2026-11-14); only the reason shrinks.
 */
export type PivotReason = "named" | "count" | "none";

/** `decide`: the commit and pivot lines, under the play and skip lists. */
export type BoardWhen = { play: WhenSignal[]; skip: WhenSignal[]; decide?: WhenSignal[] };
export type WhenLine = { text: string; parts?: TextPart[]; signal: WhenSignal };
export type WhenBox = { play: WhenLine[]; skip: WhenLine[]; decide: WhenLine[] };

/** Lines in the box (play, skip, commit and pivot) and words a line. */
export const WHEN_LIMITS = { play: [1, 3], skip: [1, 3], decide: [0, 2], words: 16 } as const;
export const PLAY_KINDS: readonly WhenSignal["kind"][] = ["viable", "emblem", "part", "econ", "save", "streak", "stabilise", "path"];
export const SKIP_KINDS: readonly WhenSignal["kind"][] = ["no-emblem", "no-part", "losing", "contested", "low-health"];
export const DECIDE_KINDS: readonly WhenSignal["kind"][] = ["commit", "pivot"];
/** Lines that come only from the play style and the usual timings: an unrated board leaves them out while it has others. */
const STYLE_KINDS: readonly WhenSignal["kind"][] = ["econ", "streak", "save", "stabilise"];
/** Signals about items and emblems: listed first, since the board depends on them. */
const DEPENDENCY_KINDS: readonly WhenSignal["kind"][] = ["emblem", "no-emblem", "part", "no-part"];
/** Glossary terms the box links. */
export const WHEN_TERMS = { econ: "econ", streak: "streak", stabilise: "stabilise", contested: "contested", pivot: "pivot" } as const;

const listWords = (words: string[], joiner = "and") =>
  words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} ${joiner} ${words[words.length - 1]}`;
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

type Roll = { level: number; at?: string; stage: number; units: string[] };

/** A roll step as the box needs it: its round (its own, or when the plan reaches its level) and the stage it falls in. */
function toRoll(ctx: WhenContext, key: StageKey, step: { level: number; at?: string; for: { unit: string }[] }): Roll {
  const at = step.at ?? levelRound(ctx, step.level);
  const stage = at && stageOf(at) >= STAGE_NUMBER[key] ? stageOf(at) : STAGE_NUMBER[key];
  return { level: step.level, ...(at && stageOf(at) === stage ? { at } : {}), stage, units: [...new Set(step.for.map((t) => t.unit))] };
}

/** The plan's first roll, or null. */
function firstRoll(ctx: WhenContext): Roll | null {
  const found = planSteps(ctx).find(({ step }) => step.do === "roll");
  return found && found.step.do === "roll" ? toRoll(ctx, found.key, found.step) : null;
}

/** A fast board's level (its style's, else 8) and the plan's roll there (else its first roll). */
function fastRoll(ctx: WhenContext): Roll | null {
  const level = ctx.tipInput.style?.level ?? 8;
  const found = planSteps(ctx).find(({ step }) => step.do === "roll" && step.level === level);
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
 * How much contest a unit bears, from the shared pool: a 3-star (a unit the
 * plan rolls to 3 stars or the board shows at 3) needs `copiesForThreeStar`
 * copies, any other key unit a 2-star's `copiesToUpgrade`. Rivals chasing the
 * same target each take as many; `rivals` is the fewest that leave you no
 * spare copies (rivals x need >= pool - need). A 3-cost 3-star (9 of 18)
 * cannot bear one rival; a 2-cost 3-star (9 of 25) bears one; a 4-cost 2-star
 * (3 of 10) bears two.
 */
export function contestFact(ctx: WhenContext, id: string): { stars: 2 | 3; need: number; pool: number; rivals: number } | null {
  const unit = ctx.tipInput.board.find((u) => u.id === id);
  const stars = targetStars(ctx, id) >= 3 ? 3 : 2;
  const need = stars === 3 ? ctx.tipInput.copiesForThreeStar : ctx.copiesToUpgrade;
  const pool = unit ? ctx.pool[unit.cost - 1] : undefined;
  if (!need || !pool || pool <= need) return null;
  let rivals = 1;
  while (rivals * need < pool - need) rivals++;
  return { stars, need, pool, rivals };
}

/** The level the board rolls at: a fast board's roll at its level, else the plan's first roll, the reroll tag or the style's level; null when none says. */
export function rollLevelOf(ctx: WhenContext): number | null {
  const t = ctx.tipInput;
  if (isFast(ctx)) return fastRoll(ctx)?.level ?? t.style?.level ?? null;
  return firstRoll(ctx)?.level ?? t.rollLevel ?? t.style?.level ?? null;
}

/** The carry's most recommended finished items (emblems and parts aside), best first, at most `n`. */
export function topItems(ctx: WhenContext, n: number): string[] {
  return ctx.recommended.flatMap((id) => (builtItem(ctx, id) ? [id] : [])).slice(0, n);
}

/** The emblem the board depends on (`emblemFact` depends), or undefined. */
function neededEmblem(ctx: WhenContext): string | undefined {
  return [...new Set([...ctx.emblems.map((e) => e.item), ...ctx.recommended])].find((id) => emblemFact(ctx, id)?.depends);
}

/**
 * The commit line, or null: a 2-star carry when the plan takes it to 3 stars,
 * the emblem the board depends on, and, only when the carry depends on an
 * item part (`partDependency`), parts for its most recommended items
 * (`BOARD_DECIDE.commitItems`, all built from that part), with the roll
 * level, as much as fits the word budget (the second item first, then the
 * level go when it does not). A carry that can use a variety of items gets
 * no item part (owner, 2026-11-13), and a board with none of the three gets
 * no commit line: the play style alone is no condition.
 */
export function commitSignal(ctx: WhenContext): WhenSignal | null {
  const t = ctx.tipInput;
  const unit = targetStars(ctx, t.carryId) >= 3 && ctx.copiesToUpgrade ? { unit: t.carryId, copies: ctx.copiesToUpgrade } : {};
  const emblemId = neededEmblem(ctx);
  const emblem = emblemId ? { emblem: emblemId } : {};
  const items = partDependency(ctx) ? topItems(ctx, BOARD_DECIDE.commitItems) : [];
  const level = rollLevelOf(ctx);
  const tries: WhenSignal[] = [];
  for (let n = items.length; n >= 0; n--) {
    if (n === 0 && !("unit" in unit) && !emblemId) break;
    if (level) tries.push({ kind: "commit", ...unit, ...emblem, items: items.slice(0, n), level });
    tries.push({ kind: "commit", ...unit, ...emblem, items: items.slice(0, n) });
  }
  return tries.find((c) => wordCount(signalText(ctx, c)) <= WHEN_LIMITS.words) ?? null;
}

/** A saved board as the pivot rule weighs it. */
export function pivotBoard(ctx: WhenContext, board: { id: string; name: string; variant: boolean; popularity: number }): PivotBoard {
  const t = ctx.tipInput;
  return {
    ...board,
    carry: t.carryId,
    units: [...new Set(t.board.map((u) => u.id))],
    items: topItems(ctx, BOARD_DECIDE.pivotTopItems),
    strength: ctx.strength ?? "unrated",
    level: rollLevelOf(ctx),
    rerolls: targetStars(ctx, t.carryId) >= 3,
    needsEmblem: ctx.emblemRequired.length > 0 || neededEmblem(ctx) !== undefined,
  };
}

/**
 * The board to move to if `from`'s carry is contested, or null (the rule and
 * thresholds: config/boards.ts `BOARD_DECIDE`). Most shared items first,
 * then a board played the same way (both reroll or both not), most shared
 * units, Strong before Playable, most played.
 */
export function pivotFact(from: PivotBoard, boards: PivotBoard[]): PivotFact | null {
  const targets: readonly Strength[] = BOARD_DECIDE.pivotTargets;
  const scored = boards.flatMap((b) => {
    if (b.id === from.id || b.variant || !targets.includes(b.strength) || b.carry === from.carry || b.units.includes(from.carry) || b.needsEmblem) return [];
    if (b.rerolls && (b.level ?? 0) < (from.level ?? 0)) return [];
    const items = from.items.filter((id) => b.items.includes(id));
    const units = from.units.filter((id) => b.units.includes(id)).length;
    const match: PivotFact["match"] | null = items.length >= BOARD_DECIDE.pivotSharedItems ? "items" : units >= BOARD_DECIDE.pivotSharedUnits ? "units" : null;
    return match ? [{ b, items, units, match }] : [];
  });
  const rank = (s: Strength) => targets.indexOf(s);
  scored.sort(
    (x, y) =>
      y.items.length - x.items.length ||
      Number(y.b.rerolls === from.rerolls) - Number(x.b.rerolls === from.rerolls) ||
      y.units - x.units ||
      rank(x.b.strength) - rank(y.b.strength) ||
      x.b.popularity - y.b.popularity,
  );
  const best = scored[0];
  return best ? { board: best.b.id, name: best.b.name, items: best.items, of: from.items.length, units: best.units, match: best.match } : null;
}

/**
 * The pivot line for the board's `pivot` fact, or null. It always says
 * "{carry} is contested: pivot to {board}"; the reason after it names the
 * shared items when they fit, else says how many it shares, else is dropped.
 */
export function pivotSignal(ctx: WhenContext): WhenSignal | null {
  const p = ctx.pivot;
  if (!p) return null;
  const base = { kind: "pivot" as const, unit: ctx.tipInput.carryId, board: p.board, name: p.name, items: p.items, of: p.of, sharedUnits: p.units, match: p.match };
  const all = p.match === "items" && p.items.length === p.of;
  const reasons: PivotReason[] = p.match === "units" || all ? ["count", "none"] : ["named", "count", "none"];
  return reasons.map((reason): WhenSignal => ({ ...base, reason })).find((c) => wordCount(signalText(ctx, c)) <= WHEN_LIMITS.words) ?? null;
}

/** The unit whose contest the board bears worst: the carry or a 3-star target, fewest rivals first, the carry on a tie. */
function contestedUnit(ctx: WhenContext): string | null {
  const t = ctx.tipInput;
  const ids = [t.carryId, ...t.board.filter((u) => u.id !== t.carryId && targetStars(ctx, u.id) >= 3).map((u) => u.id)];
  const scored = [...new Set(ids)].flatMap((id) => {
    const f = contestFact(ctx, id);
    return f ? [{ id, rivals: f.rivals }] : [];
  });
  return scored.sort((a, b) => a.rivals - b.rivals)[0]?.id ?? null;
}

/** The sentence for one signal, with glossary words marked (`term`). */
function markedText(ctx: WhenContext, c: WhenSignal): string {
  const unitName = (id: string) => unitsOf(ctx).find((u) => u.id === id)?.name ?? id;
  const itemName = (id: string) => ctx.item(id)?.name ?? id;
  const carry = unitName(ctx.tipInput.carryId);
  const units = "units" in c ? listWords(c.units.map(unitName)) : "";
  const by = "by" in c && c.by ? ` by ${c.by}` : "";
  // Plural part names ("Sparring Gloves", not "Tear of the Goddess") take no article.
  const plural = (name: string) => /[^s]s$/.test(name);
  const some = (name: string) => (plural(name) ? name : article(name));
  const it = (name: string) => (plural(name) ? "them" : "it");
  switch (c.kind) {
    case "emblem": {
      const fact = emblemFact(ctx, c.item);
      const why = fact?.depends
        ? `on ${unitName(fact.holder)} it takes ${ctx.trait(fact.trait)?.name ?? fact.trait} to ${fact.step}`
        : fact?.held
          ? `this board is stronger with it on ${unitName(fact.holder)}`
          : `on ${carry} it makes this board much stronger`;
      return `You hold ${article(itemName(c.item))}${by}: ${why}.`;
    }
    case "part":
      return `You have ${some(itemName(c.item))}: ${carry}'s two main items need ${it(itemName(c.item))}.`;
    case "econ":
      return `You have strong ${term(WHEN_TERMS.econ, "econ")} or an econ augment: you roll for ${units} at level ${c.level}.`;
    case "save":
      return `You can save gold through stage ${c.through}: you roll for ${units} at level ${c.level}.`;
    case "streak":
      return `You are ${term(WHEN_TERMS.streak, "win streaking")} with health to spare: level first, roll for ${units} later.`;
    case "stabilise":
      return `You need to ${term(WHEN_TERMS.stabilise, "stabilise")} early: you roll for ${units} at level ${c.level} in stage ${c.stage}.`;
    case "viable": {
      const gain = `${c.gain.toFixed(2)} places better`;
      if (c.lift === "build" && c.unit) return `${unitName(c.unit)} gets ${listWords(c.items.map(itemName))}: those games average ${gain}.`;
      return `Worth it if you ${c.lift === "emblem" ? "hold" : "can build"} ${article(itemName(c.items[0]))}: games with one average ${gain}.`;
    }
    case "path":
      return `Your early board has ${listWords(c.units.map(unitName), "or")}: an easy way into ${c.units.includes(ctx.tipInput.carryId) ? "this board" : carry}.`;
    case "no-emblem":
      return `You have no ${itemName(c.item)}${by}: this board depends on it.`;
    case "no-part":
      return `You have no ${itemName(c.item)}: ${carry}'s two main items need ${it(itemName(c.item))}.`;
    case "losing":
      return `You are still losing at ${c.by} with no 2-star ${carry}: ${c.then === "four-cost-board" ? "switch to a 4-cost carry." : "play another board."}`;
    case "contested": {
      const who = c.rivals === 1 ? "another player" : `${NUMBER_WORDS[c.rivals] ?? c.rivals} or more players`;
      return `${unitName(c.unit)} is ${term(WHEN_TERMS.contested, "contested")} by ${who}: a ${c.stars}-star needs ${c.need} of ${c.pool} copies.`;
    }
    case "low-health":
      return `Your health is low before ${c.by}: you can't wait that long to roll for ${units}.`;
    case "commit": {
      const held = [
        ...(c.unit ? [`a 2-star ${unitName(c.unit)}`] : []),
        ...(c.emblem ? [article(itemName(c.emblem))] : []),
        ...(c.items.length > 0 ? [`parts for ${listWords(c.items.map(itemName))}`] : []),
      ];
      return `You hold ${listWords(held)}: ${c.level ? `commit and roll at level ${c.level}` : "commit to this board"}.`;
    }
    case "pivot": {
      const lead = `${unitName(c.unit)} is ${term(WHEN_TERMS.contested, "contested")}: `;
      const to = `${lead}${term(WHEN_TERMS.pivot, "pivot")} to ${c.name}`;
      if (c.reason === "none") return `${to}.`;
      if (c.match === "units") return `${to}, which keeps ${c.sharedUnits} of these units.`;
      if (c.reason === "count" && c.items.length === c.of) return `${to}, which uses the same main items.`;
      if (c.reason === "count") return `${to}, which uses ${NUMBER_WORDS[c.items.length] ?? c.items.length} of the same items.`;
      return `${to}, which uses ${listWords(c.items.map(itemName))} too.`;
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

/**
 * The box for a board, from its facts, most important first.
 * Play: the emblem the board depends on, the item part its carry depends on,
 * an emblem that lifts the carry's trait a step (by the roll, when the board
 * rolls in stage 4 or later); then on a fast board lots of gold (to roll at
 * its level) and, at level 9 or with a streak in the plan, a win streak; on a
 * board that rolls by stage 3, stabilising early with it; on one that rolls
 * in stage 4, saving gold until then; last, the early units that lead in.
 * Skip: the missing emblem or part, the plan's fallback, contest on the
 * unit that bears it worst, and on a board that rolls in stage 4 or later,
 * low health before the roll.
 * Decide: when to commit (`commitSignal`) and, when `ctx.pivot` names one,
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
  if (ctx.strength === "niche") {
    const viable = (ctx.lifts ?? [])
      .map((l): WhenSignal => ({ kind: "viable", lift: l.kind, items: l.items, ...(l.unit ? { unit: l.unit } : {}), gain: Math.round((l.base - l.avgPlace) * 100) / 100 }))
      .filter((c) => wordCount(signalText(ctx, c)) <= WHEN_LIMITS.words);
    play.push(...viable.slice(0, NICHE_VIABILITY_LINES));
  }

  const emblems = [...new Set([...ctx.emblems.map((e) => e.item), ...ctx.recommended])].flatMap((id) => {
    const fact = emblemFact(ctx, id);
    return fact ? [{ id, ...fact }] : [];
  });
  for (const e of emblems.filter((x) => x.depends)) {
    play.push({ kind: "emblem", item: e.id, ...by });
    skip.push({ kind: "no-emblem", item: e.id, ...by });
  }
  const dep = partDependency(ctx);
  if (dep) {
    play.push({ kind: "part", item: dep.part });
    skip.push({ kind: "no-part", item: dep.part });
  }
  for (const e of emblems.filter((x) => !x.depends)) play.push({ kind: "emblem", item: e.id, ...by });

  const rollUnits = roll && roll.units.length > 0 ? roll.units : [t.carryId];
  if (fast && roll) {
    play.push(fit(ctx, rollUnits, (units) => ({ kind: "econ", units, level: roll.level })));
    const streakInPlan = planSteps(ctx).some(({ step }) => step.do === "streak");
    if (roll.level >= 9 || streakInPlan) play.push(fit(ctx, rollUnits, (units) => ({ kind: "streak", units })));
  } else if (roll && roll.stage <= 3) {
    play.push(fit(ctx, rollUnits, (units) => ({ kind: "stabilise", units, level: roll.level, stage: roll.stage })));
  } else if (roll) {
    play.push(fit(ctx, rollUnits, (units) => ({ kind: "save", units, level: roll.level, through: roll.stage - 1 })));
  }
  const early = [...new Set(t.early.map((u) => u.id))];
  if (early.length >= 2) play.push(fit(ctx, early, (units) => ({ kind: "path", units }), 2));

  for (const { step } of planSteps(ctx)) if (step.do === "fallback" && step.if === "shaky" && step.by) skip.push({ kind: "losing", by: step.by, then: step.then });
  const contested = contestedUnit(ctx);
  const fact = contested ? contestFact(ctx, contested) : null;
  if (contested && fact) skip.push({ kind: "contested", unit: contested, ...fact });
  if (late && first?.at) skip.push(fit(ctx, first.units.length > 0 ? first.units : [t.carryId], (units) => ({ kind: "low-health", by: first.at!, units })));

  // A board with no play numbers says only what its own units and items show: lines from the play style alone,
  // and low health before a roll from the usual timings, go while the list keeps another line.
  const generic = (c: WhenSignal) => STYLE_KINDS.includes(c.kind) || (c.kind === "low-health" && t.notes?.derived === true);
  const keep = (list: (WhenSignal | null)[], max: number) => {
    const all = list.filter((c): c is WhenSignal => c !== null);
    const own = ctx.strength === "unrated" ? all.filter((c) => !generic(c)) : all;
    return (own.length >= 1 ? own : all).slice(0, max);
  };
  const decide = [commitSignal(ctx), pivotSignal(ctx)].filter((c): c is WhenSignal => c !== null);
  return { play: keep(play, WHEN_LIMITS.play[1]), skip: keep(skip, WHEN_LIMITS.skip[1]), decide };
}

/**
 * Checks the box against the board's facts. Returns every problem (empty when
 * all is well): the budget (play and skip counts, words per line, one
 * sentence a line, no line twice); play kinds only in the play list and skip
 * kinds only in the skip list; units on the early or final board, written in
 * the line; an emblem line only where `emblemFact` backs it ("depends on it"
 * only where the board depends on it); a part line only for `partDependency`'s
 * part; gold and streak lines only on a fast board, at its level; saving and
 * stabilising only where the plan's first roll falls (stage 4, or by stage 3),
 * at its level; early units only from the guide's early board; the plan's own
 * fallback; contest numbers as `contestFact` works them out; low health only
 * before a roll in stage 4 or later; every round one the plan names; item and
 * emblem lines first. Commit: copies only for a carry the plan takes to 3
 * stars (a 2-star's copies), only the emblem the board depends on, the
 * carry's most recommended items in order, the board's roll level. Pivot:
 * the board `pivotFact` picks, over the thresholds, with its items written.
 * An unrated board keeps no play-style line beside lines of its own.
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

  const lists: ["play" | "skip" | "decide", WhenLine[]][] = [["play", box.play], ["skip", box.skip], ["decide", box.decide]];
  for (const [list, lines] of lists) {
    // Viability lines lead a Niche board's list; the item and emblem lines come first after them.
    const rest = lines.filter((l) => l.signal.kind !== "viable");
    const firstNonViable = lines.findIndex((l) => l.signal.kind !== "viable");
    if (firstNonViable >= 0 && lines.slice(firstNonViable).some((l) => l.signal.kind === "viable")) problems.push(`${list}: viability lines come first`);
    const firstOther = rest.findIndex((l) => !DEPENDENCY_KINDS.includes(l.signal.kind));
    if (firstOther >= 0 && rest.slice(firstOther).some((l) => DEPENDENCY_KINDS.includes(l.signal.kind))) problems.push(`${list}: item and emblem lines come first`);
    for (const { text, signal: c } of lines) {
      const at = `${list}: "${text}"`;
      const words = wordCount(text);
      if (words > WHEN_LIMITS.words) problems.push(`${at} has ${words} words, over ${WHEN_LIMITS.words}`);
      const bare = names.reduce((s, n) => s.split(n).join("X"), text).replace(/B\.F\./g, "BF");
      if (/[.?!]\s+\S/.test(bare)) problems.push(`${at} is more than one sentence`);
      if (texts.filter((x) => x === text).length > 1) problems.push(`${at} is in the box twice`);
      if (/\brank|\bmmr\b|\belo\b|\bclimb|hand-written|tier list|metatft|tactics\.tools|tft academy/i.test(text)) problems.push(`${at} has banned wording`);
      const kinds = list === "play" ? PLAY_KINDS : list === "skip" ? SKIP_KINDS : DECIDE_KINDS;
      if (!kinds.includes(c.kind)) problems.push(`${at} is a ${c.kind} signal in the ${list} list`);
      // Units.
      const ids = "units" in c ? c.units : "unit" in c && c.unit ? [c.unit] : [];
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
          if (c.by && (!first || first.stage < 4 || first.at !== c.by)) problems.push(`${at}: an emblem's round is the board's roll in stage 4 or later`);
          break;
        }
        case "part":
        case "no-part":
          if (!dep) problems.push(`${at}: the carry's two main items share no part, so no item line`);
          else if (c.item !== dep.part) problems.push(`${at}: ${ctx.item(c.item)?.name ?? c.item} is not the part the carry's main items share`);
          break;
        case "econ":
        case "streak": {
          const roll = fastRoll(ctx);
          if (!fast || !roll) problems.push(`${at}: only a fast board`);
          else if (c.kind === "econ" && c.level !== roll.level) problems.push(`${at}: level ${c.level} is not the level the board rolls at`);
          else if (c.kind === "streak" && roll.level < 9 && !planSteps(ctx).some(({ step }) => step.do === "streak")) problems.push(`${at}: only a level 9 board or a plan that streaks`);
          break;
        }
        case "save":
        case "stabilise":
          if (fast || !first) problems.push(`${at}: only a board that rolls before it levels`);
          else if (c.level !== first.level) problems.push(`${at}: level ${c.level} is not the plan's first roll`);
          else if (c.kind === "save" ? first.stage < 4 || c.through !== first.stage - 1 : first.stage > 3 || c.stage !== first.stage) problems.push(`${at}: the plan's first roll is in stage ${first.stage}`);
          break;
        case "path":
          if (c.units.some((id) => !t.early.some((u) => u.id === id))) problems.push(`${at} names a unit that is not an early unit`);
          break;
        case "viable": {
          const lift = (ctx.lifts ?? []).find((l) => l.kind === c.lift && l.unit === c.unit && l.items.join() === c.items.join());
          if (!lift) problems.push(`${at}: no such condition in the board's numbers`);
          else if (Math.abs(lift.base - lift.avgPlace - c.gain) > 0.005 || c.gain <= 0) problems.push(`${at}: the numbers say ${(lift.base - lift.avgPlace).toFixed(2)} places better`);
          if (!text.includes(c.gain.toFixed(2))) problems.push(`${at}: the gain is not written`);
          for (const id of c.items) if (!text.includes(ctx.item(id)?.name ?? id)) problems.push(`${at} does not write ${ctx.item(id)?.name ?? id}`);
          if (c.lift === "emblem" && !ctx.item(c.items[0])?.emblemTraitId) problems.push(`${at}: ${ctx.item(c.items[0])?.name ?? c.items[0]} is not an emblem`);
          if (c.lift === "build" && c.unit !== t.carryId) problems.push(`${at}: a build line is the carry's`);
          break;
        }
        case "losing":
          if (!planSteps(ctx).some(({ step }) => step.do === "fallback" && step.if === "shaky" && step.by === c.by && step.then === c.then)) problems.push(`${at}: the stage plan gives no such fallback`);
          break;
        case "contested": {
          const fact = contestFact(ctx, c.unit);
          if (!fact || fact.stars !== c.stars || fact.need !== c.need || fact.pool !== c.pool || fact.rivals !== c.rivals) problems.push(`${at}: the pool numbers say ${fact ? `${fact.need} of ${fact.pool} for a ${fact.stars}-star, ${fact.rivals} rivals` : "nothing"}`);
          break;
        }
        case "low-health":
          if (!first || first.stage < 4 || first.at !== c.by) problems.push(`${at}: low health is a reason to skip only before a roll in stage 4 or later`);
          break;
        case "commit": {
          const name = (id: string) => ctx.item(id)?.name ?? id;
          if (!c.unit && !c.emblem && c.items.length === 0) problems.push(`${at}: a commit line names copies, an emblem or an item`);
          if (c.unit !== undefined) {
            if (c.unit !== t.carryId || targetStars(ctx, c.unit) < 3) problems.push(`${at}: copies are asked only of a carry the plan takes to 3 stars`);
            if (c.copies !== ctx.copiesToUpgrade || !ctx.copiesToUpgrade || ctx.copiesToUpgrade >= (t.copiesForThreeStar ?? 0)) problems.push(`${at}: a 2-star is ${ctx.copiesToUpgrade} copies, not ${c.copies}`);
            const u = units.find((x) => x.id === c.unit);
            if (u && !text.includes(`2-star ${u.name}`)) problems.push(`${at} does not write 2-star ${u.name}`);
          }
          if (c.emblem !== undefined) {
            if (!emblemFact(ctx, c.emblem)?.depends) problems.push(`${at}: the board does not depend on ${name(c.emblem)}`);
            if (!text.includes(name(c.emblem))) problems.push(`${at} does not write ${name(c.emblem)}`);
          }
          const top = topItems(ctx, BOARD_DECIDE.commitItems);
          if (c.items.length > 0 && !dep) problems.push(`${at}: the carry depends on no item part, so the line names no item`);
          if (c.items.join() !== top.slice(0, c.items.length).join()) problems.push(`${at}: the items are not the carry's most recommended (${top.map(name).join(", ")})`);
          for (const id of c.items) if (!text.includes(name(id))) problems.push(`${at} does not write ${name(id)}`);
          if (c.level !== undefined && (c.level !== rollLevelOf(ctx) || !text.includes(`level ${c.level}`))) problems.push(`${at}: the board rolls at level ${rollLevelOf(ctx)}`);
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
          if (/same main items/.test(text) && (p.match !== "items" || p.items.length !== p.of)) problems.push(`${at}: "the same main items" only when all ${p.of} are shared`);
          if (c.reason === "named") for (const id of c.items) if (!text.includes(ctx.item(id)?.name ?? id)) problems.push(`${at} does not write ${ctx.item(id)?.name ?? id}`);
          break;
        }
      }
    }
  }
  return problems;
}

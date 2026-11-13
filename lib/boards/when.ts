/**
 * The "Play it when / Skip it when" box on a recommended board: go / no-go
 * signals the player can check on their own screen at a stated round, each
 * one short sentence with the signal, the moment and the reason ("You hold
 * a 2-star Master Yi by 3-2: it needs 3 stars.").
 *
 * Only real decision points are listed (owner, 2026-11-13: "the tips should
 * be actual real conditions"): an emblem the board's trait step depends on,
 * an item part the carry's main items depend on (`partDependency`), opening
 * units, a level the plan states, a contested carry that needs 3 stars or
 * carries alone, and health or tempo where the plan says so. Dependencies
 * come first.
 *
 * Boards with hand-entered notes give their signals in board-notes.json
 * (`when`, typed in ./notes); boards without get them from the fetched facts
 * (`derivedWhen`). `checkWhen` tests every line against the board: units on
 * the early or final board, item lines only for a real part dependency,
 * emblem lines only for a real emblem step, star counts the board shows,
 * rounds well-formed and no later than the stage the board commits in, the
 * budget, and no skip line that contradicts a play line. Pure: names come
 * from the context, never from code.
 */

import { AUGMENT_WORDS, PLAY_KINDS, SKIP_KINDS, WHEN_LIMITS, parseRound, type AugmentKind, type BoardWhen, type StageKey, type Timing, type WhenSignal, type WhyKey } from "./notes";
import { reachedAt, shownStars, splitTerms, term, traitCounts, wordCount, type TextPart, type TipInput, type TipUnit } from "./tips";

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
  /** No unit but the carry holds three items without being a tank: the carry carries alone. */
  singleCarry: boolean;
  /** Augment rounds (data/rules.json). */
  augmentRounds: string[];
  /** Augment kinds that suit the board, best first (notes) or unranked (guide, one group). */
  augmentGroups: AugmentKind[][];
  /** Round of the first carousel (data/rules.json), e.g. 4 for 2-4. */
  carouselRound: number;
  /** Usual level timings for the board's pattern, when known. */
  timings?: Timing[];
};

export type WhenLine = { text: string; parts?: TextPart[]; signal: WhenSignal };
export type WhenBox = { play: WhenLine[]; skip: WhenLine[] };

const listWords = (words: string[], joiner = "and") =>
  words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} ${joiner} ${words[words.length - 1]}`;
const article = (word: string) => `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;
const stageOf = (round: string) => parseRound(round)?.[0] ?? 0;

/** Units the box may name: the guide's early board and the final board. */
function unitsOf(ctx: WhenContext): TipUnit[] {
  return [...ctx.tipInput.board, ...ctx.tipInput.early];
}

/** Star level the plan rolls for (or the board shows) for a unit. */
function targetStars(ctx: WhenContext, id: string): number {
  const notes = ctx.tipInput.notes;
  let best = 0;
  for (const key of Object.keys(notes?.stages ?? {}) as StageKey[]) {
    for (const s of notes!.stages[key]) {
      if (s.do === "roll") for (const t of s.for) if (t.unit === id) best = Math.max(best, t.stars);
      if (s.do === "key" && s.unit === id) best = Math.max(best, s.stars);
    }
  }
  const onBoard = ctx.tipInput.board.find((u) => u.id === id);
  if (onBoard && onBoard.stars >= 3) best = 3;
  return best;
}

/** The stage the board commits in: its first roll (by round, or the stage the roll sits in); 4 without a plan. */
export function commitStage(ctx: WhenContext): number {
  const notes = ctx.tipInput.notes;
  if (!notes) return 4;
  for (const key of ["1-2", "3", "4", "5+"] as StageKey[]) {
    const roll = (notes.stages[key] ?? []).find((s) => s.do === "roll");
    if (roll && roll.do === "roll") return roll.at ? stageOf(roll.at) : key === "1-2" ? 2 : key === "5+" ? 5 : Number(key);
  }
  return 4;
}

/** The round of the first roll, or null. */
function firstRollRound(ctx: WhenContext): string | null {
  const notes = ctx.tipInput.notes;
  for (const key of ["1-2", "3", "4", "5+"] as StageKey[]) {
    for (const s of notes?.stages[key] ?? []) if (s.do === "roll" && s.at) return s.at;
  }
  return null;
}

/** Roll levels in the plan, lowest first ("levels 5 and 6"). */
function rollLevels(ctx: WhenContext): number[] {
  const notes = ctx.tipInput.notes;
  const levels = new Set<number>();
  for (const key of Object.keys(notes?.stages ?? {}) as StageKey[]) for (const s of notes!.stages[key]) if (s.do === "roll") levels.add(s.level);
  return [...levels].sort((a, b) => a - b);
}

/** Whether the stage plan levels to 9. */
const levelsTo9 = (ctx: WhenContext) => Object.values(ctx.tipInput.notes?.stages ?? {}).flat().some((s) => s.do === "level" && s.to >= 9);

const isFast = (ctx: WhenContext) => ctx.tipInput.notes?.pattern === "fast-8-9" || ctx.tipInput.style?.kind === "fast-level";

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
 * What an emblem does for this board, or null when nothing the data shows:
 * `depends` when it is on the shown board and taking it away drops its trait
 * below the step the board shows (Elderwood 7 falls to 5); otherwise, when it
 * is one of the carry's recommended items, the carry lacks the trait and one
 * more unit reaches the trait's next step, an upgrade on the carry. `step`:
 * the step the trait reaches with it.
 */
export function emblemFact(ctx: WhenContext, id: string): { trait: string; holder: string; step: number; depends: boolean } | null {
  const trait = ctx.item(id)?.emblemTraitId;
  const tr = trait ? ctx.trait(trait) : null;
  if (!trait || !tr) return null;
  const count = traitCounts(ctx.tipInput.board).get(trait) ?? 0;
  // Held by a unit it gives the trait to (an emblem on a unit with the trait already adds nothing).
  const held = ctx.emblems.find((e) => e.item === id && ctx.tipInput.board.some((u) => u.id === e.holder && u.emblemTraitIds?.includes(trait)));
  if (held) {
    const step = reachedAt(tr.breakpoints, count);
    return step > reachedAt(tr.breakpoints, count - 1) ? { trait, holder: held.holder, step, depends: true } : null;
  }
  const carry = ctx.tipInput.board.find((u) => u.id === ctx.tipInput.carryId);
  if (!carry || carry.traitIds.includes(trait) || count === 0 || !ctx.recommended.includes(id)) return null;
  const step = reachedAt(tr.breakpoints, count + 1);
  return step > reachedAt(tr.breakpoints, count) ? { trait, holder: carry.id, step, depends: false } : null;
}

/** Signals about items and emblems: listed first, since a board depends on them. */
const DEPENDENCY_KINDS: readonly WhenSignal["kind"][] = ["emblem", "no-emblem", "part", "no-part", "item", "no-item"];

/** The reason words for a signal. */
function reason(ctx: WhenContext, c: WhenSignal, key: WhyKey, names: string[]): string {
  const unitName = (id: string) => unitsOf(ctx).find((u) => u.id === id)?.name ?? id;
  const carry = ctx.tipInput.board.find((u) => u.id === ctx.tipInput.carryId)?.name ?? "the carry";
  const plural = names.length > 1;
  switch (key) {
    case "three-star":
      return plural ? `${names.length === 2 && !("any" in c && c.any) ? "both" : "they"} need 3 stars.` : "it needs 3 stars.";
    case "carry-needs":
      return `${carry} needs it.`;
    case "carry-uses":
      return `${carry} uses it.`;
    case "carry-items":
      return `${carry}'s two main items need ${c.kind === "part" && (c.count ?? 1) > 1 ? "them" : "it"}.`;
    case "much-stronger":
      return `on ${carry} it makes this board much stronger.`;
    case "emblem-step": {
      const fact = "item" in c ? emblemFact(ctx, c.item) : null;
      return fact ? `on ${unitName(fact.holder)} it takes ${ctx.trait(fact.trait)?.name ?? fact.trait} to ${fact.step}.` : "it suits this board.";
    }
    case "depends":
      return "this board depends on it.";
    case "item-hungry":
      return "this board needs lots of items.";
    case "early-lead":
      return "this board wants an early lead.";
    case "economy":
      return "they help pay for the rolling.";
    case "opening":
      return c.kind === "early" ? "they open this board." : "they make the opening strong.";
    case "levels":
      return "this board spends it on levels.";
    case "rolling": {
      const levels = rollLevels(ctx);
      return levels.length > 0 ? `this board rolls a lot at level${levels.length > 1 ? "s" : ""} ${listWords(levels.map(String))}.` : "this board rolls a lot.";
    }
    case "weak-behind":
      return "this board is weak from behind.";
    case "needs-time":
      return "this board needs time to come online.";
    case "carry":
      return "it is your carry.";
    case "suits":
      return c.kind === "augment" && c.kinds.length > 1 ? "both suit this board." : "it suits this board.";
  }
}

/** A signal's default reason, from what the board says about its units. */
function defaultWhy(ctx: WhenContext, c: WhenSignal): WhyKey | null {
  const ids = "units" in c ? c.units : "unit" in c ? [c.unit] : [];
  const stars = ids.map((id) => targetStars(ctx, id));
  switch (c.kind) {
    case "unit":
    case "pairs":
    case "open":
    case "contested":
      if (stars.length > 0 && stars.every((s) => s === 3)) return "three-star";
      if (ids.length === 1 && ids[0] === ctx.tipInput.carryId) return "carry";
      return null;
    case "early":
    case "trait":
      return "opening";
    case "item":
      return "carry-needs";
    case "part":
    case "no-part":
      return "carry-items";
    case "emblem": {
      const fact = emblemFact(ctx, c.item);
      return fact && !fact.depends ? "much-stronger" : "emblem-step";
    }
    case "no-emblem":
      return "depends";
    case "augment":
      return "suits";
    case "streak":
      return "early-lead";
    case "save":
      return "levels";
    case "gold":
      return "rolling";
    case "low-health":
      return "weak-behind";
    default:
      return null;
  }
}

/** The plain sentence for one signal. */
export const signalText = (ctx: WhenContext, c: WhenSignal): string => splitTerms(markedText(ctx, c), new Set()).text;

/** The sentence for one signal, with glossary words marked (`term`). */
function markedText(ctx: WhenContext, c: WhenSignal): string {
  const unitName = (id: string) => unitsOf(ctx).find((u) => u.id === id)?.name ?? id;
  const itemName = (id: string) => ctx.item(id)?.name ?? id;
  const carry = unitName(ctx.tipInput.carryId);
  const names = "units" in c ? c.units.map(unitName) : "unit" in c ? [unitName(c.unit)] : [];
  const whyKey = ("why" in c && c.why) || defaultWhy(ctx, c);
  const why = whyKey ? reason(ctx, c, whyKey, names) : "";
  const end = (lead: string) => (why ? `${lead}: ${why}` : `${lead}.`);
  switch (c.kind) {
    case "unit":
      return end(`You hold ${c.stars ? `a ${c.stars}-star ` : c.copies ? `${c.copies} copies of ` : ""}${names[0]} by ${c.by}`);
    case "pairs":
      return end(`You hold ${term("pair", "pairs")} of ${listWords(names, c.any ? "or" : "and")} by ${c.by}`);
    case "early":
      return end(`By ${c.by} you hold two of ${listWords(names, "or")}`);
    case "item":
      return end(`You have ${itemName(c.item)} or both its parts by ${c.by}`);
    case "part":
      return end(`You hold ${(c.count ?? 1) > 1 ? `${c.count} or more ${itemName(c.item)}s` : article(itemName(c.item))} by ${c.by}`);
    case "emblem":
      return end(`You hold ${article(itemName(c.item))} by ${c.by}`);
    case "trait":
      return end(`You have ${c.count} ${ctx.trait(c.trait)?.name ?? c.trait} units by ${c.by}`);
    case "augment":
      return end(`You are offered ${article(c.kinds.map((k) => AUGMENT_WORDS[k]).join(" or "))} ${term("augment", "augment")} at ${c.at}`);
    case "streak":
      return end(`You are on a ${term("streak", "win streak")} by ${c.by}`);
    case "save":
      return end(`You can save gold through stage ${c.through}`);
    case "gold":
      return end(`You have ${c.gold} gold by ${c.by}`);
    case "level-9":
      return `You expect to reach level 9 by ${c.by}: stuck at 8, this board falls short.`;
    case "open":
      return end(`Nobody else collects ${listWords(names, "or")} when you ${term("scout", "scout")} at ${c.at}`);
    case "contested":
      return end(`Another player is collecting ${listWords(names, "or")} when you ${term("scout", "scout")} at ${c.at}`);
    case "no-item":
      return `You have neither ${itemName(c.item)} nor its parts by ${c.by}: play another board.`;
    case "no-part":
      return end(`You have no ${itemName(c.item)} by ${c.by}`);
    case "no-emblem":
      return end(`You don't have ${article(itemName(c.item))} by ${c.by}`);
    case "losing":
      return `You are still losing at ${c.by} with no 2-star ${carry}: ${c.then === "four-cost-board" ? "switch to a 4-cost carry." : "play another board."}`;
    case "low-health":
      return end(`You are already low on health at ${c.by}`);
  }
}

/** The box's lines; glossary words are marked the first time they appear in the box. */
export function whenLines(ctx: WhenContext, when: BoardWhen): WhenBox {
  const seen = new Set<string>();
  const line = (signal: WhenSignal): WhenLine => ({ ...splitTerms(markedText(ctx, signal), seen), signal });
  return { play: when.play.map(line), skip: when.skip.map(line) };
}

/**
 * Signals for a board without notes, each only when the fetched facts back
 * it, dependencies first. Play: an emblem the board's trait step depends on
 * (by the first roll); an item part the carry's main items depend on (by the
 * round after the first carousel); for a reroll board, pairs of its 3-star
 * units by the stage-3 timing; two of the guide's early units by the first
 * level timing; level 9 on a board whose style and plan level to 9. Skip: the
 * same emblem or part missing (the part by 3-1); another player collecting
 * the carry when it needs 3 stars or carries alone, when you scout at the
 * timing before the first roll.
 */
export function derivedWhen(ctx: WhenContext): BoardWhen {
  const t = ctx.tipInput;
  const play: WhenSignal[] = [];
  const skip: WhenSignal[] = [];
  const timings = ctx.timings ?? [];
  const first = firstRollRound(ctx);
  const commit = commitStage(ctx);
  if (first) {
    for (const e of ctx.emblems) {
      if (!emblemFact(ctx, e.item)?.depends || play.some((c) => "item" in c && c.item === e.item)) continue;
      play.push({ kind: "emblem", item: e.item, by: first });
      skip.push({ kind: "no-emblem", item: e.item, by: first });
    }
  }
  const dep = partDependency(ctx);
  if (dep) {
    const by = `2-${ctx.carouselRound + 1}`;
    play.push({ kind: "part", item: dep.part, by });
    skip.push({ kind: "no-part", item: dep.part, by: commit >= 3 ? "3-1" : by });
  }
  const stage3 = timings.find((x) => stageOf(x.at) === 3)?.at;
  const threeStars = t.board.filter((u) => u.stars >= 3);
  if (t.style?.kind === "reroll" && threeStars.length > 0 && stage3) play.push({ kind: "pairs", units: threeStars.map((u) => u.id), by: stage3, any: true });
  const early = [...new Map(t.early.map((u) => [u.id, u])).values()];
  if (early.length >= 2 && timings[0]) {
    // As many early units as fit the line, at least two.
    let n = early.length;
    const signal = (k: number): WhenSignal => ({ kind: "early", units: early.slice(0, k).map((u) => u.id), by: timings[0].at });
    while (n > 2 && wordCount(signalText(ctx, signal(n))) > WHEN_LIMITS.words) n--;
    if (wordCount(signalText(ctx, signal(n))) <= WHEN_LIMITS.words) play.push(signal(n));
  }
  const nine = timings.find((x) => x.level === 9)?.at;
  if (t.style?.level === 9 && levelsTo9(ctx) && nine) play.push({ kind: "level-9", by: nine });
  const before = first ? [...timings].reverse().find((x) => (parseRound(x.at) ? roundKey(x.at) < roundKey(first) : false))?.at : undefined;
  if (before && contestable(ctx, t.carryId)) skip.push({ kind: "contested", units: [t.carryId], at: before });
  return { play: play.slice(0, WHEN_LIMITS.play[1]), skip: skip.slice(0, WHEN_LIMITS.skip[1]) };
}

/** Whether "another player is collecting" this unit is a real reason to skip: it needs 3 stars, or it is the carry and carries alone. */
function contestable(ctx: WhenContext, id: string): boolean {
  return targetStars(ctx, id) === 3 || (id === ctx.tipInput.carryId && ctx.singleCarry);
}

function roundKey(r: string): number {
  const p = parseRound(r);
  return p ? p[0] * 10 + p[1] : 0;
}

/**
 * Checks the box against the board. Returns every problem (empty when all is
 * well): the budget (play and skip counts, words per line, one sentence a
 * line); play kinds only in the play list and skip kinds only in the skip
 * list; units on the early or final board, written in the line; a star count
 * no higher than the board shows, and "needs 3 stars" only for 3-star units;
 * an item or part line only for the part the carry depends on
 * (`partDependency`: a part line names it, an item line is one of the carry's
 * items built from it); an emblem line only when `emblemFact` backs it, and a
 * missing-emblem line only when the board depends on it; "another player
 * collecting" only for a unit that needs 3 stars or a carry that carries
 * alone; item and emblem lines before the rest; a trait count the early units reach; an augment kind the board's
 * augment list ranks first or second, at an augment round; saving gold only
 * on a fast board; gold at the interest cap; level 9 only when the plan
 * levels to 9; a losing fallback the stage plan gives; rounds well-formed and
 * no later than the stage the board commits in (level 9 aside); and no skip
 * line that contradicts a play line (the same signal, or giving up on an
 * item before the play line's round for it).
 */
export function checkWhen(ctx: WhenContext, box: WhenBox, withNotes: boolean): string[] {
  const problems: string[] = [];
  const t = ctx.tipInput;
  const [minPlay, maxPlay] = withNotes ? WHEN_LIMITS.notesPlay : WHEN_LIMITS.play;
  if (box.play.length > maxPlay || box.play.length < (withNotes ? minPlay : 0)) problems.push(`${box.play.length} play lines, not ${withNotes ? minPlay : 0} to ${maxPlay}`);
  if (box.skip.length > WHEN_LIMITS.skip[1] || (withNotes && box.skip.length < WHEN_LIMITS.skip[0])) problems.push(`${box.skip.length} skip lines, not ${withNotes ? 1 : 0} to ${WHEN_LIMITS.skip[1]}`);
  const units = unitsOf(ctx);
  const names = [...new Set(units.map((u) => u.name))].sort((a, b) => b.length - a.length);
  const dep = partDependency(ctx);
  const commit = commitStage(ctx);
  const fast = isFast(ctx);
  const notes = t.notes;
  const fallbacks = Object.values(notes?.stages ?? {}).flat().flatMap((s) => (s.do === "fallback" && s.if === "shaky" ? [s] : []));

  const lists: ["play" | "skip", WhenLine[]][] = [["play", box.play], ["skip", box.skip]];
  for (const [list, lines] of lists) {
    const firstOther = lines.findIndex((l) => !DEPENDENCY_KINDS.includes(l.signal.kind));
    if (firstOther >= 0 && lines.slice(firstOther).some((l) => DEPENDENCY_KINDS.includes(l.signal.kind))) problems.push(`${list}: item and emblem lines come first`);
    for (const { text, signal: c } of lines) {
      const at = `${list}: "${text}"`;
      const words = wordCount(text);
      if (words > WHEN_LIMITS.words) problems.push(`${at} has ${words} words, over ${WHEN_LIMITS.words}`);
      const bare = names.reduce((s, n) => s.split(n).join("X"), text).replace(/B\.F\./g, "BF");
      if (/[.?!]\s+\S/.test(bare)) problems.push(`${at} is more than one sentence`);
      if (/\brank|\bmmr\b|\belo\b|\bclimb|hand-written|tier list|metatft|tactics\.tools|tft academy/i.test(text)) problems.push(`${at} has banned wording`);
      const kinds: readonly string[] = list === "play" ? PLAY_KINDS : SKIP_KINDS;
      if (!kinds.includes(c.kind)) problems.push(`${at} is a ${c.kind} signal in the ${list} list`);
      // Units.
      const ids = "units" in c ? c.units : "unit" in c ? [c.unit] : [];
      for (const id of ids) {
        const u = units.find((x) => x.id === id);
        if (!u) problems.push(`${at} names ${id}, which is on neither the early nor the final board`);
        else if (!text.includes(u.name)) problems.push(`${at} does not write ${u.name}`);
      }
      if (c.kind === "early") {
        const earlyIds = new Set(t.early.map((u) => u.id));
        if (c.units.some((id) => !earlyIds.has(id))) problems.push(`${at} names a unit that is not an early unit`);
      }
      if (c.kind === "unit" && c.stars) {
        const fin = t.board.find((u) => u.id === c.unit);
        const max = fin ? shownStars(fin) : 2;
        if (c.stars > max) problems.push(`${at} wants ${c.stars} stars, more than the board shows`);
      }
      const whyKey = ("why" in c && c.why) || defaultWhy(ctx, c);
      if (whyKey === "three-star" && ids.some((id) => (t.board.find((u) => u.id === id)?.stars ?? 0) < 3)) problems.push(`${at} says 3 stars for a unit the board does not show at 3 stars`);
      // Items.
      if ("item" in c) {
        const item = ctx.item(c.item);
        if (!item) problems.push(`${at} names unknown item ${c.item}`);
        else {
          if (!text.includes(item.name)) problems.push(`${at} does not write ${item.name}`);
          if (c.kind === "emblem" || c.kind === "no-emblem") {
            const fact = emblemFact(ctx, item.id);
            if (!fact) problems.push(`${at}: ${item.name} neither holds up a trait step on the board nor lifts the carry's trait a step`);
            else if (c.kind === "no-emblem" && !fact.depends) problems.push(`${at}: the board does not depend on ${item.name}`);
            else if (whyKey === "much-stronger" && fact.holder !== t.carryId) problems.push(`${at}: ${item.name} is not held by the carry`);
          } else if (!dep) {
            problems.push(`${at}: the carry's two main items share no part, so no item line`);
          } else if (c.kind === "part" || c.kind === "no-part") {
            if (item.id !== dep.part) problems.push(`${at}: ${item.name} is not the part the carry's main items share`);
          } else {
            if (!ctx.carryItems.includes(item.id)) problems.push(`${at}: ${item.name} is not one of the carry's items`);
            if (item.parts.length !== 2) problems.push(`${at}: ${item.name} is not made of two parts`);
            else if (!item.parts.includes(dep.part)) problems.push(`${at}: ${item.name} is not built from the part the carry depends on`);
          }
        }
      }
      if ((c.kind === "contested" || c.kind === "open") && ids.some((id) => !contestable(ctx, id))) problems.push(`${at} names a unit that neither needs 3 stars nor carries alone`);
      if (c.kind === "trait") {
        const tr = ctx.trait(c.trait);
        const n = traitCounts(t.early).get(c.trait) ?? 0;
        if (!tr || !tr.breakpoints.includes(c.count)) problems.push(`${at}: ${c.count} is not a step of ${c.trait}`);
        if (n < c.count) problems.push(`${at}: the early units reach ${n} ${tr?.name ?? c.trait}, not ${c.count}`);
      }
      if (c.kind === "augment") {
        const top = ctx.augmentGroups.slice(0, 2).flat();
        for (const k of c.kinds) if (!top.includes(k)) problems.push(`${at}: ${k} augments are not among the board's best kinds`);
        if (!ctx.augmentRounds.includes(c.at)) problems.push(`${at}: ${c.at} is not an augment round`);
      }
      if (c.kind === "save" && !fast) problems.push(`${at}: only a fast board saves gold through stage ${c.through}`);
      if (c.kind === "save" && c.through >= commit + 1) problems.push(`${at}: saving through stage ${c.through} runs past the stage the board commits in`);
      if (c.kind === "gold" && c.gold !== t.maxInterestGold) problems.push(`${at}: ${c.gold} gold is not the interest cap`);
      if (c.kind === "level-9" && !levelsTo9(ctx)) problems.push(`${at}: the plan never levels to 9`);
      if (c.kind === "losing" && !fallbacks.some((f) => f.by === c.by && f.then === c.then)) problems.push(`${at}: the stage plan gives no such fallback`);
      // Rounds.
      for (const r of ["by" in c ? c.by : undefined, "at" in c ? c.at : undefined]) {
        if (r === undefined) continue;
        if (!parseRound(r)) problems.push(`${at}: round "${r}" is not stage-round`);
        else if (c.kind !== "level-9" && stageOf(r) > commit) problems.push(`${at}: round ${r} is after stage ${commit}, where the board commits`);
        if (!text.includes(r)) problems.push(`${at}: round ${r} is not written`);
      }
    }
  }
  // A skip line never contradicts a play line.
  for (const s of box.skip) {
    for (const p of box.play) {
      if (JSON.stringify(s.signal) === JSON.stringify(p.signal)) problems.push(`skip "${s.text}" repeats a play line`);
      const gives = s.signal.kind === "no-item" || s.signal.kind === "no-part" || s.signal.kind === "no-emblem";
      if (gives && "item" in s.signal && "item" in p.signal && "by" in s.signal && "by" in p.signal) {
        const sItem = s.signal.item;
        const related = p.signal.item === sItem || (ctx.item(sItem)?.parts ?? []).includes(p.signal.item);
        if (related && roundKey(s.signal.by) < roundKey(p.signal.by)) problems.push(`skip "${s.text}" gives up on the item before the play line's round`);
      }
      if (s.signal.kind === "losing" && p.signal.kind === "unit" && p.signal.unit === t.carryId && roundKey(s.signal.by) < roundKey(p.signal.by)) {
        problems.push(`skip "${s.text}" gives up before the play line's round`);
      }
    }
  }
  return problems;
}

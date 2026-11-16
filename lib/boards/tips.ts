/**
 * "How to play it" for a recommended board: a one-line play style and short
 * coach-style bullets per stage, built only from facts saved in
 * data/sets/<set>/meta-boards.json (the guide's structured fields: style,
 * early units, late swaps, carousel items, augment kinds; the reroll level),
 * the hand-entered stage plans in data/sets/<set>/board-notes.json (./notes),
 * the shown board, the set catalogue (names, costs, traits, what a unit's own
 * trait or an emblem changes) and data/rules.json. No source text is used.
 * A board with a stage plan gets a Plan line and Stages 1-2, 3, 4 and 5 and
 * later; one without gets Plan, Early, Middle and Late.
 *
 * Short on purpose (owner, 2026-11-12: "too wordy"): each bullet is one
 * instruction with the fact that matters, within `BUDGET`; a stage keeps at
 * most two, joining related moves into one bullet (`consolidate`, owner
 * 2026-11-16) before anything is dropped. Ideas the lessons
 * and the glossary teach (what a win streak or a slow roll is, shop odds,
 * copies for a 3-star) are not explained here; the first use of a glossary
 * word is marked (`TextPart`) so the page can link it. When a block has more
 * to say than fits, the least important bullets go first (`RANK`).
 *
 * Every sentence carries the facts it states (`facts`), so `checkTips` can
 * test the whole set against the board: a wrong, repeated or over-long claim
 * fails a test instead of reaching a reader. Never says which item goes on
 * which unit (the picture shows that). Pure: no files, no names in code.
 */

import { listWords } from "@/lib/format";
import { BOARD_WHEN } from "@/config/boards";
import { FIND_TWO_STAR_FROM_COST } from "@/lib/levelling";
import { PATTERNS, STAGE_KEYS, parseRound, roundInStage, roundOrder, type NoteStep, type Pattern, type StageKey, type Timing } from "./notes";

export type StyleKind = "fast-level" | "reroll" | "slow-roll" | "other";
/** A play style in plain form (scripts/lib/meta-boards.mjs `parseStyle`): the parsed facts only, never the source's words. */
export type StyleFacts = { kind: StyleKind; level?: number; carryCost?: number };

/**
 * A unit as the tips need it: catalogue name, cost and traits, and its stars
 * on the board. `slots`: team spaces it takes (more than 1 when its own trait
 * says so). `bonus`: extra count it adds to a trait (its own trait says so).
 * `emblemTraitIds`: traits it gains from an emblem it holds in the picture
 * (already in `traitIds`).
 */
export type TipUnit = {
  id: string;
  name: string;
  cost: number;
  stars: number;
  traitIds: string[];
  slots?: number;
  bonus?: Record<string, number>;
  emblemTraitIds?: string[];
};
/** A trait as the tips need it; `members` is how many units in the set carry it. */
export type TipTrait = {
  id: string;
  name: string;
  breakpoints: number[];
  members: number;
  /** Breakpoints whose game text is about the shop (so "shops offer more" is true there). */
  shopSteps?: number[];
};
export type TipUpgrade = { unit: TipUnit; replaces: TipUnit } | { unit: TipUnit; atLevel: number };

export type TipInput = {
  /** The shown board. */
  board: TipUnit[];
  carryId: string;
  /**
   * The unit the board's damage items go to when that is not the carry: a carry that is a tank holding only
   * tank items (lib/boards/present `itemsCarryId`). Early holders keep this unit's items warm, so the holder
   * line names it. Absent when the carry holds the damage items.
   */
  itemsCarryId?: string;
  style: StyleFacts | null;
  /** Level the board rerolls at (another source's tag), or null. */
  rollLevel: number | null;
  /** The source's early board, with who holds items early. Empty when unknown. */
  early: (TipUnit & { holdsItems?: boolean })[];
  upgrades: TipUpgrade[];
  traits: TipTrait[];
  /** Shop odds per level (level 1 first, costs 1 to 5), or null. */
  shopOdds: number[][] | null;
  /** Copies a 3-star takes (data/rules.json), or null. */
  copiesForThreeStar: number | null;
  /** Gold that earns the most interest (data/rules.json), or null. */
  maxInterestGold: number | null;
  /**
   * Things on the board the tips could not read but that change the level or
   * trait counts (an emblem whose trait is unknown, an item or trait text
   * about team size or slots that was not understood). Each one fails
   * `checkTips`, so a level or trait count cannot be silently wrong.
   */
  unread?: string[];
  /** The board's stage plan (hand-entered in ./notes, or built by `derivedNotes`), with its units resolved. */
  notes?: TipNotes;
  /**
   * The cheat sheet's level guide (data/levelling.json): the rounds it gives
   * for reaching each level. A fast board's level timings must be among them.
   */
  levelGuide?: Record<number, string[]>;
};

/** A board's notes as the tips need them. */
export type TipNotes = {
  pattern: Pattern;
  /** True when no notes exist and the plan was built from the guide and the usual timings (`derivedNotes`). */
  derived?: true;
  stages: Record<StageKey, NoteStep[]>;
  /** Units the notes say hold items early; they may be named though they are on neither board. */
  holders: TipUnit[];
  /** Every unit the notes' steps name, for their names only (being here does not make a unit allowed). */
  units: TipUnit[];
};

/** What a sentence claims, so the checker can test it. */
export type TipFact =
  | { kind: "unit"; id: string }
  | { kind: "cost"; id: string; cost: number }
  | { kind: "trait"; id: string; reaches: number; over: "early" | "board" }
  | { kind: "level"; level: number; is: "style" | "roll" | "board" | "extra" }
  | { kind: "three-star"; id: string }
  | { kind: "odds"; level: number; cost: number; per100: number; best?: true }
  | { kind: "copies"; copies: number }
  | { kind: "gold"; gold: number }
  /** The unit takes `slots` team spaces (its own trait says so). */
  | { kind: "slots"; id: string; slots: number }
  /** The unit holds items early on (the source marks it). */
  | { kind: "holds"; id: string }
  /** Early units that are not on the full board. */
  | { kind: "leaves"; ids: string[] }
  /** `in` can take `out`'s place; `ifMissing`: only if the player does not find `out`. */
  | { kind: "swap"; in: string; out: string; ifMissing?: true }
  /** A trait count that includes an emblem in the picture, and the step without it. */
  | { kind: "emblem"; traitId: string; with: number; without: number }
  /** Stage walk: level to `level`, at `round` when given. */
  | { kind: "timing"; level: number; round?: string; stage: StageKey }
  /** Stage walk: reroll at `level`, at `round` when given. */
  | { kind: "roll"; level: number; round?: string; stage: StageKey }
  /** Stage walk: roll for this unit at these stars. */
  | { kind: "target"; id: string; stars: number }
  /** Stage walk: aim for a trait step; `shops` when the sentence says that step fills shops. */
  | { kind: "goal"; traitId: string; count: number; shops?: true }
  /** Stage walk: what to do if it goes badly, by `round` when given. */
  | { kind: "fallback"; round?: string; stage: StageKey }
  /** Stage walk: save for a later roll (a round or a stage). */
  | { kind: "save"; for: string }
  /** Stage walk: `id` at `stars` covers if `for` misses its target. */
  | { kind: "backup"; id: string; for: string; stars: number }
  /** Stage walk: no other upgrades until the last roll's targets are done. */
  | { kind: "skip"; stage: StageKey }
  /** Stage walk: room for a unit at a level. */
  | { kind: "room"; level: number }
  /** Stage walk: win streak advice. */
  | { kind: "streak" };

/**
 * A piece of a sentence: plain text, or a word the cheat sheet's glossary
 * explains (`term` is the glossary entry's term, `text` the words shown).
 * Only the first use of a term on a card is marked.
 */
export type TextPart = string | { term: string; text: string };
/** `text`: the plain sentence (what the checks read); `parts`: the same words with glossary terms marked, when it has any. */
export type TipSentence = {
  text: string;
  facts: TipFact[];
  parts?: TextPart[];
  /** A bullet joined from several (`consolidate`): each part's own facts, in order. Readers that treat a sentence as one move (who it adds, a hint) read these. */
  clauses?: TipFact[][];
};
/** A bullet's facts part by part: one part unless it was joined from several. */
export const clauseFacts = (s: Pick<TipSentence, "facts" | "clauses">): TipFact[][] => s.clauses ?? [s.facts];
export type StageLabel = "Stages 1-2" | "Stage 3" | "Stage 4" | "Stage 5 and later";
export type StepLabel = "Plan" | "Early" | "Middle" | "Late" | StageLabel;
export const STAGE_LABELS: Record<StageKey, StageLabel> = { "1-2": "Stages 1-2", "3": "Stage 3", "4": "Stage 4", "5+": "Stage 5 and later" };
const STAGE_OF_LABEL = new Map<string, StageKey>(STAGE_KEYS.map((k) => [STAGE_LABELS[k], k]));
export type PlayStep = { label: StepLabel; text: string; sentences: TipSentence[] };

/**
 * How much a card may say (owner, 2026-11-12). `checkTips` fails a card over
 * any hard limit; `bulletWords` is the target the saved boards' test holds
 * every single-move bullet to (a joined bullet may run to `bulletHardWords`).
 */
export const BUDGET = {
  /** The Plan (play style) line. */
  styleWords: 16,
  /** Bullets per stage block (owner, 2026-11-16: two, related moves joined in one). */
  bullets: 2,
  /** Target words per bullet. */
  bulletWords: 14,
  /** Hard cap per bullet, and the most a joined bullet may run (`consolidate`). */
  bulletHardWords: 21,
  /** Plan and every block together. */
  cardWords: 110,
} as const;

/**
 * Glossary terms the cards mark (terms in content/glossary.json; a test checks they exist). `fastLevel` is a
 * prefix: a fast board marks "fast 8" or "fast 9" by its level, and the page links the entry that goes by that name.
 */
export const GLOSSARY_TERMS = { fastLevel: "fast", rerollBoard: "reroll board", slowRoll: "slow roll", rollDown: "roll down", streak: "streak", carousel: "carousel", augment: "augment" } as const;

/** Bullet importance: when a block or card is over budget, the highest rank goes first (core is never dropped). */
const RANK = { core: 0, aim: 1, fallback: 2, extra: 3 } as const;
/** `joined`: the bullets a joined one was made from (`consolidate`), so the card-wide trim can still drop one part alone. */
type Draft = TipSentence & { rank: number; joined?: Draft[] };

export const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

const names = (units: TipUnit[], joiner: "and" | "or" = "and") => listWords(units.map((u) => u.name), joiner);
const unitFacts = (units: TipUnit[]): TipFact[] => units.map((u) => ({ kind: "unit", id: u.id }));
const byCost = (a: TipUnit, b: TipUnit) => a.cost - b.cost || a.name.localeCompare(b.name);
const uniqueUnits = <T extends { id: string }>(units: T[]) => [...new Map(units.map((u) => [u.id, u])).values()];
const them = (units: unknown[]) => (units.length > 1 ? "them" : "one");
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Marks glossary words inside a sentence being built; `finish` turns the marks into `parts`. */
const TERM_START = "\u0001";
const TERM_MID = "\u0002";
const TERM_END = "\u0003";
export const term = (id: string, text: string) => `${TERM_START}${id}${TERM_MID}${text}${TERM_END}`;
const TERM_MARK = new RegExp(`${TERM_START}([^${TERM_MID}]*)${TERM_MID}([^${TERM_END}]*)${TERM_END}`, "g");

/** A marked sentence as plain text and parts; a term already in `seen` stays plain. */
export function splitTerms(raw: string, seen: Set<string>): { text: string; parts?: TextPart[] } {
  const parts: TextPart[] = [];
  let last = 0;
  let marked = false;
  for (const m of raw.matchAll(TERM_MARK)) {
    if (m.index > last) parts.push(raw.slice(last, m.index));
    if (seen.has(m[1])) parts.push(m[2]);
    else {
      seen.add(m[1]);
      parts.push({ term: m[1], text: m[2] });
      marked = true;
    }
    last = m.index + m[0].length;
  }
  if (last < raw.length) parts.push(raw.slice(last));
  const text = parts.map((p) => (typeof p === "string" ? p : p.text)).join("");
  // Neighbouring plain pieces are joined so `parts` stays short.
  const merged = parts.reduce<TextPart[]>((out, p) => {
    const prev = out[out.length - 1];
    if (typeof p === "string" && typeof prev === "string") out[out.length - 1] = prev + p;
    else out.push(p);
    return out;
  }, []);
  return marked ? { text, parts: merged } : { text };
}

/** Units per trait, each different unit once, plus what a unit's own trait adds. */
export function traitCounts(units: { id: string; traitIds: string[]; bonus?: Record<string, number> }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const unit of uniqueUnits(units)) {
    for (const id of unit.traitIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    for (const [id, n] of Object.entries(unit.bonus ?? {})) counts.set(id, (counts.get(id) ?? 0) + n);
  }
  return counts;
}

/** Team spaces a group of units fills, so the level it needs. */
export const spacesOf = (units: { id: string; slots?: number }[]) => uniqueUnits(units).reduce((sum, u) => sum + (u.slots ?? 1), 0);

/** Highest breakpoint a count reaches, or 0. */
export const reachedAt = (breakpoints: number[], count: number) => breakpoints.filter((n) => n <= count).pop() ?? 0;

/**
 * Traits worth naming for a group of units: switched on (first breakpoint
 * reached), a first breakpoint of 2 or more and more than one unit in the
 * set (a one-unit trait is on by itself and says nothing). Highest reached
 * breakpoint first.
 */
export function namedTraits(units: TipUnit[], traits: TipTrait[]): { trait: TipTrait; reaches: number }[] {
  const counts = traitCounts(units);
  return traits
    .filter((t) => t.members > 1 && (t.breakpoints[0] ?? 0) >= 2)
    .map((trait) => ({ trait, reaches: reachedAt(trait.breakpoints, counts.get(trait.id) ?? 0) }))
    .filter((t) => t.reaches > 0)
    .sort((a, b) => b.reaches - a.reaches || a.trait.name.localeCompare(b.trait.name));
}

/** Shop chance of a cost at a level, per 100 slots, or null. */
function per100(odds: number[][] | null, level: number, cost: number): number | null {
  const value = odds?.[level - 1]?.[cost - 1];
  return typeof value === "number" ? Math.round(value * 100) : null;
}

/** The level whose shop shows a cost most often, or null. */
function bestLevelFor(odds: number[][] | null, cost: number): number | null {
  if (!odds || odds.length === 0) return null;
  let best = 0;
  odds.forEach((row, i) => {
    if ((row[cost - 1] ?? 0) > (odds[best][cost - 1] ?? 0)) best = i;
  });
  return (odds[best][cost - 1] ?? 0) > 0 ? best + 1 : null;
}

/**
 * What a fast-level board rerolls for at its level: the carry when the
 * style names its cost and the carry costs that; otherwise the board's
 * units of the stated cost, or of its dearest cost when none is stated,
 * and when the carry does not have that cost, the carry first (a "4-Cost
 * Fast 8" tag on a board whose carry costs 5 still rolls for the carry, not
 * only its 4-costs; a plain "Fast 8" board with a 4-cost carry and two
 * 5-costs rolls for the carry and the 5-costs).
 */
export function rollTargets(input: TipInput, carry: TipUnit): TipUnit[] {
  const style = input.style;
  if (style?.kind !== "fast-level") return [];
  if (style.carryCost && carry.cost === style.carryCost) return [carry];
  const cost = style.carryCost ?? Math.max(...input.board.map((u) => u.cost));
  const atCost = uniqueUnits(input.board.filter((u) => u.cost === cost)).sort(byCost);
  return carry.cost === cost ? atCost : [carry, ...atCost.filter((u) => u.id !== carry.id)];
}

/**
 * The Plan line: the play style in one short sentence. A stage plan's
 * pattern decides fast or reroll (its stages give the levels); without one,
 * the guide's style does, with the reroll level when known.
 */
/**
 * The level a fast-level board is named by: the source's tag, or the plan's
 * roll for the carry when that is higher (a 5-cost carry saved as "4-Cost
 * Fast 8" rolls at 9, `bigRollLevel`, so it is a fast 9 board). The Plan
 * line and the page's play-style group (./styles `styleGroup`) both use it,
 * so the tile, the filter chip and the panel agree. Undefined for any other
 * style.
 */
export function fastLevelOf(input: Pick<TipInput, "style" | "notes" | "carryId">): number | undefined {
  const tagged = input.style?.kind === "fast-level" ? input.style.level : undefined;
  const carryRoll = STAGE_KEYS.flatMap((k) => input.notes?.stages[k] ?? []).find((st) => st.do === "roll" && st.for.some((f) => f.unit === input.carryId));
  return tagged !== undefined && carryRoll?.do === "roll" ? Math.max(tagged, carryRoll.level) : tagged;
}

function styleLine(input: TipInput, carry: TipUnit, pattern: Pattern | null): TipSentence {
  const style = input.style;
  const fastLevel = fastLevelOf({ ...input, carryId: carry.id });
  if (pattern === "fast-8-9" || (pattern === null && style?.kind === "fast-level")) {
    // Marked by the words shown ("fast 9"), so the link finds the glossary entry by that name (a term or what it is also called), or none.
    const name = fastLevel ? `A ${term(`${GLOSSARY_TERMS.fastLevel} ${fastLevel}`, `fast ${fastLevel}`)} board` : "A fast-leveling board";
    // A fast 9 board whose walk rolls at 8 first (for a 3-star or its 4-cost carry) says so, rather than "roll later" (audit B-19).
    const before = STAGE_KEYS.flatMap((k) => input.notes?.stages[k] ?? []).find((st) => st.do === "roll" && fastLevel !== undefined && st.level < fastLevel);
    return {
      text: before?.do === "roll" ? `${name}: roll at ${before.level}, then level.` : `${name}: level up first, roll later.`,
      facts: [],
    };
  }
  // Rolling at the board's level, not spending everything: the stage walk says when to slow roll (docs/rules/spending.md, reroll boards).
  if (pattern?.startsWith("reroll")) {
    return { text: `A ${term(GLOSSARY_TERMS.rerollBoard, "reroll board")}: stay at a low level and roll there for 3-star key units.`, facts: [] };
  }
  if (style?.kind === "reroll") {
    const level = input.rollLevel;
    return {
      text: `A ${term(GLOSSARY_TERMS.rerollBoard, "reroll board")}: stay at ${level ? `level ${level}` : "a low level"} and roll there for 3-stars.`,
      facts: level ? [{ kind: "level", level, is: "roll" }] : [],
    };
  }
  if (style?.kind === "slow-roll" && style.level) {
    const gold = input.maxInterestGold;
    return {
      text: gold
        ? `A ${term(GLOSSARY_TERMS.slowRoll, "slow-roll")} board: at level ${style.level}, roll only the gold above ${gold} each round.`
        : `A ${term(GLOSSARY_TERMS.slowRoll, "slow-roll")} board: at level ${style.level}, roll a little every round.`,
      facts: [{ kind: "level", level: style.level, is: "style" }, ...(gold ? [{ kind: "gold", gold } as TipFact] : [])],
    };
  }
  return { text: `Build the board around ${carry.name}.`, facts: [{ kind: "unit", id: carry.id }] };
}

/** "Play A, B and C early." for the guide's early units, or null. */
function earlyLine(input: TipInput): Draft | null {
  const early = uniqueUnits(input.early);
  if (early.length === 0) return null;
  return { text: `Play ${names(early)} early.`, facts: unitFacts(early), rank: RANK.core };
}

/** The unit an early holder keeps items for: the unit the damage items go to (`itemsCarryId`), else the carry. */
const itemsCarryOf = (input: TipInput, carry: TipUnit): TipUnit => input.board.find((u) => u.id === input.itemsCarryId) ?? carry;

const holderLine = (holder: TipUnit, carry: TipUnit): Draft => ({
  text: `${holder.name} holds items until you find ${carry.name}.`,
  facts: [...unitFacts([holder, carry]), { kind: "holds", id: holder.id }],
  rank: RANK.fallback,
});

/**
 * "Add A and B; swap out C." for board units nothing else names and early units that leave, as one bullet,
 * or two ("Add A and B." and "Swap out C.") when one would run over the bullet's word budget. Empty when
 * there is nothing to say.
 */
function fillLines(fill: TipUnit[], leaving: TipUnit[]): Draft[] {
  if (fill.length === 0 && leaving.length === 0) return [];
  const add = fill.length > 0 ? `Add ${names(fill)}` : "";
  const out = leaving.length > 0 ? `swap out ${names(leaving)}` : "";
  const addFacts = unitFacts(fill);
  const outFacts: TipFact[] = leaving.length > 0 ? [...unitFacts(leaving), { kind: "leaves", ids: leaving.map((u) => u.id) }] : [];
  if (add && out) {
    const one = `${add}; ${out}.`;
    if (wordCount(one) <= BUDGET.bulletWords) return [{ text: one, facts: [...addFacts, ...outFacts], rank: RANK.core }];
    return [
      { text: `${add}.`, facts: addFacts, rank: RANK.core },
      { text: `${cap(out)}.`, facts: outFacts, rank: RANK.core },
    ];
  }
  const asFound = `${add} as you find ${them(fill)}.`;
  const text = add ? (wordCount(asFound) <= BUDGET.bulletWords ? asFound : `${add}.`) : `${cap(out)}.`;
  return [{ text, facts: [...addFacts, ...outFacts], rank: RANK.core }];
}

/** "Keep buying A until it's 3-star." for 3-star units no roll looks for, or null. */
function keepBuyingLine(units: TipUnit[]): Draft | null {
  if (units.length === 0) return null;
  return {
    text: `Keep buying ${names(units)} until ${units.length > 1 ? "they're" : "it's"} 3-star.`,
    facts: [...unitFacts(units), ...units.map((u): TipFact => ({ kind: "three-star", id: u.id }))],
    rank: RANK.aim,
  };
}

/** "A takes 2 spaces, so the board needs level 9." for a wide unit, when no level step can carry it. */
const wideLine = (unit: TipUnit, spaces: number): Draft => ({
  text: `${unit.name} takes ${unit.slots} spaces, so the board needs level ${spaces}.`,
  facts: [{ kind: "unit", id: unit.id }, { kind: "slots", id: unit.id, slots: unit.slots ?? 1 }, { kind: "level", level: spaces, is: "board" }],
  rank: RANK.core,
});

/**
 * Swaps as one sentence: "Play Y if you miss X" for a unit the player is
 * sent looking for (a fallback), "Y can replace X" otherwise. Split in two
 * when one would run long.
 */
function swapLines(input: TipInput, searched: Set<string>): Draft[] {
  const swaps = input.upgrades.flatMap((u) => ("replaces" in u ? [u] : []));
  // No swap switches off a step the board has (audit B-9): not one you choose, and not a fallback for a unit you
  // missed either ("Play Lillia if you miss Kennen" that takes two traits down a step is left out).
  const keepsSteps = (s: (typeof swaps)[number]) => droppedSteps(input, s).length === 0;
  const missing = swaps.filter((s) => searched.has(s.replaces.id) && keepsSteps(s));
  const plain = swaps.filter((s) => !searched.has(s.replaces.id) && keepsSteps(s));
  const missFacts = missing.flatMap((s): TipFact[] => [...unitFacts([s.replaces, s.unit]), { kind: "swap", in: s.unit.id, out: s.replaces.id, ifMissing: true }]);
  const plainFacts = plain.flatMap((s): TipFact[] => [...unitFacts([s.replaces, s.unit]), { kind: "swap", in: s.unit.id, out: s.replaces.id }]);
  // Swaps for the same unit share one clause: "Play Rakan or Yorick if you miss Ornn", "Ahri or Alune can replace Cassiopeia".
  const byOut = (list: typeof swaps) => [...new Set(list.map((s) => s.replaces.id))].map((id) => ({ out: list.find((s) => s.replaces.id === id)!.replaces, ins: list.filter((s) => s.replaces.id === id).map((s) => s.unit) }));
  const missText = missing.length > 0 ? `Play ${byOut(missing).map((g) => `${names(g.ins, "or")} if you miss ${g.out.name}`).join(", ")}` : "";
  const plainText = byOut(plain).map((g) => `${names(g.ins, "or")} can replace ${g.out.name}`).join("; ");
  const both = [missText, plainText].filter(Boolean).join("; ");
  if (!both) return [];
  if (wordCount(both) <= BUDGET.bulletWords) return [{ text: `${both}.`, facts: [...missFacts, ...plainFacts], rank: missing.length > 0 ? RANK.fallback : RANK.extra }];
  // Plain swaps that run long go in as many bullets as keep each within the budget, in order (the block's trim
  // drops the last ones when it is full: they are extras).
  const plainDrafts: Draft[] = [];
  for (const g of byOut(plain)) {
    const piece = `${names(g.ins, "or")} can replace ${g.out.name}`;
    const facts: TipFact[] = [...unitFacts([g.out, ...g.ins]), ...g.ins.map((u): TipFact => ({ kind: "swap", in: u.id, out: g.out.id }))];
    const last = plainDrafts[plainDrafts.length - 1];
    const joined = last ? `${last.text.slice(0, -1)}; ${piece}.` : "";
    if (last && wordCount(joined) <= BUDGET.bulletWords) plainDrafts[plainDrafts.length - 1] = { text: joined, facts: [...last.facts, ...facts], rank: RANK.extra };
    else plainDrafts.push({ text: `${piece}.`, facts, rank: RANK.extra });
  }
  return [...(missText ? [{ text: `${missText}.`, facts: missFacts, rank: RANK.fallback }] : []), ...plainDrafts];
}

/**
 * The traits a swap takes below a step the shown board reaches: traits with
 * steps of 2 or more units (a one-unit trait goes with its unit on any swap),
 * counted with the board's emblems (the swapped-in unit takes over the items
 * of the unit it replaces, emblem included). Empty when every step holds.
 */
export function droppedSteps(input: Pick<TipInput, "board" | "traits">, swap: { unit: TipUnit; replaces: TipUnit }): string[] {
  const board = uniqueUnits(input.board);
  const carried = board.find((u) => u.id === swap.replaces.id)?.emblemTraitIds ?? [];
  const incoming: TipUnit = { ...swap.unit, traitIds: [...new Set([...swap.unit.traitIds, ...carried])] };
  const after = [...board.filter((u) => u.id !== swap.replaces.id), incoming];
  const before = traitCounts(board);
  const now = traitCounts(after);
  return input.traits
    .filter((t) => (t.breakpoints[0] ?? 0) >= 2 && reachedAt(t.breakpoints, now.get(t.id) ?? 0) < reachedAt(t.breakpoints, before.get(t.id) ?? 0))
    .map((t) => t.id);
}

/**
 * Whether a sentence says a swap the right way round: a clause "<names> if you miss <out>" or "<names> can
 * replace <out>" whose names (one, or several joined by "or") include the swapped-in unit.
 */
export function swapWritten(text: string, inName: string, outName: string, phrase: "if you miss" | "can replace"): boolean {
  for (const m of text.matchAll(/(.*?)(if you miss|can replace) ([^,;.]+)/g)) {
    // A joined bullet ("Level to 9; play Rakan if you miss Taric") starts the clause after its last semicolon.
    const names = m[1].replace(/^.*;\s*/, "").replace(/^,?\s*([Pp]lay\s+)?/, "");
    if (m[2] === phrase && m[3].trim() === outName && names.split(/,\s*|\s+or\s+/).map((n) => n.trim()).includes(inName)) return true;
  }
  return false;
}

/** When a reroll board leaves its level (docs/rules/spending.md rule 3): its 3-stars done, or settling for 2-stars. */
const LEAVE_LEVEL = "Once the 3-stars are done or you settle for 2-stars";

/**
 * The Stage 5 line when the plan says nothing else there (docs/rules/spending.md
 * rule 6): spend the gold on a level toward the level guide's stage 5 level, or
 * on 2-stars of the board's upgrade targets, whichever makes the board stronger
 * now. The targets are the board's own: the carry unless the plan takes it to 3
 * stars, and the units of the board's highest cost no plan takes to 3 stars.
 * After a reroll board's leave line (`left`: the level it leaves to), it starts "Then" and
 * levels on from there.
 */
function stageFiveLine(input: TipInput, board: TipUnit[], carry: TipUnit, spaces: number, threeStarTargets: Map<string, number>, left: number | null): Draft {
  const threeStar = (u: TipUnit) => u.stars >= 3 || threeStarTargets.get(u.id) === 3;
  const top = Math.max(...board.filter((u) => !threeStar(u)).map((u) => u.cost), 0);
  const ups = uniqueUnits([...(threeStar(carry) ? [] : [carry]), ...board.filter((u) => u.cost === top && u.id !== carry.id && !threeStar(u)).sort(byCost)]).slice(0, 3);
  const stageFive = Object.entries(input.levelGuide ?? {}).find(([, rounds]) => rounds.some((r) => parseRound(r)?.[0] === 5))?.[0];
  const level = stageFive ? Number(stageFive) : undefined;
  const levelPart = level && level > (left ?? spaces) ? `level toward ${level}` : null;
  const line = (list: TipUnit[]) => {
    const upPart = list.length > 0 ? `2-star ${names(list)}` : "roll for upgrades";
    const text = levelPart ? `${cap(levelPart)} or ${upPart}, whichever makes the board stronger now.` : `Spend your gold: ${upPart} to make the board stronger now.`;
    return left ? `Then ${text[0].toLowerCase()}${text.slice(1)}` : text;
  };
  // As many targets as keep the bullet within the budget.
  let n = ups.length;
  while (n > 1 && wordCount(line(ups.slice(0, n))) > BUDGET.bulletWords) n--;
  return { text: line(ups.slice(0, n)), facts: unitFacts(ups.slice(0, n)), rank: RANK.core };
}

/** "At level 9 there's room for A too." for upgrades above the board's spaces. */
function extraLines(input: TipInput, spaces: number): Draft[] {
  const extras = input.upgrades.flatMap((u) => ("atLevel" in u && u.atLevel > spaces ? [u] : []));
  return [...new Set(extras.map((e) => e.atLevel))]
    .sort((a, b) => a - b)
    .map((level) => {
      const units = extras.filter((e) => e.atLevel === level).map((e) => e.unit);
      return {
        text: units.length > 1 ? `At level ${level} there's room for one more: ${names(units, "or")}.` : `At level ${level} there's room for ${units[0].name} too.`,
        facts: [{ kind: "level", level, is: "extra" } as TipFact, ...unitFacts(units)],
        rank: RANK.extra,
      };
    });
}

/**
 * Who holds items early, when both sources name holders: units both name;
 * otherwise the saved guide's holder (it is on the shown early board);
 * otherwise the notes' holders. Neither the carry nor the unit its damage
 * items go to (`itemsCarryId`) holds for itself.
 */
export function itemHolders(input: TipInput): TipUnit[] {
  const guide = uniqueUnits(input.early.filter((u) => u.holdsItems));
  const notes = input.notes?.holders ?? [];
  const both = guide.filter((u) => notes.some((n) => n.id === u.id));
  const chosen = both.length > 0 ? both : guide.length > 0 ? guide : notes;
  return chosen.filter((u) => u.id !== input.carryId && u.id !== input.itemsCarryId);
}

/** The stage block a round falls in. */
export function stageOfRound(round: string): StageKey {
  const r = parseRound(round);
  const stage = r ? r[0] : 5;
  return stage <= 2 ? "1-2" : stage === 3 ? "3" : stage === 4 ? "4" : "5+";
}

/** The levelling pattern a source style stands for, or null (a style with no pattern, like slow-roll or other). */
export function patternOf(style: StyleFacts | null): Pattern | null {
  if (style?.kind === "fast-level" && style.level) return "fast-8-9";
  if (style?.kind === "reroll" && style.carryCost) {
    const p = `reroll-${style.carryCost}` as Pattern;
    return PATTERNS.includes(p) ? p : null;
  }
  return null;
}

/**
 * Hand-entered stages with the usual timings added for every level below the
 * first one the notes give (a board's notes often start at level 7), each in
 * the stage its round falls in, ahead of that stage's own steps.
 */
export function fillTimings(stages: Record<StageKey, NoteStep[]>, timings: Timing[] | undefined): Record<StageKey, NoteStep[]> {
  if (!timings || timings.length === 0) return stages;
  const levels = STAGE_KEYS.flatMap((k) => stages[k] ?? []).flatMap((s) => (s.do === "level" ? [s.to] : []));
  const first = levels.length > 0 ? Math.min(...levels) : Infinity;
  const out = Object.fromEntries(STAGE_KEYS.map((k) => [k, [...(stages[k] ?? [])]])) as Record<StageKey, NoteStep[]>;
  const fills = timings.filter((t) => t.level < first);
  for (const key of STAGE_KEYS) {
    const here = fills.filter((t) => stageOfRound(t.at) === key).map((t): NoteStep => ({ do: "level", to: t.level, at: t.at }));
    // Stages 1-2 have no earlier levels to keep in order: their levels go after the opening advice, before any fallback.
    const at = key === "1-2" ? (i => (i < 0 ? out[key].length : i))(out[key].findIndex((s) => s.do === "fallback")) : 0;
    out[key] = [...out[key].slice(0, at), ...here, ...out[key].slice(at)];
  }
  return out;
}

/** The reroll carry cost whose plan has a window to find it (late in its rolling stage, docs/rules/spending.md rule 3); a 1-cost plan names none. */
const WINDOW_CARRY_COST = 2;

/** The lowest level a fast board does its big roll at (docs/rules/spending.md rule 2; `checkTips` holds every fast roll to it). */
export const BIG_ROLL_FROM = 8;

/**
 * The level a fast board's big roll for a unit of this cost belongs at: the
 * first of `levels` from `BIG_ROLL_FROM` whose shops show the cost in at
 * least `BOARD_WHEN.econMinShare` of 100 slots (patch 18.6: a 4-cost at 8, a
 * 5-cost at 9, since 5-cost boards reach 8 on pace and keep going to 9 before
 * their big roll). Null without shop odds or when no level shows it enough.
 */
export function bigRollLevel(input: Pick<TipInput, "shopOdds">, cost: number, levels: number[]): number | null {
  if (!input.shopOdds) return null;
  return [...levels].sort((a, b) => a - b).find((level) => level >= BIG_ROLL_FROM && (per100(input.shopOdds, level, cost) ?? 0) >= BOARD_WHEN.econMinShare) ?? null;
}

/**
 * A stage plan for a board with no hand-entered notes, built only from the
 * source guide's play style, the shown board and the usual timings for that
 * pattern: who holds items early; the levels at their usual rounds; on a
 * fast board, the big roll for each roll target at the level whose shops
 * show its cost (`bigRollLevel`: a 4-cost carry at 8, a 5-cost at 9); on a
 * reroll board, at its reroll level, for a 3-cost carry a roll for it at 2
 * stars and then a slow roll for the 3-star units (the levelling guide's
 * 3-cost plan), for a cheaper carry a slow roll from the start, and the
 * levels the rest of the board needs. The reroll's round is the levelling
 * guide's for that level (`rollAt`, data/levelling.json `reroll`: level 5
 * rolls around 3-1, though the timings reach level 5 at 2-5), else the round
 * the level is reached. Undefined when the style has no pattern, the pattern
 * has no timings, or a reroll level is unknown.
 */
export function derivedNotes(input: TipInput, timings: Partial<Record<Pattern, Timing[]>> | undefined, rollAt: Record<number, string> = {}): TipNotes | undefined {
  const style = input.style;
  const pattern = patternOf(style);
  const table = pattern ? timings?.[pattern] : undefined;
  const carry = input.board.find((u) => u.id === input.carryId);
  if (!pattern || !table || table.length === 0 || !carry || !style) return undefined;
  const board = uniqueUnits(input.board);
  const spaces = spacesOf(board);
  const stages: Record<StageKey, NoteStep[]> = { "1-2": [{ do: "holdItems" }], "3": [], "4": [], "5+": [] };
  const push = (round: string, step: NoteStep) => stages[stageOfRound(round)].push(step);
  if (pattern === "fast-8-9") {
    const levels = table.map((t) => t.level);
    const carryAt = bigRollLevel(input, carry.cost, levels) ?? style.level ?? Math.max(...levels);
    const top = Math.max(style.level ?? 0, spaces, carryAt);
    // Each target at the first level from the carry's roll whose shops show its cost, within the board's levels.
    const rollLevel = (u: TipUnit) => Math.min(top, Math.max(carryAt, bigRollLevel(input, u.cost, levels) ?? carryAt));
    const targets = rollTargets(input, carry);
    for (const t of table.filter((x) => x.level <= top)) {
      push(t.at, { do: "level", to: t.level, at: t.at });
      const here = targets.filter((u) => rollLevel(u) === t.level);
      if (here.length > 0) push(t.at, { do: "roll", level: t.level, at: t.at, for: here.map((u) => ({ unit: u.id, stars: u.stars >= 3 ? 3 : 1 })) });
    }
    return { pattern, derived: true, stages, holders: [], units: [] };
  }
  const stay = input.rollLevel;
  if (!stay || !table.some((t) => t.level === stay)) return undefined;
  const threeStars = board.filter((u) => u.stars >= 3).sort(byCost);
  for (const t of table.filter((x) => x.level <= Math.max(stay, spaces))) {
    push(t.at, { do: "level", to: t.level, at: t.at });
    if (t.level !== stay) continue;
    const at = rollAt[stay] && roundOrder(rollAt[stay], t.at) > 0 ? rollAt[stay] : t.at;
    const isCarry = carry.cost === style.carryCost;
    // A 3-cost carry is found at 2 stars first, then slow rolled; a 1- or 2-cost board slow rolls from the start (docs/rules/spending.md rule 3).
    if (isCarry && carry.cost >= FIND_TWO_STAR_FROM_COST) {
      push(at, { do: "roll", level: stay, at, for: [{ unit: carry.id, stars: 2 }] });
      if (threeStars.length > 0) push(at, { do: "roll", level: stay, slow: true, for: threeStars.map((u) => ({ unit: u.id, stars: 3 })) });
    } else {
      const slowFor = [...(isCarry && !threeStars.includes(carry) ? [{ unit: carry.id, stars: 2 }] : []), ...threeStars.map((u) => ({ unit: u.id, stars: 3 }))];
      if (slowFor.length > 0) push(at, { do: "roll", level: stay, at, slow: true, for: slowFor });
    }
  }
  return { pattern, derived: true, stages, holders: [], units: [] };
}

/**
 * What must stay said somewhere on a card: every unit of the shown board
 * (by name), the early units that leave, each 3-star unit and each wide unit.
 */
function requiredKeys(sentence: TipSentence, board: TipUnit[]): string[] {
  const keys: string[] = [];
  for (const f of sentence.facts) {
    if (f.kind === "unit" && board.some((u) => u.id === f.id)) keys.push(`unit:${f.id}`);
    if (f.kind === "leaves") keys.push("leaves");
    if (f.kind === "three-star") keys.push(`three:${f.id}`);
    if (f.kind === "slots") keys.push(`slots:${f.id}`);
  }
  return keys;
}

/** Words that open an instruction: lowercased when the bullet becomes the second half of a joined one (a unit's name never is). */
const OPENING_VERB = /^(Level|Add|Play|Then|Once|Slow|At|Roll|Swap|Look|Keep|Save|Buy|If|Aim)\b/;

/** "A." and "B." as one bullet, "A; b.", with the facts in order and the more protected rank. */
function joinBullets(a: Draft, b: Draft): Draft {
  const marked = b.text.startsWith(TERM_START) ? b.text.indexOf(TERM_MID) + 1 : 0;
  const rest = b.text.slice(marked);
  let second = OPENING_VERB.test(rest) ? b.text.slice(0, marked) + rest.charAt(0).toLowerCase() + rest.slice(1) : b.text;
  // "Level to 7 ...; then slow roll at level 7 for ...": the level is already said, so the slow roll drops it.
  const level = second.match(/slow roll\u0003? at level (\d+)/);
  if (level && new RegExp(`\\bto ${level[1]}\\b`).test(a.text)) second = second.replace(` at level ${level[1]}`, "");
  // "Level to 7 around 4-1, roll for 2-star X, then slow roll for 3-star ...": one move in steps reads as one sentence.
  const then = /^then\b/.test(second);
  const first = a.text.replace(/\.$/, "");
  return {
    text: then ? `${first.replace(" and roll for ", ", roll for ")}, ${second}` : `${first}; ${second}`,
    facts: [...a.facts, ...b.facts],
    clauses: [...clauseFacts(a), ...clauseFacts(b)],
    rank: Math.min(a.rank, b.rank),
    joined: [...(a.joined ?? [a]), ...(b.joined ?? [b])],
  };
}

/**
 * Joins neighbouring bullets of a block until it has at most `max` (owner,
 * 2026-11-16: two bullets a stage, related moves combined rather than
 * dropped). Only neighbours join, in order ("Then roll ..." stays after its
 * level), and only while the joined bullet is within `BUDGET.bulletHardWords`;
 * the shortest join goes first. A protected fill line (rank -1) is rebuilt by
 * its caller, so it joins nothing. What still does not fit is left to `trim`.
 */
function consolidate(block: Draft[], max: number) {
  const words = (d: Draft) => wordCount(splitTerms(d.text, new Set()).text);
  /** A bullet with no round, level or roll in it, and nothing after it that leans on it ("Then ..."): it may move up to join an earlier one. */
  const movable = (j: number) => block[j].facts.every((f) => MOVABLE_FACTS.has(f.kind)) && !/^Then\b/.test(block[j + 1]?.text ?? "");
  while (block.length > max) {
    let best = null as [number, number] | null;
    let bestWords = Infinity;
    // Neighbours first; a movable bullet joins a farther one only when no neighbours fit.
    for (const near of [true, false]) {
      for (let i = 0; i + 1 < block.length; i++) {
        for (let j = i + 1; j < (near ? i + 2 : block.length); j++) {
          if (block[i].rank < 0 || block[j].rank < 0 || (!near && (j === i + 1 || !movable(j)))) continue;
          const joined = joinBullets(block[i], block[j]);
          const n = words(joined);
          // One semicolon a bullet at most: "Add A; swap out B" joined to another move would read as a list of three.
          if ((joined.text.match(/;/g) ?? []).length > 1) continue;
          if (n <= BUDGET.bulletHardWords && n < bestWords) {
            best = [i, j];
            bestWords = n;
          }
        }
      }
      if (best) break;
    }
    if (!best) return;
    const [i, j] = best;
    const joined = joinBullets(block[i], block[j]);
    block.splice(j, 1);
    block.splice(i, 1, joined);
  }
}

/**
 * The card-wide word trim, on the bullets as written before any join (a joined
 * bullet takes its most protected part's rank, which would shield a minor part
 * beside a core one), then the blocks joined again.
 */
function trimCard(blocks: Draft[][], board: TipUnit[], absorb: boolean, words: number) {
  for (const block of blocks) block.splice(0, block.length, ...block.flatMap((d) => d.joined ?? [d]));
  trim(blocks, board, null, 0, absorb, words);
  for (const block of blocks) consolidate(block, BUDGET.bullets);
}

/** Facts that tie a bullet to no point in the stage order (units, 3-stars, swaps), so it can join an earlier bullet. */
const MOVABLE_FACTS = new Set<TipFact["kind"]>(["unit", "three-star", "swap", "cost", "leaves"]);

/**
 * Drops the least important bullets from `blocks[index]` until it has at
 * most `max`, or from the whole card while it is over `words` when
 * `index` is null. A bullet goes only when what it alone says is not
 * required, or is only board units' names and `absorb` is true (the
 * caller then names them in the fill line). Core bullets never go.
 */
function trim(blocks: Draft[][], board: TipUnit[], index: number | null, max: number, absorb: boolean, words = Infinity) {
  const total = () => blocks.flat().reduce((n, s) => n + wordCount(splitTerms(s.text, new Set()).text), 0);
  const over = () => (index === null ? total() > words : blocks[index].length > max);
  while (over()) {
    const pool = (index === null ? blocks.flatMap((b, bi) => b.map((s, si) => ({ s, bi, si }))) : blocks[index].map((s, si) => ({ s, bi: index, si }))).filter(
      (x) => x.s.rank > RANK.core,
    );
    pool.sort((a, b) => b.s.rank - a.s.rank || b.bi - a.bi || b.si - a.si);
    const pick = pool.find(({ s }) => {
      const others = blocks.flat().filter((o) => o !== s).flatMap((o) => requiredKeys(o, board));
      const lost = requiredKeys(s, board).filter((k) => !others.includes(k));
      return lost.every((k) => absorb && k.startsWith("unit:"));
    });
    if (!pick) return;
    blocks[pick.bi].splice(pick.si, 1);
  }
}

/**
 * Units a set of sentences names as units to play: a unit named only in a
 * swap ("Lux can replace Morgana") is not, since the player is never told
 * to add it; nor is the unit a holder waits for ("Karma holds items until
 * you find Zyra" adds Karma, not Zyra).
 */
export function namedUnits(sentences: TipSentence[]): Set<string> {
  const ids = new Set<string>();
  for (const s of sentences) {
    for (const facts of clauseFacts(s)) {
      const swapped = new Set(facts.flatMap((f) => (f.kind === "swap" ? [f.in, f.out] : [])));
      const holder = facts.find((f) => f.kind === "holds");
      for (const f of facts) if (f.kind === "unit" && !swapped.has(f.id) && (!holder || f.id === holder.id)) ids.add(f.id);
    }
  }
  return ids;
}

/** Builds the steps. Steps with nothing true to say are left out. */
export function playSteps(input: TipInput): PlayStep[] {
  const carry = input.board.find((u) => u.id === input.carryId);
  if (!carry) return [];
  if (input.notes) return stagedSteps(input, carry);
  const board = uniqueUnits(input.board);
  const boardIds = new Set(board.map((u) => u.id));
  const spaces = spacesOf(board);
  const threeStars = board.filter((u) => u.stars >= 3).sort(byCost);
  const targets = rollTargets(input, carry);
  const style = input.style;
  const plan = styleLine(input, carry, null);

  // Early: the guide's early units, who holds items.
  const early: Draft[] = [];
  const earlyUnits = uniqueUnits(input.early);
  const first = earlyLine(input);
  if (first) {
    early.push(first);
    const forUnit = itemsCarryOf(input, carry);
    const holder = input.early.find((u) => u.holdsItems && u.id !== carry.id && u.id !== forUnit.id);
    if (holder && !earlyUnits.some((u) => u.id === forUnit.id)) early.push(holderLine(holder, forUnit));
  }

  // Middle: the roll, then the rest of the board and the early units that leave, then 3-stars to keep buying.
  const middle: Draft[] = [];
  const said = new Set<string>();
  if (style?.kind === "fast-level" && style.level) {
    middle.push({
      text: `At level ${style.level}, roll for ${targets.length > 0 ? names(targets) : "upgrades"}.`,
      facts: [{ kind: "level", level: style.level, is: "style" }, ...unitFacts(targets)],
      rank: RANK.core,
    });
  } else if (threeStars.length > 0) {
    const levelUp = style?.kind === "reroll" && input.rollLevel !== null && spaces > input.rollLevel;
    // A reroll board slow rolls at its level (docs/rules/spending.md rule 3).
    const lead = style?.kind === "reroll" ? term(GLOSSARY_TERMS.slowRoll, "Slow roll") + " for" : style?.kind === "slow-roll" ? `Keep rolling for` : "Aim for";
    middle.push({
      text: `${lead} 3-star ${names(threeStars)}${levelUp ? `, then level up to ${spaces}` : ""}.`,
      facts: [...unitFacts(threeStars), ...threeStars.map((u): TipFact => ({ kind: "three-star", id: u.id })), ...(levelUp ? [{ kind: "level", level: spaces, is: "board" } as TipFact] : [])],
      rank: RANK.core,
    });
    threeStars.forEach((u) => said.add(u.id));
  }
  const keep = keepBuyingLine(threeStars.filter((u) => !said.has(u.id)));
  if (keep) middle.push(keep);

  // Late: the level the full board needs, what changes it, swaps, extra units.
  const late: Draft[] = [];
  const wide = board.find((u) => (u.slots ?? 1) > 1);
  if (wide) late.push(wideLine(wide, spaces));
  const levelSaid = !!wide || [plan, ...middle].some((s) => s.facts.some((f) => f.kind === "level" && f.level === spaces));
  if (!levelSaid) {
    const styleLevel = style?.kind === "fast-level" ? style.level : undefined;
    late.push({
      text: `${styleLevel !== undefined && spaces > styleLevel ? "Keep leveling" : "Level"} up to ${spaces} for the full board.`,
      facts: [{ kind: "level", level: spaces, is: "board" }],
      rank: RANK.core,
    });
  }
  late.push(...swapLines(input, new Set([...targets.map((u) => u.id), ...threeStars.map((u) => u.id)])), ...extraLines(input, spaces));

  // Trim, then name in Middle the board units nothing else names, with the early units that leave.
  const blocks = [early, middle, late];
  for (const bi of [0, 2]) {
    consolidate(blocks[bi], BUDGET.bullets);
    trim(blocks, board, bi, BUDGET.bullets, true);
  }
  const leaving = earlyUnits.filter((u) => !boardIds.has(u.id));
  for (let pass = 0; pass < 6; pass++) {
    for (let at = middle.findIndex((s) => s.rank === -1); at >= 0; at = middle.findIndex((s) => s.rank === -1)) middle.splice(at, 1);
    const named = namedUnits(blocks.flat());
    const fill = fillLines(board.filter((u) => !named.has(u.id)).sort(byCost), leaving);
    // The fill lines go after the roll, protected (rank -1) while the block is trimmed.
    middle.splice(Math.min(1, middle.length), 0, ...fill.map((f) => ({ ...f, rank: -1 })));
    consolidate(middle, BUDGET.bullets);
    if (middle.length <= BUDGET.bullets) break;
    const before = middle.length;
    trim(blocks, board, 1, middle.length - 1, true);
    if (middle.length === before) break;
  }
  middle.forEach((s) => s.rank === -1 && (s.rank = RANK.core));
  consolidate(middle, BUDGET.bullets);
  trimCard(blocks, board, true, BUDGET.cardWords - wordCount(splitTerms(plan.text, new Set()).text));

  return finish([
    { label: "Plan", sentences: [plan] },
    { label: "Early", sentences: early },
    { label: "Middle", sentences: middle },
    { label: "Late", sentences: late },
  ]);
}

/** Leaves out empty steps, turns glossary marks into parts (first use per card only) and joins each step's text. */
function finish(steps: { label: StepLabel; sentences: TipSentence[] }[]): PlayStep[] {
  const seen = new Set<string>();
  return steps
    .filter((s) => s.sentences.length > 0)
    .map((s) => {
      const sentences = s.sentences.map(({ text, facts, clauses }) => ({ ...splitTerms(text, seen), facts, ...(clauses ? { clauses } : {}) }));
      return { label: s.label, sentences, text: sentences.map((x) => x.text).join(" ") };
    });
}

/** A unit's star level as the shown board allows it: 3 when marked 3-star, otherwise up to 2 (2 stars is implied). */
export const shownStars = (unit: TipUnit | undefined) => (!unit ? 0 : unit.stars >= 3 ? 3 : 2);

/** Units a stage plan's steps name. */
function stepUnitIds(stages: Record<StageKey, NoteStep[]>): Set<string> {
  const ids = new Set<string>();
  for (const key of STAGE_KEYS) {
    for (const step of stages[key] ?? []) {
      if (step.do === "roll") step.for.forEach((t) => ids.add(t.unit));
      if (step.do === "trait") (step.for ?? []).forEach((id) => ids.add(id));
      if (step.do === "backup") [step.unit, step.for].forEach((id) => ids.add(id));
      if (step.do === "key") ids.add(step.unit);
      if (step.do === "play" || step.do === "add") step.units.forEach((id) => ids.add(id));
    }
  }
  return ids;
}

/**
 * The stage walk for a board with a stage plan: the Plan line, then Stages
 * 1-2, Stage 3, Stage 4 and Stage 5 and later. Each stage says the plan's
 * steps in order as short bullets (levels in one bullet; a level and a roll
 * at it in one; what to aim for; what to do if it goes badly), with the
 * guide's early units and item holder in Stages 1-2, the rest of the board
 * and the early units that leave in Stage 4, and its 5-costs, wide units,
 * swaps and extra units in Stage 5. A block keeps at most `BUDGET.bullets`,
 * dropping the least important first. Every sentence carries its facts for
 * `checkTips`.
 */
function stagedSteps(input: TipInput, carry: TipUnit): PlayStep[] {
  const notes = input.notes!;
  const board = uniqueUnits(input.board);
  const boardIds = new Set(board.map((u) => u.id));
  const spaces = spacesOf(board);
  const threeStars = board.filter((u) => u.stars >= 3).sort(byCost);
  const pool = uniqueUnits([
    ...input.board,
    ...input.early,
    ...notes.holders,
    ...input.upgrades.flatMap((u) => ("replaces" in u ? [u.unit, u.replaces] : [u.unit])),
    ...notes.units,
  ]);
  const unitOf = (id: string): TipUnit => pool.find((u) => u.id === id) ?? { id, name: id, cost: 0, stars: 1, traitIds: [] };
  const fast = notes.pattern === "fast-8-9";
  const plan = styleLine(input, carry, notes.pattern);
  const earlyUnits = uniqueUnits(input.early);
  const earlyIds = new Set(earlyUnits.map((u) => u.id));
  const stepIds = stepUnitIds(notes.stages);
  /** A fast board's 5-costs nothing else names: added in Stage 5. */
  const late = fast ? board.filter((u) => u.cost >= 5 && !earlyIds.has(u.id) && !stepIds.has(u.id)).sort(byCost) : [];
  const wide = board.find((u) => (u.slots ?? 1) > 1);
  let lateSaid = false;
  let wideSaid = false;
  let rollDownSaid = false;
  /** Units the player is sent looking for at a star level. */
  const targets = new Map<string, number>();
  const blocks: Draft[][] = STAGE_KEYS.map(() => []);
  const first = earlyLine(input);
  if (first) blocks[0].push(first);
  const holdsFor = itemsCarryOf(input, carry);
  const holder = input.early.some((u) => u.id === holdsFor.id) ? undefined : itemHolders(input)[0];

  /** "for 2-star A and B" / "for 3-star A, then 2-star B" / "for A". */
  const targetWords = (step: Extract<NoteStep, { do: "roll" }>, units: TipUnit[], extra: TipUnit[] = []) => {
    const stars = step.for.map((t) => t.stars);
    const starred = (u: TipUnit, s: number) => (s > 1 ? `${s}-star ${u.name}` : u.name);
    if (step.ordered && units.length > 1) return `for ${units.map((u, i) => starred(u, stars[i])).join(", then ")}`;
    if (stars.every((s) => s === stars[0])) return `for ${stars[0] > 1 ? `${stars[0]}-star ` : ""}${names([...units, ...extra])}`;
    return `for ${listWords(units.map((u, i) => starred(u, stars[i])))}`;
  };
  /** Units a roll has looked for so far. */
  const rolled = new Set<string>();
  /** The 3-star targets of the latest roll that had any (a reroll board's `afterThreeStars` level waits for them). */
  let lastThreeStars: TipUnit[] = [];
  const rollFacts = (step: Extract<NoteStep, { do: "roll" }>, stage: StageKey, units: TipUnit[], withRoll = true): TipFact[] => {
    units.forEach((u, i) => targets.set(u.id, step.for[i].stars));
    units.forEach((u) => rolled.add(u.id));
    const three = units.filter((_, i) => step.for[i].stars === 3);
    if (three.length > 0) lastThreeStars = three;
    return [
      ...(withRoll ? [{ kind: "roll", level: step.level, stage, ...(step.at ? { round: step.at } : {}) } as TipFact] : []),
      ...unitFacts(units),
      ...step.for.map((t): TipFact => ({ kind: "target", id: t.unit, stars: t.stars })),
      ...step.for.filter((t) => t.stars === 3).map((t): TipFact => ({ kind: "three-star", id: t.unit })),
    ];
  };

  /** A level's round, as the rule of thumb it is ("around 3-2", docs/rules/spending.md rule 2). */
  const around = (round?: string) => (round ? ` around ${round}` : "");
  /**
   * Level 9 on a fast board whose big roll at 8 was for its carry: worth it once that roll is done (docs/rules/spending.md
   * rules 2 and 6, a 4-cost board levels to 9 when its units are 2-star).
   */
  const once = (to: number) => (fast && to > BIG_ROLL_FROM && rolled.has(carry.id) ? ` once ${carry.name} is 2-star` : "");

  STAGE_KEYS.forEach((stage, bi) => {
    const out = blocks[bi];
    const steps = notes.stages[stage] ?? [];
    const timing = (level: number, round?: string): TipFact => ({ kind: "timing", level, stage, ...(round ? { round } : {}) });
    const used = new Set<number>();
    let lastWasRoll = false;
    for (let i = 0; i < steps.length; i++) {
      if (used.has(i)) continue;
      const step = steps[i];
      const next = steps[i + 1];
      let roll = false;

      if (step.do === "streak") {
        // The beginner default is the strongest board, never a planned streak (docs/rules/spending.md rule 5).
        out.push({ text: `Play your strongest board to build a ${term(GLOSSARY_TERMS.streak, "win streak")}.`, facts: [{ kind: "streak" }], rank: RANK.extra });
      } else if (step.do === "holdItems") {
        if (holder) out.push(holderLine(holder, holdsFor));
      } else if (step.do === "fallback") {
        // Leaving the plan depends on health, not on losing alone (docs/rules/spending.md rules 5 and 7). Low health
        // stops the saving and stabilizes (rule 7): another board's save would cost the same fights, and a 2-star
        // carry before the plan's own roll for it is no baseline (owner, 2026-11-14).
        const shaky = step.if === "shaky";
        const when = shaky ? `If your health is low${step.by ? ` at ${step.by}` : ""}` : `If your early items don't suit ${carry.name}`;
        const then = shaky ? "stop saving and stabilize" : step.then === "other-board" ? "play another board" : "play a 4-cost carry instead";
        out.push({
          text: `${when}, ${then}.`,
          facts: [...(step.if === "items-missing" ? [{ kind: "unit", id: carry.id } as TipFact] : []), { kind: "fallback", stage, ...(step.by ? { round: step.by } : {}) }],
          // Missing items repeat the "Play this when" box; a losing carry by a round is this board's own decision.
          rank: step.if === "items-missing" ? RANK.extra : RANK.fallback,
        });
      } else if (step.do === "trait") {
        const t = input.traits.find((x) => x.id === step.trait);
        const tName = t?.name ?? step.trait;
        const helps = (step.for ?? []).map(unitOf);
        const goal: TipFact = { kind: "goal", traitId: step.trait, count: step.count, ...(step.why === "shops" ? { shops: true as const } : {}) };
        const like = helps.length > 0 && helps.every((u) => u.traitIds.includes(step.trait)) ? `, like ${names(helps)}` : helps.length > 0 ? `, which helps you find ${names(helps)}` : "";
        out.push({
          text: step.why === "shops" ? `Aim for ${step.count} ${tName}: shops then offer more ${tName} units${like}.` : `Aim for ${step.count} ${tName}.`,
          facts: [goal, ...unitFacts(step.why === "shops" ? helps : [])],
          rank: RANK.aim,
        });
      } else if (step.do === "level") {
        // A wide unit explains the level the full board needs, on the step that reaches it. The carry's 2-star
        // still comes first (docs/rules/spending.md rule 6): with both, the round gives way if the bullet runs long.
        const widePrefix = wide && !wideSaid && step.to === spaces ? `${wide.name} takes ${wide.slots} spaces, so level` : null;
        const roundDropped = !!widePrefix && !!once(step.to) && wordCount(`${widePrefix} to ${step.to}${around(step.at)}${once(step.to)}.`) > BUDGET.bulletWords;
        const at = `${roundDropped ? "" : around(step.at)}${once(step.to)}`;
        const wideFacts: TipFact[] = widePrefix && wide ? [{ kind: "unit", id: wide.id }, { kind: "slots", id: wide.id, slots: wide.slots ?? 1 }] : [];
        if (widePrefix) wideSaid = true;
        const lead = widePrefix ?? "Level";
        // Stage 5's level names the last 5-costs: in the roll it is followed by, or as units to add.
        const lateHere = stage === "5+" && !lateSaid && late.length > 0;
        if (step.afterThreeStars && lastThreeStars.length > 0) {
          // Rule 3's exit: the level waits for the roll's 3-stars (or settling for 2-stars), not for a round.
          out.push({ text: `Level to ${step.to} once ${names(lastThreeStars)} are 3-star or you settle.`, facts: [...unitFacts(lastThreeStars), timing(step.to)], rank: RANK.core });
        } else if (next?.do === "roll" && next.level === step.to && (!next.at || next.at === step.at) && !next.slow) {
          const units = next.for.map((t) => unitOf(t.unit));
          const plainTargets = next.for.every((t) => t.stars <= 1) && !next.ordered;
          const extra = lateHere && plainTargets ? late : [];
          if (extra.length > 0) lateSaid = true;
          const skip = steps[i + 2]?.do === "skipLuxury";
          const rollText = `roll ${targetWords(next, units, extra)}${skip ? " first" : ""}`;
          const facts = [...wideFacts, timing(step.to, roundDropped ? undefined : step.at), ...rollFacts(roundDropped ? { ...next, at: undefined } : next, stage, units), ...unitFacts(extra), ...(skip ? [{ kind: "skip", stage } as TipFact] : [])];
          // A wide unit's reason, or a roll list too long for one bullet, puts the level and the roll in two.
          const together = `${lead} to ${step.to}${at} and ${rollText}.`;
          if (widePrefix || wordCount(together) > BUDGET.bulletWords) {
            out.push({ text: `${lead} to ${step.to}${at}.`, facts: [...wideFacts, timing(step.to, roundDropped ? undefined : step.at)], rank: RANK.core });
            out.push({ text: `Then ${rollText}.`, facts: facts.slice(wideFacts.length + 1), rank: RANK.core });
          } else out.push({ text: together, facts, rank: RANK.core });
          i += skip ? 2 : 1;
          roll = true;
        } else if (!step.at && next?.do === "trait" && !next.why) {
          // Level, then a trait the extra space allows: name the units that give the count.
          const t = input.traits.find((x) => x.id === next.trait);
          const leaving = !fast && threeStars.length > 0 && stage === "5+";
          const carries = (u: TipUnit) => u.traitIds.includes(next.trait);
          const named = new Set(blocks.flat().flatMap((s) => s.facts.flatMap((f) => (f.kind === "unit" ? [f.id] : []))));
          const onBoard = board.filter(carries);
          const counted = onBoard.filter((u) => named.has(u.id) || u.stars >= 3);
          const fresh = onBoard.filter((u) => !counted.includes(u)).slice(0, Math.max(0, next.count - (traitCounts(counted).get(next.trait) ?? 0)));
          const short = Math.max(0, next.count - (traitCounts([...counted, ...fresh]).get(next.trait) ?? 0));
          const back = earlyUnits.filter((u) => carries(u) && !boardIds.has(u.id)).slice(0, short);
          const addWords = [...(fresh.length > 0 ? [`add ${names(fresh)}`] : []), ...(back.length > 0 ? [`bring ${names(back)} back`] : [])];
          const goal: TipFact = { kind: "goal", traitId: next.trait, count: next.count };
          const traitWords = `${next.count} ${t?.name ?? next.trait}`;
          // A reroll board leaving its level says when (rule 3) in a sentence of its own, then what the level adds.
          if (leaving) out.push({ text: `${LEAVE_LEVEL}, level to ${step.to}.`, facts: [...wideFacts, timing(step.to)], rank: RANK.core });
          out.push({
            text: leaving
              ? addWords.length > 0
                ? `${cap(listWords(addWords))} for ${traitWords}.`
                : `Aim for ${traitWords}.`
              : `${lead} to ${step.to}${addWords.length > 0 ? ` and ${listWords(addWords)}` : ""} for ${traitWords}.`,
            facts: [...(leaving ? [] : [...wideFacts, timing(step.to)]), goal, ...unitFacts([...fresh, ...back])],
            rank: RANK.core,
          });
          i++;
        } else if (step.ifWinning) {
          out.push({ text: `If you're winning, level to ${step.to}${at}.`, facts: [timing(step.to, roundDropped ? undefined : step.at)], rank: RANK.core });
        } else {
          // Plain levels in this stage in one bullet, even across a goal or a save between them.
          const run = [step];
          /** A roll at the run's last level, said in the same bullet when it fits ("Level to 4 around 2-1, 5 around 2-5 and roll for 3-star Krug."). */
          let runRoll: { step: Extract<NoteStep, { do: "roll" }>; at: number } | null = null;
          if (!widePrefix) {
            for (let j = i + 1; j < steps.length; j++) {
              const peek = steps[j];
              if (peek.do !== "level") {
                if (peek.do === "trait" || peek.do === "save" || peek.do === "streak") continue;
                break;
              }
              const after = steps[j + 1];
              if (peek.ifWinning || !peek.at || (wide && !wideSaid && peek.to === spaces)) break;
              if (after?.do === "roll" && after.level === peek.to) {
                if (!after.slow && (!after.at || after.at === peek.at) && steps[j + 2]?.do !== "skipLuxury" && !(stage === "5+" && !lateSaid && late.length > 0)) {
                  const levels = [...run, peek].map((r, k) => `${k === 0 ? `${lead} to ` : ""}${r.to}${around(r.at)}${once(r.to)}`).join(", ");
                  const units = after.for.map((t) => unitOf(t.unit));
                  if (wordCount(`${levels} and roll ${targetWords(after, units)}.`) <= BUDGET.bulletWords) {
                    run.push(peek);
                    used.add(j);
                    used.add(j + 1);
                    runRoll = { step: after, at: j + 1 };
                  }
                }
                break;
              }
              run.push(peek);
              used.add(j);
            }
          }
          const words = run.map((r, j) => (j === 0 ? `${lead} to ${r.to}${at}` : `${r.to}${around(r.at)}${once(r.to)}`));
          const extra = lateHere && !runRoll ? late : [];
          if (extra.length > 0) lateSaid = true;
          if (runRoll) {
            const units = runRoll.step.for.map((t) => unitOf(t.unit));
            out.push({
              text: `${words.join(", ")} and roll ${targetWords(runRoll.step, units)}.`,
              facts: [...run.map((r, j) => timing(r.to, j === 0 && roundDropped ? undefined : r.at)), ...rollFacts(runRoll.step, stage, units)],
              rank: RANK.core,
            });
            roll = true;
          } else {
            const added = extra.length > 0 ? ` and add ${names(extra)} when you find ${them(extra)}` : "";
            // Over the bullet's word budget, the units to add get a bullet of their own.
            if (added && wordCount(`${words.join(", ")}${added}.`) > BUDGET.bulletWords) {
              out.push({ text: `${words.join(", ")}.`, facts: [...wideFacts, ...run.map((r, j) => timing(r.to, j === 0 && roundDropped ? undefined : r.at))], rank: RANK.core });
              out.push({ text: `Add ${names(extra)} when you find ${them(extra)}.`, facts: unitFacts(extra), rank: RANK.core });
            } else
              out.push({
                text: `${words.join(", ")}${added}.`,
                facts: [...wideFacts, ...run.map((r, j) => timing(r.to, j === 0 && roundDropped ? undefined : r.at)), ...unitFacts(extra)],
                rank: RANK.core,
              });
          }
        }
      } else if (step.do === "roll") {
        const units = step.for.map((t) => unitOf(t.unit));
        const skip = next?.do === "skipLuxury";
        if (skip) i++;
        const tail = skip ? " first" : "";
        if (step.slow) {
          // "Then" joins it to the roll before, unless that would run over the bullet's word budget. A round the
          // bullet before does not say is written here ("Slow roll at level 5 from 3-1 for ...").
          const from = step.at && !(out[out.length - 1]?.text ?? "").includes(step.at) ? ` from ${step.at}` : "";
          const rest = ` at level ${step.level}${from} ${targetWords(step, units)}${tail}.`;
          const then = lastWasRoll && wordCount(`Then slow roll${rest}`) <= BUDGET.bulletWords;
          const facts = [...rollFacts(step, stage, units), ...(skip ? [{ kind: "skip", stage } as TipFact] : [])];
          if (wordCount(`Slow roll${rest}`) > BUDGET.bulletWords) {
            // Too long for one bullet: where to slow roll, then what for.
            out.push({ text: `${term(GLOSSARY_TERMS.slowRoll, "Slow roll")} at level ${step.level}${from}.`, facts: facts.slice(0, 1), rank: RANK.core });
            out.push({ text: `Look ${targetWords(step, units)}${tail}.`, facts: facts.slice(1), rank: RANK.core });
          } else
            out.push({
              text: `${then ? `Then ${term(GLOSSARY_TERMS.slowRoll, "slow roll")}` : term(GLOSSARY_TERMS.slowRoll, "Slow roll")}${rest}`,
              facts,
              rank: RANK.core,
            });
          // A 1- or 2-cost board slow rolls from the start: when to roll down instead, said once (docs/rules/spending.md rule 3).
          if (!fast && !rollDownSaid && carry.cost < FIND_TWO_STAR_FROM_COST) {
            rollDownSaid = true;
            const r = step.at ? parseRound(step.at) : null;
            const window = carry.cost === WINDOW_CARRY_COST && r ? `, or ${carry.name} isn't 2-star late in stage ${r[0]}` : "";
            // The 2-star is a goal of this stage: the example board keeps the carry 1-star until the stage is done (./examples).
            const facts: TipFact[] = window ? [{ kind: "unit", id: carry.id }, { kind: "target", id: carry.id, stars: 2 }] : [];
            out.push({ text: `${term(GLOSSARY_TERMS.rollDown, "Roll down")} if health gets low${window}.`, facts, rank: RANK.core });
          }
        } else {
          out.push({
            text: `Roll at level ${step.level}${around(step.at)} ${targetWords(step, units)}${tail}.`,
            facts: [...rollFacts(step, stage, units), ...(skip ? [{ kind: "skip", stage } as TipFact] : [])],
            rank: RANK.core,
          });
        }
        roll = true;
      } else if (step.do === "save") {
        const stageWords = STAGE_KEYS.includes(step.for as StageKey);
        out.push({
          text: stageWords ? `Save gold toward 50 for stage ${step.for}.` : `Keep your health up and save gold for the ${step.for} roll.`,
          facts: [{ kind: "save", for: step.for }],
          rank: RANK.extra,
        });
      } else if (step.do === "backup") {
        const unit = unitOf(step.unit);
        const missed = unitOf(step.for);
        out.push({
          text: `If ${missed.name} misses ${targets.get(missed.id) ?? 3} stars, a ${step.stars}-star ${unit.name} can do the damage instead.`,
          facts: [...unitFacts([missed, unit]), { kind: "backup", id: unit.id, for: missed.id, stars: step.stars }],
          rank: RANK.fallback,
        });
      } else if (step.do === "skipLuxury") {
        out.push({ text: "Keep other buys small until that roll is done.", facts: [{ kind: "skip", stage }], rank: RANK.extra });
      } else if (step.do === "key") {
        const unit = unitOf(step.unit);
        targets.set(unit.id, step.stars);
        out.push({
          text: `Buy every ${unit.name}: at ${step.stars} stars it carries while you level.`,
          facts: [{ kind: "unit", id: unit.id }, { kind: "target", id: unit.id, stars: step.stars }],
          rank: RANK.aim,
        });
      } else if (step.do === "play") {
        const units = step.units.map(unitOf);
        out.push({ text: `Add ${names(units)}.`, facts: unitFacts(units), rank: RANK.core });
      } else if (step.do === "add") {
        const units = step.units.map(unitOf);
        out.push({ text: `At level ${step.atLevel}, add ${names(units)}.`, facts: [{ kind: "room", level: step.atLevel }, ...unitFacts(units)], rank: RANK.aim });
      }
      lastWasRoll = roll;
    }
  });

  // Stage 4: 3-star units no roll looked for.
  const keep = keepBuyingLine(threeStars.filter((u) => targets.get(u.id) !== 3));
  if (keep) blocks[2].push(keep);

  // Stage 5: what no step said (5-costs, a wide unit, the board's level), then swaps and extra units.
  const five = blocks[3];
  if (late.length > 0 && !lateSaid) five.push({ text: `Add ${names(late)} when you find ${them(late)}.`, facts: unitFacts(late), rank: RANK.core });
  if (wide && !wideSaid) five.push(wideLine(wide, spaces));
  const allFacts = blocks.flat().flatMap((s) => s.facts);
  const levelSaid = !!wide || allFacts.some((f) => (f.kind === "timing" || f.kind === "room") && f.level >= spaces);
  // A reroll board levels again once its 3-stars are done (docs/rules/spending.md rule 3, leaving the level).
  if (!levelSaid) {
    const text = !fast && threeStars.length > 0 ? `${LEAVE_LEVEL}, level to ${spaces}.` : `Keep leveling up to ${spaces} for the full board.`;
    five.push({ text, facts: [{ kind: "level", level: spaces, is: "board" }], rank: RANK.core });
  }
  // A reroll board whose full board fits its rolling level says when it levels on (rule 3), unless a step
  // already takes it past that level (the plan's own rounds).
  const stay = Math.max(spaces, input.rollLevel ?? 0);
  const leave: Draft | null =
    levelSaid && !fast && input.style?.kind === "reroll" && threeStars.length > 0 && stay < 9 && !allFacts.some((f) => f.kind === "timing" && f.level > (input.rollLevel ?? 0))
      ? { text: `${LEAVE_LEVEL}, level to ${stay + 1}.`, facts: [{ kind: "timing", level: stay + 1, stage: "5+" }], rank: RANK.core }
      : null;
  if (leave) five.push(leave);
  // A swap for a unit the player was sent looking for (a roll target or a 5-cost to add) is a fallback.
  const searched = new Set([...rollTargets(input, carry).map((u) => u.id), ...targets.keys(), ...late.map((u) => u.id)]);
  five.push(...swapLines(input, searched), ...extraLines(input, spaces));

  // Trim the other stages, then fill Stage 4 with the board units nothing names and the early units that leave.
  for (const bi of [0, 1, 3]) {
    consolidate(blocks[bi], BUDGET.bullets);
    trim(blocks, board, bi, BUDGET.bullets, true);
  }
  const leaving = earlyUnits.filter((u) => !boardIds.has(u.id));
  const s4 = blocks[2];
  for (let pass = 0; pass < 6; pass++) {
    for (let at = s4.findIndex((s) => s.rank === -1); at >= 0; at = s4.findIndex((s) => s.rank === -1)) s4.splice(at, 1);
    const named = namedUnits(blocks.flat());
    s4.push(...fillLines(board.filter((u) => !named.has(u.id)).sort(byCost), leaving).map((f) => ({ ...f, rank: -1 })));
    consolidate(s4, BUDGET.bullets);
    if (s4.length <= BUDGET.bullets) break;
    const before = s4.length;
    // The fill line is protected (rank -1); drop the least important other bullet, then rebuild the fill.
    trim(blocks, board, 2, s4.length - 1, true);
    if (s4.length === before) break;
  }
  s4.forEach((s) => s.rank === -1 && (s.rank = RANK.core));
  consolidate(s4, BUDGET.bullets);
  // Every board says something for stage 5 (docs/rules/spending.md rule 6): with nothing else to say, spend on
  // whichever makes the board stronger now, a level toward the guide's stage 5 level or its real upgrades. Added
  // after the Stage 4 fill, so the units it names are still added in Stage 4.
  if (blocks[3].length === 0 || (leave && blocks[3].length === 1 && blocks[3][0] === leave)) {
    blocks[3].push(stageFiveLine(input, board, carry, spaces, targets, leave ? stay + 1 : null));
  }
  trimCard(blocks, board, false, BUDGET.cardWords - wordCount(splitTerms(plan.text, new Set()).text));

  return finish([{ label: "Plan", sentences: [plan] }, ...STAGE_KEYS.map((k, bi) => ({ label: STAGE_LABELS[k], sentences: blocks[bi] }))]);
}

/**
 * The highest count of a trait that a choice of the given units reaches in
 * `spaces` team spaces (counting wide units and trait bonuses), leaving out
 * 5-cost units unless `fives`.
 */
export function bestTraitCount(units: TipUnit[], traitId: string, spaces: number, fives: boolean): number {
  const pool = uniqueUnits(units).filter((u) => (fives || u.cost < 5) && (u.traitIds.includes(traitId) || (u.bonus?.[traitId] ?? 0) > 0));
  let best = 0;
  const walk = (i: number, room: number, count: number) => {
    best = Math.max(best, count);
    if (i >= pool.length) return;
    const u = pool[i];
    const size = u.slots ?? 1;
    if (size <= room) walk(i + 1, room - size, count + (u.traitIds.includes(traitId) ? 1 : 0) + (u.bonus?.[traitId] ?? 0));
    walk(i + 1, room, count);
  };
  walk(0, spaces, 0);
  return best;
}

/** A fact's identity, for "no fact said twice". */
export function factKey(f: TipFact): string {
  if (f.kind === "trait") return `trait:${f.id}:${f.reaches}`;
  if (f.kind === "level") return `${f.is === "extra" ? "extra" : "level"}:${f.level}`;
  if (f.kind === "timing") return `timing:${f.level}:${f.round ?? ""}`;
  if (f.kind === "roll") return `roll:${f.level}:${f.round ?? ""}`;
  if (f.kind === "goal") return `goal:${f.traitId}:${f.count}`;
  if (f.kind === "fallback" || f.kind === "skip") return `${f.kind}:${f.stage}`;
  return JSON.stringify(f);
}

/**
 * Checks a set of steps against the facts they were built from. Returns
 * every problem found (empty when all is well):
 * - the budget: the Plan line at most `BUDGET.styleWords` words; at most
 *   `BUDGET.bullets` bullets a block; each bullet one sentence of at most
 *   `BUDGET.bulletHardWords` words; the whole card at most `BUDGET.cardWords`;
 * - nothing on the board went unread (`unread`: an emblem, slot or team
 *   size effect the tips could not count);
 * - each named unit is on the shown board, the early board or an upgrade,
 *   and its name appears in the sentence; every unit of the shown board is
 *   named somewhere, and so is every early unit that leaves it;
 * - each cost claim matches the unit's cost;
 * - each trait claim equals the breakpoint the early units or the board
 *   reach (counting extra slots, trait bonuses and emblems), and the trait's
 *   name appears in the sentence;
 * - level claims: the style's level, the reroll level, the team spaces the
 *   board fills (not its unit count), or an upgrade level above that; a
 *   reroll board only says "level up" when the board needs more spaces than
 *   its reroll level; a unit taking more than one space is explained;
 * - the item holder is a unit the source marks as holding items;
 * - each swap goes the source's way (the outgoing unit is on the board, the
 *   incoming one is not), is written incoming-first, and a swap that removes
 *   a unit the card sends the player looking for is written as a fallback;
 * - an emblem claim matches the counts with and without it;
 * - 3-star claims match units that are 3-star on the board, and every
 *   3-star unit is mentioned somewhere;
 * - shop odds and copies match the set's odds and the rules;
 * - no sentence and no fact is stated twice on one card;
 * - no item words, no rank talk, no unsupported timing.
 * With a stage plan (the stage walk), also:
 * - the plan's pattern matches the guide's play style (a fast board is not a
 *   reroll board, a reroll board's cost matches);
 * - stages come in order; a unit named in a stage is on the early board, the
 *   full board, an upgrade, or one of the notes' item holders;
 * - levels are 1 to 10 and never go down; rounds are "stage-round", sit in
 *   their stage and never go back; a roll happens at the level reached by
 *   then, at 8 or more on a fast board and 7 or less on a reroll board;
 * - roll targets are on the full board, at no more stars than it shows
 *   (unmarked units count as 2 stars, the implied upgrade);
 * - a trait goal is a breakpoint the set's units can reach, the units the
 *   card names (board, early board, upgrades) reach it in the spaces of the
 *   level reached by then (5-costs only from Stage 5), and "shops offer
 *   more" only where that step's game text is about the shop;
 * - a fast board's level rounds are rounds the cheat sheet's level guide
 *   gives for that level;
 * - a save is followed by a roll at that round or stage; a backup covers a
 *   roll target with a unit on the board; "first" (no other upgrades)
 *   follows a roll; room for a unit is within the board's spaces.
 */
export function checkTips(input: TipInput, steps: PlayStep[]): string[] {
  const problems: string[] = [];
  for (const what of input.unread ?? []) problems.push(`could not read ${what}; the level or trait counts may be wrong`);
  const notes = input.notes;
  const all = [
    ...input.board,
    ...input.early,
    ...input.upgrades.flatMap((u) => ("replaces" in u ? [u.unit, u.replaces] : [u.unit])),
    ...(notes?.holders ?? []),
  ];
  const unit = (id: string) => all.find((u) => u.id === id);
  const board = uniqueUnits(input.board);
  const boardIds = new Set(board.map((u) => u.id));
  const spaces = spacesOf(board);
  const carry = board.find((u) => u.id === input.carryId);
  const planFacts = steps.filter((s) => s.label === "Plan").flatMap((s) => s.sentences.flatMap((x) => x.facts));
  const everyFact = steps.flatMap((st) => st.sentences.flatMap((s) => s.facts));
  const searched = new Set([
    ...(carry ? rollTargets(input, carry).map((u) => u.id) : []),
    ...planFacts.flatMap((f) => (f.kind === "three-star" ? [f.id] : [])),
    ...everyFact.flatMap((f) => (f.kind === "target" ? [f.id] : [])),
  ]);
  const fast = input.style?.kind === "fast-level" || notes?.pattern === "fast-8-9";

  // The budget.
  const unitNames = [...new Set(all.map((u) => u.name))].sort((a, b) => b.length - a.length);
  let cardWords = 0;
  for (const step of steps) {
    const words = step.sentences.reduce((n, s) => n + wordCount(s.text), 0);
    cardWords += words;
    if (step.label === "Plan") {
      if (words > BUDGET.styleWords) problems.push(`Plan: ${words} words, over ${BUDGET.styleWords}`);
      continue;
    }
    if (step.sentences.length > BUDGET.bullets) problems.push(`${step.label}: ${step.sentences.length} bullets, over ${BUDGET.bullets}`);
    for (const s of step.sentences) {
      const n = wordCount(s.text);
      if (n > BUDGET.bulletHardWords) problems.push(`${step.label}: ${n} words in "${s.text}", over ${BUDGET.bulletHardWords}`);
      const bare = unitNames.reduce((t, name) => t.split(name).join("X"), s.text);
      if (/[.?]\s+\S/.test(bare)) problems.push(`${step.label}: more than one sentence in "${s.text}"`);
    }
  }
  if (cardWords > BUDGET.cardWords) problems.push(`the card has ${cardWords} words, over ${BUDGET.cardWords}`);

  if (notes) {
    const style = input.style;
    if (style?.kind === "fast-level" && notes.pattern !== "fast-8-9") problems.push(`the notes' pattern ${notes.pattern} contradicts the Plan's fast-level style`);
    if (style?.kind === "reroll" && notes.pattern === "fast-8-9") problems.push("the notes' fast-8-9 pattern contradicts the Plan's reroll style");
    if (style?.kind === "reroll" && style.carryCost && notes.pattern !== `reroll-${style.carryCost}`) problems.push(`the notes' pattern ${notes.pattern} is not a ${style.carryCost}-cost reroll`);
    const order = steps.map((s) => STAGE_OF_LABEL.get(s.label)).filter((k): k is StageKey => k !== undefined);
    if (order.some((k, i) => i > 0 && STAGE_KEYS.indexOf(k) <= STAGE_KEYS.indexOf(order[i - 1]))) problems.push("stages are out of order");
    if (steps.some((s) => s.label === "Early" || s.label === "Middle" || s.label === "Late")) problems.push("a board with notes mixes Early/Middle/Late steps into the stage walk");
  }
  /** Stage-walk state: the level reached so far, the last round said, targets and rolls so far. */
  let reached = 0;
  let lastRound = "";
  const targetsSoFar = new Set<string>();
  const rollsSoFar: { round?: string; stage: StageKey }[] = [];
  const saves: { for: string; label: string }[] = [];
  const seenText = new Set<string>();
  const seenFacts = new Set<string>();
  const named = new Set<string>();

  for (const step of steps) {
    step.sentences.forEach((s, si) => {
      if (seenText.has(s.text)) problems.push(`${step.label}: repeated sentence "${s.text}"`);
      seenText.add(s.text);
      if (/\b(put|equip|slam)\b|\brank|\bmmr\b|\belo\b|\bclimb|\blater on\b|\bstart the game with\b|!/i.test(s.text)) problems.push(`${step.label}: banned wording in "${s.text}"`);
      const hasSlots = s.facts.some((f) => f.kind === "slots");
      /** This sentence and the one before it in the block ("Level to 9 around 5-2." then "Then roll for ..."). */
      const nearby = `${step.sentences[si - 1]?.text ?? ""} ${s.text}`;

      for (const f of s.facts) {
        if (f.kind === "unit") {
          const u = unit(f.id);
          named.add(f.id);
          if (!u) problems.push(`${step.label}: names ${f.id}, which is not on the board, the early board, an upgrade or a holder`);
          else if (!s.text.includes(u.name)) problems.push(`${step.label}: ${u.name} is claimed but not written`);
          continue;
        }
        if (f.kind === "cost") {
          if (unit(f.id)?.cost !== f.cost) problems.push(`${step.label}: ${f.id} does not cost ${f.cost}`);
          continue;
        }
        if (f.kind === "trait") {
          const t = input.traits.find((x) => x.id === f.id);
          const group = f.over === "early" ? uniqueUnits(input.early) : board;
          const reaches = t ? reachedAt(t.breakpoints, traitCounts(group).get(f.id) ?? 0) : -1;
          if (!t || reaches !== f.reaches) problems.push(`${step.label}: ${f.id} reaches ${reaches}, not ${f.reaches}`);
          else if (!s.text.includes(t.name)) problems.push(`${step.label}: ${t.name} is claimed but not written`);
          else if (f.over === "board" && !s.text.includes(`${f.reaches}-unit step`)) problems.push(`${step.label}: ${t.name}'s step ${f.reaches} is claimed but not written`);
          if (t && (t.members <= 1 || (t.breakpoints[0] ?? 0) < 2)) problems.push(`${step.label}: ${t.name} is a one-unit trait`);
        }
        if (f.kind === "level") {
          const ok =
            (f.is === "style" && f.level === input.style?.level) ||
            (f.is === "roll" && f.level === input.rollLevel) ||
            (f.is === "board" && f.level === spaces) ||
            (f.is === "extra" && f.level > spaces && input.upgrades.some((u) => "atLevel" in u && u.atLevel === f.level));
          if (!ok) problems.push(`${step.label}: level ${f.level} (${f.is}) does not match the data`);
          if (!new RegExp(`\\blevel (?:up )?(?:to )?${f.level}\\b|\\bup to ${f.level}\\b`).test(s.text)) problems.push(`${step.label}: level ${f.level} is claimed but not written`);
        }
        if (f.kind === "slots") {
          const u = board.find((x) => x.id === f.id);
          if (!u || (u.slots ?? 1) !== f.slots) problems.push(`${step.label}: ${f.id} does not take ${f.slots} spaces`);
          else if ((u.slots ?? 1) > 1 && !s.text.includes(`${u.slots} spaces`)) problems.push(`${step.label}: ${u.name}'s ${u.slots} spaces are claimed but not written`);
        }
        if (f.kind === "holds" && !input.early.some((u) => u.id === f.id && u.holdsItems) && !notes?.holders.some((u) => u.id === f.id)) {
          problems.push(`${step.label}: the source does not mark ${f.id} as holding items`);
        }
        const stageKey = STAGE_OF_LABEL.get(step.label);
        const round = (r: string | undefined, where: StageKey | undefined) => {
          if (r === undefined) return;
          if (!parseRound(r)) problems.push(`${step.label}: round "${r}" is not stage-round`);
          else if (where && !roundInStage(r, where)) problems.push(`${step.label}: round ${r} is not in stage ${where}`);
          else if (lastRound && roundOrder(r, lastRound) < 0) problems.push(`${step.label}: round ${r} comes after ${lastRound}`);
          else lastRound = r;
          if (!nearby.includes(r)) problems.push(`${step.label}: round ${r} is claimed but not written`);
        };
        if (f.kind === "timing" || f.kind === "roll" || f.kind === "fallback" || f.kind === "skip" || f.kind === "target" || f.kind === "goal" || f.kind === "save" || f.kind === "backup" || f.kind === "room" || f.kind === "streak") {
          if (!notes || !stageKey) problems.push(`${step.label}: a stage-walk fact (${f.kind}) outside the stage walk`);
          else if ("stage" in f && f.stage !== stageKey) problems.push(`${step.label}: a ${f.kind} fact says stage ${f.stage}`);
        }
        if (f.kind === "timing") {
          if (!Number.isInteger(f.level) || f.level < 1 || f.level > 10) problems.push(`${step.label}: level ${f.level} is not 1 to 10`);
          if (f.level < reached) problems.push(`${step.label}: level ${f.level} comes after level ${reached}`);
          reached = Math.max(reached, f.level);
          // "Level to 6 around 3-2, 7 around 3-5": a later level in a run is written as "7 around 3-5".
          if (!new RegExp(`\\bto ${f.level}\\b${f.round ? `|\\b${f.level} (at|around) ${f.round}\\b` : ""}`).test(s.text)) problems.push(`${step.label}: level ${f.level} is claimed but not written`);
          round(f.round, f.stage);
          if (!fast && f.level >= 8 && f.stage !== "5+") problems.push(`${step.label}: a reroll board levels to ${f.level} before Stage 5`);
          // A fast board's level timing agrees with the cheat sheet's level guide.
          const guideRounds = input.levelGuide?.[f.level];
          if (fast && f.round && guideRounds && !guideRounds.includes(f.round)) problems.push(`${step.label}: level ${f.level} at ${f.round} is not a round the level guide gives (${guideRounds.join(", ")})`);
        }
        if (f.kind === "roll") {
          if (reached > 0 && f.level !== reached) problems.push(`${step.label}: rolls at level ${f.level}, but the walk has reached level ${reached}`);
          if (fast && f.level < BIG_ROLL_FROM) problems.push(`${step.label}: a fast board rolls at level ${f.level}, below ${BIG_ROLL_FROM}`);
          if (!fast && notes && f.level > 7) problems.push(`${step.label}: a reroll board rolls at level ${f.level}, above 7`);
          // "Level to 4 around 2-1, 5 around 2-5 and roll for ...": a roll at a run's last level is written as "5 around 2-5 and roll".
          if (!new RegExp(`level ${f.level}\\b|to ${f.level}\\b|\\b${f.level} (at|around) \\d-\\d( once [^,]+ is 2-star)? and roll\\b`).test(nearby)) problems.push(`${step.label}: roll level ${f.level} is claimed but not written`);
          round(f.round, f.stage);
          rollsSoFar.push({ round: f.round, stage: f.stage });
          for (const sv of saves.splice(0)) {
            const met = parseRound(sv.for) ? f.round === sv.for : f.stage === sv.for;
            if (!met) saves.push(sv);
          }
        }
        if (f.kind === "fallback") round(f.round, f.stage);
        if (f.kind === "target") {
          const u = board.find((x) => x.id === f.id);
          if (!u) problems.push(`${step.label}: roll target ${f.id} is not on the full board`);
          else if (f.stars > shownStars(u)) problems.push(`${step.label}: ${u.name} at ${f.stars} stars is more than the board shows`);
          else if (f.stars > 1 && !s.text.includes(`${f.stars} stars`) && !s.text.includes(`${f.stars}-star`)) problems.push(`${step.label}: ${u.name}'s ${f.stars} stars are claimed but not written`);
          targetsSoFar.add(f.id);
        }
        if (f.kind === "goal") {
          const t = input.traits.find((x) => x.id === f.traitId);
          const bonus = Math.max(0, ...all.map((u) => u.bonus?.[f.traitId] ?? 0));
          if (!t) problems.push(`${step.label}: trait ${f.traitId} is unknown`);
          else {
            if (!t.breakpoints.includes(f.count)) problems.push(`${step.label}: ${f.count} is not a step of ${t.name}`);
            if (f.count > t.members + bonus) problems.push(`${step.label}: ${t.name} cannot reach ${f.count}`);
            // Reachable with the units the card names, in the spaces the walk has reached, 5-costs only from Stage 5.
            else if (stageKey) {
              const cardUnits = [...input.board, ...input.early, ...input.upgrades.flatMap((x) => ("replaces" in x ? [x.unit, x.replaces] : [x.unit]))];
              const best = bestTraitCount(cardUnits, f.traitId, reached || spaces, stageKey === "5+");
              if (best < f.count) problems.push(`${step.label}: the card's units reach ${best} ${t.name} at level ${reached || spaces} in ${step.label}, not ${f.count}`);
            }
            if (f.shops && !(t.shopSteps ?? []).includes(f.count)) problems.push(`${step.label}: ${t.name}'s ${f.count}-unit step is not about the shop`);
            if (!s.text.includes(t.name) || !new RegExp(`\\b${f.count}\\b`).test(s.text)) problems.push(`${step.label}: the ${t.name} goal is claimed but not written`);
          }
        }
        if (f.kind === "save") {
          if (!parseRound(f.for) && !STAGE_KEYS.includes(f.for as StageKey)) problems.push(`${step.label}: saves for "${f.for}", neither a round nor a stage`);
          saves.push({ for: f.for, label: step.label });
        }
        if (f.kind === "backup") {
          const u = board.find((x) => x.id === f.id);
          if (!targetsSoFar.has(f.for)) problems.push(`${step.label}: backup for ${f.for}, which no roll looks for`);
          if (!u) problems.push(`${step.label}: backup ${f.id} is not on the full board`);
          else if (f.stars > shownStars(u)) problems.push(`${step.label}: backup ${u.name} at ${f.stars} stars is more than the board shows`);
        }
        if (f.kind === "skip" && !rollsSoFar.some((r) => r.stage === f.stage)) problems.push(`${step.label}: "no other upgrades" without a roll before it`);
        if (f.kind === "room") {
          if (f.level > spaces) problems.push(`${step.label}: room at level ${f.level}, above the board's ${spaces} spaces`);
          if (f.level < reached) problems.push(`${step.label}: room at level ${f.level}, below level ${reached} already reached`);
          if (!s.text.includes(`level ${f.level}`)) problems.push(`${step.label}: level ${f.level} is claimed but not written`);
        }
        if (f.kind === "leaves") {
          const expected = uniqueUnits(input.early).filter((u) => !boardIds.has(u.id)).map((u) => u.id);
          if (JSON.stringify([...f.ids].sort()) !== JSON.stringify([...expected].sort())) problems.push(`${step.label}: leaving units ${f.ids.join(", ")} are not the early units missing from the board`);
        }
        if (f.kind === "swap") {
          const source = input.upgrades.some((u) => "replaces" in u && u.unit.id === f.in && u.replaces.id === f.out);
          const inName = unit(f.in)?.name;
          const outName = unit(f.out)?.name;
          if (!source) problems.push(`${step.label}: the source has no swap of ${f.out} for ${f.in}`);
          if (!boardIds.has(f.out)) problems.push(`${step.label}: swapped-out ${f.out} is not on the board`);
          if (boardIds.has(f.in)) problems.push(`${step.label}: swapped-in ${f.in} is already on the board`);
          if (inName && outName && !swapWritten(s.text, inName, outName, f.ifMissing ? "if you miss" : "can replace")) {
            problems.push(`${step.label}: the swap of ${outName} for ${inName} is not written the right way round`);
          }
          if (searched.has(f.out) && !(f.ifMissing && outName && s.text.includes(`if you miss ${outName}`))) {
            problems.push(`${step.label}: swaps out ${outName ?? f.out}, which the card sends the player looking for, without saying it is a fallback`);
          }
          const swap = input.upgrades.find((u): u is { unit: TipUnit; replaces: TipUnit } => "replaces" in u && u.unit.id === f.in && u.replaces.id === f.out);
          const dropped = swap ? droppedSteps(input, swap) : [];
          if (dropped.length > 0) problems.push(`${step.label}: ${inName ?? f.in} for ${outName ?? f.out} switches off a step of ${dropped.join(", ")}`);
        }
        if (f.kind === "emblem") {
          const t = input.traits.find((x) => x.id === f.traitId);
          const holders = board.filter((u) => u.emblemTraitIds?.includes(f.traitId));
          const plainBoard = board.map((u) => (holders.includes(u) ? { ...u, traitIds: u.traitIds.filter((id) => id !== f.traitId) } : u));
          const withIt = t ? reachedAt(t.breakpoints, traitCounts(board).get(f.traitId) ?? 0) : -1;
          const without = t ? reachedAt(t.breakpoints, traitCounts(plainBoard).get(f.traitId) ?? 0) : -1;
          if (holders.length === 0 || withIt !== f.with || without !== f.without) problems.push(`${step.label}: the emblem claim for ${f.traitId} does not match the board`);
        }
        if (f.kind === "three-star" && (board.find((u) => u.id === f.id)?.stars ?? 0) < 3) problems.push(`${step.label}: ${f.id} is not 3-star on the board`);
        if (f.kind === "odds" && per100(input.shopOdds, f.level, f.cost) !== f.per100) problems.push(`${step.label}: odds for ${f.cost}-cost at level ${f.level} are not ${f.per100}`);
        if (f.kind === "odds" && f.best && bestLevelFor(input.shopOdds, f.cost) !== f.level) problems.push(`${step.label}: ${f.cost}-cost units do not show up most at level ${f.level}`);
        if (f.kind === "copies" && f.copies !== input.copiesForThreeStar) problems.push(`${step.label}: a 3-star does not take ${f.copies} copies`);
        if (f.kind === "gold" && f.gold !== input.maxInterestGold) problems.push(`${step.label}: ${f.gold} gold is not the interest cap`);
        // Naming a unit again (when to buy it, what it replaces) is fine; any other fact is said once.
        // A level said again to explain why a unit fills more than one space is fine too.
        if (f.kind === "level" && hasSlots) continue;
        // Targets and units may be named again (a backup refers to a target).
        if (f.kind === "target") continue;
        const key = factKey(f);
        if (seenFacts.has(key)) problems.push(`${step.label}: repeats ${key}`);
        seenFacts.add(key);
      }

      // A reroll board says "level up" only when the full board needs more spaces than its reroll level.
      if (step.label === "Plan" && input.style?.kind === "reroll" && /\blevel up\b/.test(s.text) && input.rollLevel !== null && spaces <= input.rollLevel) {
        problems.push(`Plan: says to level up, but ${spaces} spaces fit at reroll level ${input.rollLevel}`);
      }
      if (input.style?.kind === "reroll" && /\blevel up to\b/.test(s.text) && input.rollLevel !== null && spaces <= input.rollLevel) {
        problems.push(`${step.label}: says to level up, but ${spaces} spaces fit at reroll level ${input.rollLevel}`);
      }
    });
  }
  for (const sv of saves) problems.push(`${sv.label}: saves for ${sv.for}, but no roll follows there`);
  const allFacts = everyFact;
  const starred = new Set(allFacts.flatMap((f) => (f.kind === "three-star" ? [f.id] : [])));
  for (const u of board.filter((x) => x.stars >= 3)) if (!starred.has(u.id)) problems.push(`3-star ${u.name} is never mentioned`);
  if (steps.length > 0) {
    const toPlay = namedUnits(steps.flatMap((st) => st.sentences));
    for (const u of board) {
      if (!named.has(u.id)) problems.push(`${u.name} is on the board but never named`);
      else if (!toPlay.has(u.id)) problems.push(`${u.name} is on the board but only named in a swap`);
    }
    const leaving = uniqueUnits(input.early).filter((u) => !boardIds.has(u.id));
    if (leaving.length > 0 && !allFacts.some((f) => f.kind === "leaves")) problems.push(`early units ${leaving.map((u) => u.name).join(", ")} leave the board without a word`);
    for (const u of board.filter((x) => (x.slots ?? 1) > 1)) if (!allFacts.some((f) => f.kind === "slots" && f.id === u.id)) problems.push(`${u.name} takes ${u.slots} spaces, but no step says so`);
    for (const u of board.filter((x) => (x.emblemTraitIds ?? []).length > 0)) {
      for (const id of u.emblemTraitIds!) {
        const counted = allFacts.some((f) => f.kind === "trait" && f.over === "board" && f.id === id);
        if (counted && !allFacts.some((f) => f.kind === "emblem" && f.traitId === id)) problems.push(`a ${id} count includes an emblem, but no step says so`);
      }
    }
  }
  // Every staged plan says something for stage 5 (docs/rules/spending.md rule 6).
  if (notes && !steps.some((st) => st.label === STAGE_LABELS["5+"] && st.sentences.length > 0)) problems.push("Stage 5 and later: the plan says nothing for stage 5");
  return problems;
}

/**
 * "How to play it" for a recommended board: short coach-style steps and fact
 * lines, built only from facts saved in data/sets/<set>/meta-boards.json (the
 * source guide's structured fields: style, early units, late swaps, carousel
 * items, augment kinds; the reroll level), the hand-entered stage plans in
 * data/sets/<set>/board-notes.json (./notes), the shown board, the set
 * catalogue (names, costs, traits, breakpoints, shop odds, what a unit's own
 * trait or an emblem changes) and data/rules.json. No source text is used.
 * A board with notes gets a Plan line and a walk through Stages 1-2, 3, 4 and
 * 5 and later; one without gets Plan, Early, Middle and Late.
 *
 * Every sentence carries the facts it states (`facts`), so `checkTips` can
 * test the whole set against the board: a wrong or repeated fact fails a
 * test instead of reaching a reader. When a fact is missing the sentence is
 * left out. Never says which item goes on which unit (the picture shows
 * that). Pure: no files, no names in code.
 */

import rules from "@/data/rules.json";
import { PATTERNS, STAGE_KEYS, parseRound, roundInStage, roundOrder, type NoteStep, type Pattern, type StageKey, type Timing } from "./notes";

export type StyleKind = "fast-level" | "reroll" | "slow-roll" | "other";
/** A source style string read into a plain form (scripts/lib/meta-boards.mjs `parseStyle`). */
export type StyleFacts = { raw: string; kind: StyleKind; level?: number; carryCost?: number };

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
  /** Breakpoints whose game text is about the shop (so "fills some shops" is true there). */
  shopSteps?: number[];
};
export type TipUpgrade = { unit: TipUnit; replaces: TipUnit } | { unit: TipUnit; atLevel: number };

export type TipInput = {
  /** The shown board. */
  board: TipUnit[];
  carryId: string;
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
  /** The unit takes `slots` team spaces and adds `bonus` to traits (its own trait says so). */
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

export type TipSentence = { text: string; facts: TipFact[] };
export type StageLabel = "Stages 1-2" | "Stage 3" | "Stage 4" | "Stage 5 and later";
export type StepLabel = "Plan" | "Early" | "Middle" | "Late" | StageLabel;
export const STAGE_LABELS: Record<StageKey, StageLabel> = { "1-2": "Stages 1-2", "3": "Stage 3", "4": "Stage 4", "5+": "Stage 5 and later" };
const STAGE_OF_LABEL = new Map<string, StageKey>(STAGE_KEYS.map((k) => [STAGE_LABELS[k], k]));
export type PlayStep = { label: StepLabel; text: string; sentences: TipSentence[] };

/** Most traits named in one sentence. */
const TRAITS_PER_SENTENCE = 3;
/** Most traits the Late step names for the full board. */
const LATE_TRAITS = 2;

const listWords = (words: string[]) =>
  words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
const names = (units: TipUnit[]) => listWords(units.map((u) => u.name));
const unitFacts = (units: TipUnit[]): TipFact[] => units.map((u) => ({ kind: "unit", id: u.id }));
const byCost = (a: TipUnit, b: TipUnit) => a.cost - b.cost || a.name.localeCompare(b.name);
const uniqueUnits = <T extends { id: string }>(units: T[]) => [...new Map(units.map((u) => [u.id, u])).values()];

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
 * units of the stated cost, or of its dearest cost when none is stated.
 */
export function rollTargets(input: TipInput, carry: TipUnit): TipUnit[] {
  const style = input.style;
  if (style?.kind !== "fast-level") return [];
  if (style.carryCost && carry.cost === style.carryCost) return [carry];
  const cost = style.carryCost ?? Math.max(...input.board.map((u) => u.cost));
  return uniqueUnits(input.board.filter((u) => u.cost === cost)).sort(byCost);
}

function planStep(input: TipInput, carry: TipUnit, threeStars: TipUnit[]): TipSentence[] {
  const { style, shopOdds, copiesForThreeStar: copies } = input;
  const out: TipSentence[] = [];
  const copiesFact: TipFact[] = copies ? [{ kind: "copies", copies }] : [];
  const spaces = spacesOf(input.board);

  if (style?.kind === "fast-level" && style.level) {
    const level = style.level;
    out.push({
      text: `This is a fast ${level} board: you save gold early and spend it on levelling up rather than on rerolls (fresh shops).`,
      facts: [],
    });
    const targets = rollTargets(input, carry);
    if (targets.length > 0) {
      const cost = targets[0].cost;
      const now = per100(shopOdds, level, cost);
      const before = per100(shopOdds, level - 1, cost);
      const reason = now !== null && before !== null && now > before;
      out.push({
        text: `At level ${level}, spend your savings on rerolls to find ${names(targets)}${
          reason ? `, since ${cost}-cost units fill ${now} in 100 shop slots there, against ${before} at level ${level - 1}` : ""
        }.`,
        facts: [
          { kind: "level", level, is: "style" },
          ...unitFacts(targets),
          ...targets.map((u): TipFact => ({ kind: "cost", id: u.id, cost })),
          ...(reason ? [{ kind: "odds", level, cost, per100: now } as TipFact, { kind: "odds", level: level - 1, cost, per100: before } as TipFact] : []),
        ],
      });
    } else {
      out.push({ text: `Once you reach level ${level}, spend your savings on rerolls.`, facts: [{ kind: "level", level, is: "style" }] });
    }
    return out;
  }

  if (style?.kind === "reroll") {
    const level = input.rollLevel;
    const cost = style.carryCost;
    const chance = level && cost ? per100(shopOdds, level, cost) : null;
    if (level) {
      const best = cost !== undefined && bestLevelFor(shopOdds, cost) === level && chance !== null;
      out.push({
        text: `This is a reroll board: you stay at level ${level}${
          best ? `, where ${cost}-cost units show up most (${chance} in 100 shop slots),` : ""
        } and spend gold on rerolls (fresh shops), not levels.`,
        facts: [{ kind: "level", level, is: "roll" }, ...(best ? [{ kind: "odds", level, cost: cost!, per100: chance!, best: true } as TipFact] : [])],
      });
    } else {
      out.push({
        text: "This is a reroll board: you stay at a low level and spend gold on rerolls (fresh shops), not levels.",
        facts: [],
      });
    }
    if (threeStars.length > 0) {
      // Levelling up afterwards is only said when the full board needs more spaces than the reroll level gives.
      const levelUp = level !== null && spaces > level;
      out.push({
        text: `${copies ? `Each 3-star takes ${copies} copies, so keep` : "Keep"} rolling until ${names(threeStars)} ${threeStars.length > 1 ? "reach" : "reaches"} 3 stars${
          levelUp ? `, then level up to ${spaces} to fit the full board` : level === null ? ", then level up to fit the rest of the board" : ""
        }.`,
        facts: [
          ...copiesFact,
          ...unitFacts(threeStars),
          ...threeStars.map((u): TipFact => ({ kind: "three-star", id: u.id })),
          ...(levelUp ? [{ kind: "level", level: spaces, is: "board" } as TipFact] : []),
        ],
      });
    }
    return out;
  }

  if (style?.kind === "slow-roll" && style.level) {
    const gold = input.maxInterestGold;
    out.push({
      text: `This is a slow-roll board: at level ${style.level} you reroll a little every round${
        gold ? ` with only the gold above ${gold}, so you still earn the most interest` : ""
      }.`,
      facts: [{ kind: "level", level: style.level, is: "style" }, ...(gold ? [{ kind: "gold", gold } as TipFact] : [])],
    });
    if (threeStars.length > 0) {
      out.push({
        text: `Keep going until ${names(threeStars)} ${threeStars.length > 1 ? "reach" : "reaches"} 3 stars.`,
        facts: [...unitFacts(threeStars), ...threeStars.map((u): TipFact => ({ kind: "three-star", id: u.id }))],
      });
    }
    return out;
  }

  // No style claim: the carry and the 3-star targets only.
  out.push({
    text: `Build the board around ${carry.name}${
      threeStars.length > 0 ? `, and aim to get ${names(threeStars)} to 3 stars${copies ? `, which takes ${copies} copies each` : ""}` : ""
    }.`,
    facts: [
      { kind: "unit", id: carry.id },
      ...unitFacts(threeStars),
      ...threeStars.map((u): TipFact => ({ kind: "three-star", id: u.id })),
      ...(threeStars.length > 0 ? copiesFact : []),
    ],
  });
  return out;
}

/** "Riftbeast its 7-unit step" style words for traits a group reaches. */
const stepWords = (list: { trait: TipTrait; reaches: number }[]) =>
  listWords(list.map((t, i) => (i === 0 ? `${t.trait.name} reaches its ${t.reaches}-unit step` : `${t.trait.name} its ${t.reaches}-unit step`)));

/** The early units sentence (with the traits they switch on), or null when the source gives none. */
function earlySentence(input: TipInput): { sentence: TipSentence | null; earlyTraits: { trait: TipTrait; reaches: number }[] } {
  const earlyUnits = uniqueUnits(input.early);
  const earlyTraits = namedTraits(earlyUnits, input.traits).slice(0, TRAITS_PER_SENTENCE);
  if (earlyUnits.length === 0) return { sentence: null, earlyTraits };
  return {
    sentence: {
      text: `Early on, play ${names(earlyUnits)} when the shop offers them${
        earlyTraits.length > 0 ? `: together they switch on ${listWords(earlyTraits.map((t) => t.trait.name))}` : ""
      }.`,
      facts: [
        ...unitFacts(earlyUnits),
        ...earlyTraits.map((t): TipFact => ({ kind: "trait", id: t.trait.id, reaches: t.reaches, over: "early" })),
      ],
    },
    earlyTraits,
  };
}

const holderSentence = (holder: TipUnit, carry: TipUnit): TipSentence => ({
  text: `${holder.name} holds your items until you find ${carry.name}, so the items help you win fights in the meantime.`,
  facts: [...unitFacts([holder, carry]), { kind: "holds", id: holder.id }],
});

/** "X is not on the full board" for early units that leave it, or null. */
function leavingSentence(input: TipInput, boardIds: Set<string>): TipSentence | null {
  const leaving = uniqueUnits(input.early).filter((u) => !boardIds.has(u.id));
  if (leaving.length === 0) return null;
  return {
    text: `${names(leaving)} ${leaving.length > 1 ? "are" : "is"} not on the full board, so swap ${leaving.length > 1 ? "them" : "it"} out as the full board's units arrive.`,
    facts: [...unitFacts(leaving), { kind: "leaves", ids: leaving.map((u) => u.id) }],
  };
}

/** Sentences for units that take more than one space or add to a trait. */
function bigUnitSentences(input: TipInput, board: TipUnit[], spaces: number): TipSentence[] {
  return board
    .filter((u) => (u.slots ?? 1) > 1 || Object.keys(u.bonus ?? {}).length > 0)
    .map((u) => {
      const bonus = Object.entries(u.bonus ?? {}).flatMap(([id, n]) => {
        const t = input.traits.find((x) => x.id === id);
        return t ? [`adds ${n} to ${t.name}`] : [];
      });
      const parts = [...((u.slots ?? 1) > 1 ? [`takes up ${u.slots} spaces`] : []), ...bonus];
      const wide = (u.slots ?? 1) > 1;
      return {
        text: `${u.name} ${listWords(parts)}${wide ? `, so these ${board.length} units need level ${spaces}` : ""}.`,
        facts: [{ kind: "unit", id: u.id }, { kind: "slots", id: u.id, slots: u.slots ?? 1 }, ...(wide ? [{ kind: "level", level: spaces, is: "board" } as TipFact] : [])],
      };
    });
}

/** Swap sentences: a swap for a unit the player is sent looking for is a fallback ("If you don't find..."). */
function swapSentences(input: TipInput, searched: Set<string>): TipSentence[] {
  const out: TipSentence[] = [];
  const swaps = input.upgrades.flatMap((u) => ("replaces" in u ? [u] : []));
  for (const s of swaps.filter((x) => searched.has(x.replaces.id))) {
    out.push({
      text: `If you don't find ${s.replaces.name}, play ${s.unit.name} instead.`,
      facts: [...unitFacts([s.replaces, s.unit]), { kind: "swap", in: s.unit.id, out: s.replaces.id, ifMissing: true }],
    });
  }
  const plain = swaps.filter((x) => !searched.has(x.replaces.id));
  if (plain.length > 0) {
    out.push({
      text: `${listWords(plain.map((s) => `${s.unit.name} can stand in for ${s.replaces.name}`))}.`,
      facts: plain.flatMap((s) => [...unitFacts([s.replaces, s.unit]), { kind: "swap", in: s.unit.id, out: s.replaces.id } as TipFact]),
    });
  }
  return out;
}

/** "At level N you have room for one more unit" for upgrades above the board's spaces. */
function extraSentences(input: TipInput, spaces: number): TipSentence[] {
  const extras = input.upgrades.flatMap((u) => ("atLevel" in u && u.atLevel > spaces ? [u] : []));
  return [...new Set(extras.map((e) => e.atLevel))]
    .sort((a, b) => a - b)
    .map((level) => {
      const units = extras.filter((e) => e.atLevel === level).map((e) => e.unit);
      return {
        text: `At level ${level} you have room for one more unit, and ${names(units)} ${units.length > 1 ? "are good picks" : "is a good pick"}.`,
        facts: [{ kind: "level", level, is: "extra" } as TipFact, ...unitFacts(units)],
      };
    });
}

/**
 * Who holds items early, when both sources name holders: units both name;
 * otherwise the saved guide's holder (it is on the shown early board);
 * otherwise the notes' holders. The carry is never its own holder.
 */
export function itemHolders(input: TipInput): TipUnit[] {
  const guide = uniqueUnits(input.early.filter((u) => u.holdsItems));
  const notes = input.notes?.holders ?? [];
  const both = guide.filter((u) => notes.some((n) => n.id === u.id));
  const chosen = both.length > 0 ? both : guide.length > 0 ? guide : notes;
  return chosen.filter((u) => u.id !== input.carryId);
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

/**
 * A stage plan for a board with no hand-entered notes, built only from the
 * source guide's play style, the shown board and the usual timings for that
 * pattern: who holds items early; the levels at their usual rounds; on a
 * fast board, the roll at its style level for its roll targets; on a reroll
 * board, at its reroll level, a roll for the carry at 2 stars and then a slow
 * roll for the 3-star units (the levelling guide's 3-cost plan), and the
 * levels the rest of the board needs. Undefined when the style has no
 * pattern, the pattern has no timings, or a reroll level is unknown.
 */
export function derivedNotes(input: TipInput, timings: Partial<Record<Pattern, Timing[]>> | undefined): TipNotes | undefined {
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
    const top = Math.max(style.level ?? 0, spaces);
    const targets = rollTargets(input, carry);
    for (const t of table.filter((x) => x.level <= top)) {
      push(t.at, { do: "level", to: t.level, at: t.at });
      if (t.level === style.level && targets.length > 0) push(t.at, { do: "roll", level: t.level, at: t.at, for: targets.map((u) => ({ unit: u.id, stars: u.stars >= 3 ? 3 : 1 })) });
    }
    return { pattern, derived: true, stages, holders: [], units: [] };
  }
  const stay = input.rollLevel;
  if (!stay || !table.some((t) => t.level === stay)) return undefined;
  const threeStars = board.filter((u) => u.stars >= 3).sort(byCost);
  for (const t of table.filter((x) => x.level <= Math.max(stay, spaces))) {
    push(t.at, { do: "level", to: t.level, at: t.at });
    if (t.level !== stay) continue;
    if (carry.cost === style.carryCost) push(t.at, { do: "roll", level: stay, at: t.at, for: [{ unit: carry.id, stars: 2 }] });
    if (threeStars.length > 0) push(t.at, { do: "roll", level: stay, slow: true, for: threeStars.map((u) => ({ unit: u.id, stars: 3 })) });
  }
  return { pattern, derived: true, stages, holders: [], units: [] };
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
  const steps: { label: StepLabel; sentences: TipSentence[] }[] = [];

  const plan = planStep(input, carry, threeStars);
  steps.push({ label: "Plan", sentences: plan });
  const planFacts = plan.flatMap((s) => s.facts);
  const threeStarsSaid = new Set(planFacts.flatMap((f) => (f.kind === "three-star" ? [f.id] : [])));
  const levelsSaid = new Set(planFacts.flatMap((f) => (f.kind === "level" ? [f.level] : [])));
  /** Units the Plan sends the player looking for. */
  const searched = new Set([...targets.map((u) => u.id), ...threeStarsSaid]);

  // Early: the source's early units, the traits they switch on, who holds items.
  const early: TipSentence[] = [];
  const earlyUnits = uniqueUnits(input.early);
  const { sentence: earlyLine, earlyTraits } = earlySentence(input);
  if (earlyLine) {
    early.push(earlyLine);
    const holder = input.early.find((u) => u.holdsItems && u.id !== carry.id);
    if (holder && !earlyUnits.some((u) => u.id === carry.id)) early.push(holderSentence(holder, carry));
  }
  if (early.length > 0) steps.push({ label: "Early", sentences: early });

  // Middle: the rest of the board in cost order, the early units that leave, 3-stars to keep buying.
  const middle: TipSentence[] = [];
  const earlyIds = new Set(earlyUnits.map((u) => u.id));
  const targetIds = new Set(targets.map((u) => u.id));
  const added = board.filter((u) => !earlyIds.has(u.id) && !targetIds.has(u.id)).sort(byCost);
  if (added.length > 0) {
    middle.push({ text: `As you level up, add ${names(added)}.`, facts: unitFacts(added) });
  }
  const leaving = leavingSentence(input, boardIds);
  if (leaving) middle.push(leaving);
  const keepBuying = threeStars.filter((u) => !threeStarsSaid.has(u.id));
  if (keepBuying.length > 0) {
    // The copies number is said once per card.
    const copies = planFacts.some((f) => f.kind === "copies") ? null : input.copiesForThreeStar;
    middle.push({
      text: `If you see more copies of ${names(keepBuying)}, keep buying them: this board wants ${keepBuying.length > 1 ? "them" : "it"} at 3 stars${
        copies ? `, which takes ${copies} copies` : ""
      }.`,
      facts: [
        ...unitFacts(keepBuying),
        ...keepBuying.map((u): TipFact => ({ kind: "three-star", id: u.id })),
        ...(copies ? [{ kind: "copies", copies } as TipFact] : []),
      ],
    });
  }
  if (middle.length > 0) steps.push({ label: "Middle", sentences: middle });

  // Late: the level the full board needs, what changes the count, the traits it reaches, swaps, extra units.
  const late: TipSentence[] = bigUnitSentences(input, board, spaces);
  const big = board.filter((u) => (u.slots ?? 1) > 1);
  const said = new Set(earlyTraits.map((t) => `${t.trait.id}:${t.reaches}`));
  const boardTraits = namedTraits(board, input.traits)
    .filter((t) => !said.has(`${t.trait.id}:${t.reaches}`))
    .slice(0, LATE_TRAITS);
  const traitFacts = boardTraits.map((t): TipFact => ({ kind: "trait", id: t.trait.id, reaches: t.reaches, over: "board" }));
  const levelSaid = levelsSaid.has(spaces) || big.length > 0;
  if (!levelSaid) {
    const styleLevel = input.style?.kind === "fast-level" ? input.style.level : undefined;
    const beyond = styleLevel !== undefined && spaces > styleLevel;
    late.push({
      text: `The full board has ${spaces} units, so ${beyond ? `after level ${styleLevel} keep levelling up to ${spaces}` : `you need level ${spaces}`}.`,
      // The style level is only referred back to here (Plan states it), so it is not a new fact.
      facts: [{ kind: "level", level: spaces, is: "board" }],
    });
  }
  if (boardTraits.length > 0) {
    late.push({ text: `Once the board is full, ${stepWords(boardTraits)}.`, facts: traitFacts });
  }
  // A count that includes an emblem in the picture: say so, and the step without it.
  for (const t of boardTraits) {
    const holders = board.filter((u) => u.emblemTraitIds?.includes(t.trait.id));
    if (holders.length === 0) continue;
    const without = reachedAt(
      t.trait.breakpoints,
      traitCounts(board.map((u) => (holders.includes(u) ? { ...u, traitIds: u.traitIds.filter((id) => id !== t.trait.id) } : u))).get(t.trait.id) ?? 0,
    );
    late.push({
      text: `That ${t.trait.name} count includes the emblem in the picture; without one, ${t.trait.name} ${without > 0 ? `stops at its ${without}-unit step` : "is not switched on"}.`,
      facts: [{ kind: "emblem", traitId: t.trait.id, with: t.reaches, without }],
    });
  }
  late.push(...swapSentences(input, searched), ...extraSentences(input, spaces));
  if (late.length > 0) steps.push({ label: "Late", sentences: late });

  return finish(steps);
}

const finish = (steps: { label: StepLabel; sentences: TipSentence[] }[]): PlayStep[] =>
  steps.filter((s) => s.sentences.length > 0).map((s) => ({ ...s, text: s.sentences.map((x) => x.text).join(" ") }));

/** A unit's star level as the shown board allows it: 3 when marked 3-star, otherwise up to 2 (2 stars is implied). */
export const shownStars = (unit: TipUnit | undefined) => (!unit ? 0 : unit.stars >= 3 ? 3 : 2);

/**
 * The stage walk for a board with hand-entered notes: the Plan's first
 * sentence (what the play style means), then Stages 1-2, Stage 3, Stage 4
 * and Stage 5 and later. Each stage says the notes' steps in order (level,
 * roll, what to aim for, what to do if it goes badly), with the saved
 * guide's early units and item holder in Stages 1-2, the rest of the board
 * and the early units that leave in Stage 4, and its swaps and extra units in
 * Stage 5. Every sentence carries its facts for `checkTips`.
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

  // A reroll board's levels come from its stages, so its Plan names none.
  const plan: TipSentence[] = notes.pattern.startsWith("reroll")
    ? [{ text: "This is a reroll board: instead of racing to high levels, you spend gold on rerolls (fresh shops) to get your key units to 3 stars.", facts: [] }]
    : planStep(input, carry, threeStars).slice(0, 1);
  const said = new Set(plan.flatMap((s) => s.facts).map(factKey));
  /** Units the notes' steps name (so the rest of the board is added once). */
  const named = new Set<string>();
  const targets = new Map<string, number>();
  let copiesSaid = said.has(factKey({ kind: "copies", copies: input.copiesForThreeStar ?? 0 }));
  const byStage = new Map<StageKey, TipSentence[]>(STAGE_KEYS.map((k) => [k, []]));

  const { sentence: earlyLine } = earlySentence(input);
  if (earlyLine) byStage.get("1-2")!.push(earlyLine);

  /** Odds reason for rolling at a level, when all targets cost the same and the odds are better there. */
  /** `text` follows the roll words (", since ..."); `alone` is the same reason as a sentence of its own. */
  const oddsReason = (units: TipUnit[], level: number): { text: string; alone: string; facts: TipFact[] } | null => {
    const cost = units[0]?.cost;
    if (!cost || units.some((u) => u.cost !== cost)) return null;
    const now = per100(input.shopOdds, level, cost);
    if (now === null) return null;
    if (!fast && bestLevelFor(input.shopOdds, cost) === level) {
      const fact: TipFact = { kind: "odds", level, cost, per100: now, best: true };
      if (said.has(factKey(fact))) return null;
      return {
        text: `, since ${cost}-cost units show up most at level ${level} (${now} in 100 shop slots)`,
        alone: ` ${cost}-cost units show up most at level ${level} (${now} in 100 shop slots).`,
        facts: [fact],
      };
    }
    const before = per100(input.shopOdds, level - 1, cost);
    if (!fast || before === null || now <= before) return null;
    const facts: TipFact[] = [
      { kind: "odds", level, cost, per100: now },
      { kind: "odds", level: level - 1, cost, per100: before },
    ];
    if (facts.some((f) => said.has(factKey(f)))) return null;
    return {
      text: `, since ${cost}-cost units fill ${now} in 100 shop slots there, against ${before} at level ${level - 1}`,
      alone: ` At level ${level}, ${cost}-cost units fill ${now} in 100 shop slots, against ${before} at level ${level - 1}.`,
      facts,
    };
  };

  /** The copies a 3-star takes, said once per card, the first time a roll looks for a 3-star. */
  const copiesNow = (step: Extract<NoteStep, { do: "roll" }>) => {
    if (copiesSaid || !input.copiesForThreeStar || !step.for.some((t) => t.stars === 3)) return null;
    copiesSaid = true;
    return input.copiesForThreeStar;
  };
  const targetWords = (step: Extract<NoteStep, { do: "roll" }>, units: TipUnit[], copies: number | null) => {
    const stars = step.for.map((t) => t.stars);
    if (step.ordered && units.length > 1) {
      let told = false;
      return `for upgrades: ${units
        .map((u, i) => {
          const note = copies && stars[i] === 3 && !told ? ` (a 3-star takes ${copies} copies)` : "";
          if (note) told = true;
          return `${u.name} to ${stars[i]} stars${i === 0 ? " first" : ""}${note}`;
        })
        .join(", then ")}`;
    }
    const s = stars[0];
    if (stars.every((x) => x === 3)) return `until ${names(units)} ${units.length > 1 ? "reach" : "reaches"} 3 stars`;
    if (stars.every((x) => x === s) && s > 1) return `for ${names(units)} at ${s} stars`;
    return `for ${names(units)}`;
  };

  for (const stage of STAGE_KEYS) {
    const out = byStage.get(stage)!;
    const steps = notes.stages[stage] ?? [];
    for (let i = 0; i < steps.length; i++) {
      // Everything said so far counts as said (a merged sentence skips the update at the end of the loop).
      for (const sentence of out) for (const f of sentence.facts) said.add(factKey(f));
      const step = steps[i];
      const next = steps[i + 1];
      const timing = (level: number, round?: string): TipFact => ({ kind: "timing", level, stage, ...(round ? { round } : {}) });

      if (step.do === "streak") {
        out.push({ text: `Try to win your early fights in a row: from ${rules.streakStep1Length} wins in a row, a win streak pays bonus gold every round it lasts.`, facts: [{ kind: "streak" }] });
      } else if (step.do === "holdItems") {
        if (input.early.some((u) => u.id === carry.id)) continue;
        const holders = itemHolders(input);
        if (holders.length === 0) continue;
        const holder = holders[0];
        out.push(holderSentence(holder, carry));
        named.add(holder.id);
      } else if (step.do === "fallback") {
        const when = step.if === "items-missing" ? `If your early items don't suit ${carry.name}` : `If you're still losing fights with ${carry.name}${step.by ? ` by ${step.by}` : ""}`;
        const then = step.then === "other-board" ? "play a different board rather than forcing this one" : "switch to a board built around 4-cost units instead";
        out.push({ text: `${when}, ${then}.`, facts: [{ kind: "unit", id: carry.id }, { kind: "fallback", stage, ...(step.by ? { round: step.by } : {}) }] });
      } else if (step.do === "trait") {
        const t = input.traits.find((x) => x.id === step.trait);
        const tName = t?.name ?? step.trait;
        const helps = (step.for ?? []).map(unitOf);
        helps.forEach((u) => named.add(u.id));
        const goal: TipFact = { kind: "goal", traitId: step.trait, count: step.count, ...(step.why === "shops" ? { shops: true as const } : {}) };
        out.push({
          text:
            step.why === "shops"
              ? `Get ${tName} to ${step.count} if you can: at that step some shops fill up with ${tName} units${helps.length > 0 ? `, which helps you collect ${names(helps)} copies` : ""}.`
              : `Aim for ${step.count} ${tName} units on the board.`,
          facts: [goal, ...unitFacts(helps)],
        });
      } else if (step.do === "level") {
        // Level, then roll at that level: one sentence.
        if (next?.do === "roll" && next.level === step.to && (!next.at || next.at === step.at) && !next.slow) {
          const units = next.for.map((t) => unitOf(t.unit));
          const reason = oddsReason(units, next.level);
          const copies = copiesNow(next);
          out.push(
            rollSentence(next, units, `Level to ${step.to}${step.at ? ` at ${step.at}` : ""}, then roll ${targetWords(next, units, copies)}`, reason, [timing(step.to, step.at)], copies),
          );
          i++;
          continue;
        }
        // Level, then a trait the extra space allows.
        if (!step.at && next?.do === "trait" && !next.why) {
          const t = input.traits.find((x) => x.id === next.trait);
          const lead = !fast && threeStars.length > 0 && stage === "5+" ? "Once your 3-stars are done, level" : "Level";
          // Name the units that give the extra count: board units not yet named, then early units that left the board.
          const carries = (u: TipUnit) => u.traitIds.includes(next.trait);
          const onBoard = board.filter(carries);
          // 3-star units are rolled for or kept buying elsewhere, so they are not "added" here.
          const counted = onBoard.filter((u) => named.has(u.id) || u.stars >= 3);
          const fresh = onBoard.filter((u) => !counted.includes(u)).slice(0, Math.max(0, next.count - (traitCounts(counted).get(next.trait) ?? 0)));
          const short = Math.max(0, next.count - (traitCounts([...counted, ...fresh]).get(next.trait) ?? 0));
          const back = uniqueUnits(input.early).filter((u) => carries(u) && !boardIds.has(u.id)).slice(0, short);
          const adds = [...fresh, ...back];
          adds.forEach((u) => named.add(u.id));
          const addWords = [...(fresh.length > 0 ? [`add ${names(fresh)}`] : []), ...(back.length > 0 ? [`bring ${names(back)} back`] : [])];
          out.push({
            text: `${lead} to ${step.to}${addWords.length > 0 ? ` and ${listWords(addWords)}` : ""}, so you can play ${next.count} ${t?.name ?? next.trait} units.`,
            facts: [timing(step.to), { kind: "goal", traitId: next.trait, count: next.count }, ...unitFacts(adds)],
          });
          i++;
          continue;
        }
        if (step.ifWinning) {
          out.push({
            text: `If it keeps you winning, level to ${step.to}${step.at ? ` at ${step.at}` : ""}, which most cheap reroll boards don't do.`,
            facts: [timing(step.to, step.at)],
          });
          continue;
        }
        // Plain levels in a row: one sentence.
        const run = [step];
        while (steps[i + 1]?.do === "level" && !(steps[i + 1] as typeof step).ifWinning) {
          const peek = steps[i + 1] as typeof step;
          const after = steps[i + 2];
          if (after?.do === "roll" && after.level === peek.to) break;
          if (!peek.at && after?.do === "trait") break;
          run.push(peek);
          i++;
        }
        const words = run.map((r, j) => `${j === 0 ? "Level" : ""}${j === 0 ? " " : ""}to ${r.to}${r.at ? ` at ${r.at}` : ""}`);
        out.push({ text: `${listWords(words)}.`, facts: run.map((r) => timing(r.to, r.at)) });
      } else if (step.do === "roll") {
        const units = step.for.map((t) => unitOf(t.unit));
        if (step.slow) {
          const gold = input.maxInterestGold;
          out.push({
            text: `From here, slow roll at level ${step.level}: each round, reroll only with the gold${gold ? ` above ${gold}` : " above your interest"}, so you keep the most interest.`,
            facts: [{ kind: "roll", level: step.level, stage, ...(step.at ? { round: step.at } : {}) }, ...(gold ? [{ kind: "gold", gold } as TipFact] : [])],
          });
          const copies = copiesNow(step);
          out.push(rollSentence(step, units, `Keep going ${targetWords(step, units, copies)}`, oddsReason(units, step.level), [], copies, true));
          continue;
        }
        const lead = step.at ? `Roll at ${step.at}` : `Roll at level ${step.level}`;
        const copies = copiesNow(step);
        out.push(rollSentence(step, units, `${lead} ${targetWords(step, units, copies)}`, oddsReason(units, step.level), [], copies));
      } else if (step.do === "save") {
        const stageWords = STAGE_KEYS.includes(step.for as StageKey);
        out.push({
          text: stageWords ? `If you're winning, bank the gold for your Stage ${step.for} rolls.` : `Keep your health up and save gold for the roll at ${step.for}.`,
          facts: [{ kind: "save", for: step.for }],
        });
      } else if (step.do === "backup") {
        const unit = unitOf(step.unit);
        const missed = unitOf(step.for);
        named.add(unit.id);
        out.push({
          text: `If ${missed.name} won't reach ${targets.get(missed.id) ?? "its"} stars, ${unit.name} at ${step.stars} stars can do the damage instead.`,
          facts: [...unitFacts([missed, unit]), { kind: "backup", id: unit.id, for: missed.id, stars: step.stars }],
        });
      } else if (step.do === "skipLuxury") {
        const before = [...out].reverse().find((s) => s.facts.some((f) => f.kind === "roll"));
        const count = before?.facts.filter((f) => f.kind === "target").length ?? 0;
        out.push({
          text: `Don't spend gold on other upgrades until ${count === 1 ? "that's" : count === 2 ? "those two are" : "those are"} done.`,
          facts: [{ kind: "skip", stage }],
        });
      } else if (step.do === "key") {
        const unit = unitOf(step.unit);
        named.add(unit.id);
        targets.set(unit.id, step.stars);
        out.push({
          text: `Buy every ${unit.name} you see: at ${step.stars} stars it's strong enough to carry the board while you level.`,
          facts: [{ kind: "unit", id: unit.id }, { kind: "target", id: unit.id, stars: step.stars }],
        });
      } else if (step.do === "play") {
        const units = step.units.map(unitOf);
        units.forEach((u) => named.add(u.id));
        out.push({ text: `Add ${names(units)} to your board.`, facts: unitFacts(units) });
      } else if (step.do === "add") {
        const units = step.units.map(unitOf);
        units.forEach((u) => named.add(u.id));
        out.push({ text: `At level ${step.atLevel}, add ${names(units)}.`, facts: [{ kind: "room", level: step.atLevel }, ...unitFacts(units)] });
      }
      for (const f of out[out.length - 1]?.facts ?? []) said.add(factKey(f));
    }
  }

  /** A roll sentence: lead words, the reason, and the copies a 3-star takes (said once per card). */
  function rollSentence(
    step: Extract<NoteStep, { do: "roll" }>,
    units: TipUnit[],
    lead: string,
    reason: { text: string; alone: string; facts: TipFact[] } | null,
    extra: TipFact[],
    copies: number | null,
    continued = false,
  ): TipSentence {
    units.forEach((u, i) => {
      named.add(u.id);
      targets.set(u.id, step.for[i].stars);
    });
    const threes = step.for.filter((t) => t.stars === 3).length;
    // An ordered list says the copies beside its 3-star unit (targetWords).
    const tail = copies && !step.ordered ? `, which takes ${copies} copies${threes > 1 ? " each" : ""}` : "";
    return {
      // With the copies said, the reason gets its own sentence so the two clauses don't run together.
      text: tail && reason ? `${lead}${tail}.${reason.alone}` : `${lead}${reason?.text ?? ""}${tail}.`,
      facts: [
        ...extra,
        ...(continued ? [] : [{ kind: "roll", level: step.level, stage: stageOf(step), ...(step.at ? { round: step.at } : {}) } as TipFact]),
        ...unitFacts(units),
        ...step.for.map((t): TipFact => ({ kind: "target", id: t.unit, stars: t.stars })),
        ...step.for.filter((t) => t.stars === 3).map((t): TipFact => ({ kind: "three-star", id: t.unit })),
        ...(reason?.facts ?? []),
        ...(copies ? [{ kind: "copies", copies } as TipFact] : []),
      ],
    };
  }
  function stageOf(step: NoteStep): StageKey {
    return STAGE_KEYS.find((k) => (notes.stages[k] ?? []).includes(step)) ?? "5+";
  }

  // Stage 4: 3-star units no roll looked for, the rest of the board (5-costs wait for Stage 5 on a fast board), and the early units that leave.
  const keepBuying = threeStars.filter((u) => targets.get(u.id) !== 3);
  keepBuying.forEach((u) => named.add(u.id));
  if (keepBuying.length > 0) {
    const copies = copiesSaid ? null : input.copiesForThreeStar;
    copiesSaid = copiesSaid || copies !== null;
    byStage.get("4")!.push({
      text: `If you see more copies of ${names(keepBuying)}, keep buying them: this board wants ${keepBuying.length > 1 ? "them" : "it"} at 3 stars${copies ? `, which takes ${copies} copies` : ""}.`,
      facts: [...unitFacts(keepBuying), ...keepBuying.map((u): TipFact => ({ kind: "three-star", id: u.id })), ...(copies ? [{ kind: "copies", copies } as TipFact] : [])],
    });
  }
  const earlyIds = new Set(input.early.map((u) => u.id));
  const rest = board.filter((u) => !earlyIds.has(u.id) && !named.has(u.id)).sort(byCost);
  const late = rest.filter((u) => fast && u.cost >= 5);
  const middle = rest.filter((u) => !late.includes(u));
  if (middle.length > 0) {
    byStage.get("4")!.push({ text: `Fill the rest of the board with ${names(middle)} as you find ${middle.length > 1 ? "them" : "one"}.`, facts: unitFacts(middle) });
  }
  const leaving = leavingSentence(input, boardIds);
  if (leaving) byStage.get("4")!.push(leaving);

  // Stage 5 and later: last 5-costs, what changes the level, the trait the full board reaches, swaps, extra units.
  const five = byStage.get("5+")!;
  if (late.length > 0) five.push({ text: `Add ${names(late)} when you find ${late.length > 1 ? "them" : "one"}.`, facts: unitFacts(late) });
  five.push(...bigUnitSentences(input, board, spaces));
  const goals = [...byStage.values()].flat().flatMap((s) => s.facts.flatMap((f) => (f.kind === "goal" ? [f] : [])));
  const earlySaid = new Set(namedTraits(uniqueUnits(input.early), input.traits).slice(0, TRAITS_PER_SENTENCE).map((t) => `${t.trait.id}:${t.reaches}`));
  const top = namedTraits(board, input.traits)
    // A trait already aimed at that step or higher is not said again (or contradicted).
    // Only a step of 3 or more is worth a sentence here (a 2-unit step is on with any pair).
    .filter((t) => t.reaches >= 3 && !goals.some((g) => g.traitId === t.trait.id && g.count >= t.reaches) && !earlySaid.has(`${t.trait.id}:${t.reaches}`))
    .slice(0, 1);
  for (const t of top) {
    five.push({ text: `Once the board is full, ${stepWords([t])}.`, facts: [{ kind: "trait", id: t.trait.id, reaches: t.reaches, over: "board" }] });
    const holders = board.filter((u) => u.emblemTraitIds?.includes(t.trait.id));
    if (holders.length === 0) continue;
    const without = reachedAt(
      t.trait.breakpoints,
      traitCounts(board.map((u) => (holders.includes(u) ? { ...u, traitIds: u.traitIds.filter((id) => id !== t.trait.id) } : u))).get(t.trait.id) ?? 0,
    );
    five.push({
      text: `That ${t.trait.name} count includes the emblem in the picture; without one, ${t.trait.name} ${without > 0 ? `stops at its ${without}-unit step` : "is not switched on"}.`,
      facts: [{ kind: "emblem", traitId: t.trait.id, with: t.reaches, without }],
    });
  }
  const allSaid = [...byStage.values()].flat().flatMap((s) => s.facts);
  const levelSaid =
    board.some((u) => (u.slots ?? 1) > 1) ||
    allSaid.some((f) => (f.kind === "timing" || f.kind === "room") && f.level >= spaces) ||
    plan.some((s) => s.facts.some((f) => f.kind === "level" && f.level === spaces));
  if (!levelSaid) {
    five.push({ text: `The full board has ${spaces} units, so keep levelling up to ${spaces}.`, facts: [{ kind: "level", level: spaces, is: "board" }] });
  }
  // A swap for a unit the player was sent looking for (a roll target or a 5-cost to add) is a fallback.
  const searched = new Set([...rollTargets(input, carry).map((u) => u.id), ...targets.keys(), ...late.map((u) => u.id)]);
  five.push(...swapSentences(input, searched), ...extraSentences(input, spaces));

  return finish([{ label: "Plan", sentences: plan }, ...STAGE_KEYS.map((k) => ({ label: STAGE_LABELS[k], sentences: byStage.get(k)! }))]);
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

/** The source's augment kinds in the words the augments lesson uses. */
const AUGMENT_WORDS: Record<string, string> = { ECON: "economy", COMBAT: "combat", ITEMS: "item", EMBLEM: "emblem" };

export function augmentWords(kinds: string[]): string[] {
  return [...new Set(kinds.flatMap((k) => (AUGMENT_WORDS[k] ? [AUGMENT_WORDS[k]] : [])))];
}

/** The fact lines under the steps; each is left out when its facts are missing. */
export function factLines({
  carousel,
  augmentKinds,
  leftOut = 0,
  augmentLine = null,
  derivedPlan = false,
}: {
  carousel: string[];
  augmentKinds: string[];
  leftOut?: number;
  /** The notes' ranked augment line, which replaces the unranked kinds. */
  augmentLine?: string | null;
  /** The stage plan was built from the usual timings (no hand-written plan): say so. */
  derivedPlan?: boolean;
}): string[] {
  const lines: string[] = [];
  if (carousel.length > 0) {
    lines.push(`On the carousel, the round where everyone picks a unit carrying an item, look for ${listWords(carousel)}, in that order.`);
  }
  const words = augmentWords(augmentKinds);
  if (augmentLine) lines.push(augmentLine);
  else if (words.length > 0) lines.push(`Augment kinds that suit it: ${listWords(words)}.`);
  if (leftOut > 0) {
    lines.push(
      `The full board also has ${leftOut === 1 ? "1 piece" : `${leftOut} pieces`} you don't buy from the shop, so the picture leaves ${leftOut === 1 ? "it" : "them"} out.`,
    );
  }
  if (derivedPlan) lines.push("No hand-written plan for this board yet, so its levels follow the usual timings for its play style.");
  return lines;
}

/**
 * Checks a set of steps against the facts they were built from. Returns
 * every problem found (empty when all is well):
 * - nothing on the board went unread (`unread`: an emblem, slot or team
 *   size effect the tips could not count);
 * - each named unit is on the shown board, the early board or an upgrade,
 *   and its name appears in the sentence; every unit of the shown board is
 *   named somewhere, and so is every early unit that leaves it;
 * - each cost claim matches the unit's cost;
 * - each trait claim equals the breakpoint the early units or the board
 *   reach (counting extra slots, trait bonuses and emblems), and the trait's
 *   name appears in the sentence; every trait the early units switch on is
 *   named when there are few enough to fit one sentence;
 * - level claims: the style's level, the reroll level, the team spaces the
 *   board fills (not its unit count), or an upgrade level above that; a
 *   reroll board only says "level up" when the board needs more spaces than
 *   its reroll level; a unit taking more than one space is explained;
 * - the item holder is a unit the source marks as holding items;
 * - each swap goes the source's way (the outgoing unit is on the board, the
 *   incoming one is not), is written incoming-first, and a swap that removes
 *   a unit the Plan sends the player looking for is written as a fallback;
 * - an emblem claim matches the counts with and without it;
 * - 3-star claims match units that are 3-star on the board, and every
 *   3-star unit is mentioned somewhere;
 * - shop odds and copies match the set's odds and the rules;
 * - no sentence and no fact is stated twice on one card;
 * - no item words, no rank talk, no unsupported timing, no sentence over 30 words.
 * With hand-entered notes (the stage walk), also:
 * - the notes' pattern matches the Plan's play style (a fast board is not a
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
 *   level reached by then (5-costs only from Stage 5), and "fills some
 *   shops" only where that step's game text is about the shop;
 * - a fast board's level rounds are rounds the cheat sheet's level guide
 *   gives for that level;
 * - a save is followed by a roll at that round or stage; a backup covers a
 *   roll target with a unit on the board; "no other upgrades" follows a roll;
 *   room for a unit is within the board's spaces.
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
    for (const s of step.sentences) {
      if (seenText.has(s.text)) problems.push(`${step.label}: repeated sentence "${s.text}"`);
      seenText.add(s.text);
      const words = s.text.split(/\s+/).filter(Boolean).length;
      if (words > 30) problems.push(`${step.label}: ${words} words in "${s.text}"`);
      if (/\b(put|equip|slam)\b|\brank|\bmmr\b|\belo\b|\bclimb|\blater on\b|\bstart the game with\b|!/i.test(s.text)) problems.push(`${step.label}: banned wording in "${s.text}"`);
      const hasSlots = s.facts.some((f) => f.kind === "slots");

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
          if (!new RegExp(`level ${f.level}\\b|levelling up to ${f.level}\\b|level up to ${f.level}\\b`).test(s.text)) problems.push(`${step.label}: level ${f.level} is claimed but not written`);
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
          if (!s.text.includes(r)) problems.push(`${step.label}: round ${r} is claimed but not written`);
        };
        if (f.kind === "timing" || f.kind === "roll" || f.kind === "fallback" || f.kind === "skip" || f.kind === "target" || f.kind === "goal" || f.kind === "save" || f.kind === "backup" || f.kind === "room" || f.kind === "streak") {
          if (!notes || !stageKey) problems.push(`${step.label}: a stage-walk fact (${f.kind}) outside the stage walk`);
          else if ("stage" in f && f.stage !== stageKey) problems.push(`${step.label}: a ${f.kind} fact says stage ${f.stage}`);
        }
        if (f.kind === "timing") {
          if (!Number.isInteger(f.level) || f.level < 1 || f.level > 10) problems.push(`${step.label}: level ${f.level} is not 1 to 10`);
          if (f.level < reached) problems.push(`${step.label}: level ${f.level} comes after level ${reached}`);
          reached = Math.max(reached, f.level);
          if (!new RegExp(`\\bto ${f.level}\\b`).test(s.text)) problems.push(`${step.label}: level ${f.level} is claimed but not written`);
          round(f.round, f.stage);
          if (!fast && f.level >= 8 && f.stage !== "5+") problems.push(`${step.label}: a reroll board levels to ${f.level} before Stage 5`);
          // A fast board's level timing agrees with the cheat sheet's level guide.
          const guideRounds = input.levelGuide?.[f.level];
          if (fast && f.round && guideRounds && !guideRounds.includes(f.round)) problems.push(`${step.label}: level ${f.level} at ${f.round} is not a round the level guide gives (${guideRounds.join(", ")})`);
        }
        if (f.kind === "roll") {
          if (reached > 0 && f.level !== reached) problems.push(`${step.label}: rolls at level ${f.level}, but the walk has reached level ${reached}`);
          if (fast && f.level < 8) problems.push(`${step.label}: a fast board rolls at level ${f.level}, below 8`);
          if (!fast && notes && f.level > 7) problems.push(`${step.label}: a reroll board rolls at level ${f.level}, above 7`);
          if (!new RegExp(`level ${f.level}\\b|to ${f.level}\\b`).test(s.text)) problems.push(`${step.label}: roll level ${f.level} is claimed but not written`);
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
          else if (f.stars > 1 && !s.text.includes(`${f.stars} stars`)) problems.push(`${step.label}: ${u.name}'s ${f.stars} stars are claimed but not written`);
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
          if (inName && outName && !s.text.includes(f.ifMissing ? `If you don't find ${outName}, play ${inName} instead` : `${inName} can stand in for ${outName}`)) {
            problems.push(`${step.label}: the swap of ${outName} for ${inName} is not written the right way round`);
          }
          if (searched.has(f.out) && !(f.ifMissing && outName && s.text.includes(`If you don't find ${outName}`))) {
            problems.push(`${step.label}: swaps out ${outName ?? f.out}, which the Plan sends the player looking for, without saying it is a fallback`);
          }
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
    }
  }
  for (const sv of saves) problems.push(`${sv.label}: saves for ${sv.for}, but no roll follows there`);
  const allFacts = everyFact;
  const starred = new Set(allFacts.flatMap((f) => (f.kind === "three-star" ? [f.id] : [])));
  for (const u of board.filter((x) => x.stars >= 3)) if (!starred.has(u.id)) problems.push(`3-star ${u.name} is never mentioned`);
  if (steps.length > 0) {
    for (const u of board) if (!named.has(u.id)) problems.push(`${u.name} is on the board but never named`);
    const leaving = uniqueUnits(input.early).filter((u) => !boardIds.has(u.id));
    if (leaving.length > 0 && !allFacts.some((f) => f.kind === "leaves")) problems.push(`early units ${leaving.map((u) => u.name).join(", ")} leave the board without a word`);
    const earlyOn = namedTraits(uniqueUnits(input.early), input.traits);
    const earlySaid = new Set(allFacts.flatMap((f) => (f.kind === "trait" && f.over === "early" ? [f.id] : [])));
    if (earlyOn.length <= TRAITS_PER_SENTENCE) for (const t of earlyOn) if (!earlySaid.has(t.trait.id)) problems.push(`the early units switch on ${t.trait.name}, but it is not named`);
    for (const u of board.filter((x) => (x.slots ?? 1) > 1)) if (!allFacts.some((f) => f.kind === "slots" && f.id === u.id)) problems.push(`${u.name} takes ${u.slots} spaces, but no step says so`);
    for (const u of board.filter((x) => (x.emblemTraitIds ?? []).length > 0)) {
      for (const id of u.emblemTraitIds!) {
        const counted = allFacts.some((f) => f.kind === "trait" && f.over === "board" && f.id === id);
        if (counted && !allFacts.some((f) => f.kind === "emblem" && f.traitId === id)) problems.push(`a ${id} count includes an emblem, but no step says so`);
      }
    }
  }
  return problems;
}

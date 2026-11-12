/**
 * Hand-entered stage plans for recommended boards: data/sets/<set>/board-notes.json,
 * keyed by the board id in meta-boards.json. Entered by hand from our own-words
 * notes on a hand-written tier list (the site is never fetched), so the file
 * holds structured fields only: the levelling pattern, when to play the board,
 * a list of steps per stage, item holders, augment kinds in priority order and
 * the "Good first board" flag. Every unit, item and trait is a catalogue id;
 * names are looked up when the card is drawn. No fetch script touches the file.
 *
 * This module checks the file's shape and ids (`validateBoardNotes`) and turns
 * conditions and augment kinds into card lines. Pure: no files, no names in code.
 */

export const PATTERNS = ["fast-8-9", "reroll-1", "reroll-2", "reroll-3"] as const;
export type Pattern = (typeof PATTERNS)[number];

export const STAGE_KEYS = ["1-2", "3", "4", "5+"] as const;
export type StageKey = (typeof STAGE_KEYS)[number];

/** Augment kinds the notes rank. */
export const AUGMENT_KINDS = ["ECON", "ITEMS", "COMBAT", "EMBLEM", "REROLL", "TRAIT"] as const;
export type AugmentKind = (typeof AUGMENT_KINDS)[number];

/** A condition for choosing the board ("Play this when"). */
export type PlayWhen =
  /** A finished item built early (a required item; naming it is a condition, not placement). */
  | { kind: "item"; item: string }
  /** Many copies of one item part. */
  | { kind: "parts"; item: string }
  /** Plenty of items in general. */
  | { kind: "items" }
  /** Lots of gold. */
  | { kind: "gold" }
  /** An early copy of a unit. */
  | { kind: "early-unit"; unit: string }
  /** Early units of a trait. */
  | { kind: "early-trait"; trait: string }
  /** An emblem (an item that adds a trait). */
  | { kind: "emblem"; item: string }
  /** An augment of a kind taken early. */
  | { kind: "augment"; augment: AugmentKind }
  /** Able to reach level 9. */
  | { kind: "level-9" };

/** One step of a stage, as entered. Units are catalogue ids. */
export type NoteStep =
  /** Win early fights in a row. */
  | { do: "streak" }
  /** Say who holds the items early (the holder is chosen in lib/boards/tips `itemHolders`). */
  | { do: "holdItems" }
  /** What to do when the plan fails. */
  | { do: "fallback"; if: "items-missing" | "shaky"; by?: string; then: "other-board" | "four-cost-board" }
  /** Aim for a trait step; `why: "shops"` when that step's game text is about shops, `for` units whose copies it helps find. */
  | { do: "trait"; trait: string; count: number; why?: "shops"; for?: string[] }
  /** Level to `to`, at round `at` when given; `ifWinning` when only worth it while winning. */
  | { do: "level"; to: number; at?: string; ifWinning?: true }
  /** Reroll at `level` (at round `at` when given) for units at star levels; `slow` = slow roll; `ordered` = in priority order. */
  | { do: "roll"; level: number; at?: string; slow?: true; ordered?: true; for: { unit: string; stars: number }[] }
  /** Save gold (and health) for a later roll: a round ("4-2") or a stage ("4"). */
  | { do: "save"; for: string }
  /** `unit` at `stars` covers for `for` if it misses its roll target. */
  | { do: "backup"; unit: string; stars: number; for: string }
  /** No other upgrades until the previous roll's targets are done. */
  | { do: "skipLuxury" }
  /** Buy every copy of a key unit: at `stars` it carries the board while you level. */
  | { do: "key"; unit: string; stars: number }
  /** Add units to the board. */
  | { do: "play"; units: string[] }
  /** Add units once at a level. */
  | { do: "add"; units: string[]; atLevel: number };

export type BoardNote = {
  pattern: Pattern;
  beginner: boolean;
  playWhen: PlayWhen[];
  itemHolders: string[];
  stages: Record<StageKey, NoteStep[]>;
  /** Augment kinds, best first; kinds in one group are equal. */
  augmentPriority: AugmentKind[][];
};

/** A usual level timing: reach `level` at round `at`. */
export type Timing = { level: number; at: string };

export type BoardNotesFile = {
  source: string;
  patch: string;
  checkedOn: string;
  /**
   * The same author's usual level timings per pattern (from the levelling
   * guide), used where a board's notes give no level and for boards with no
   * notes at all. Levels go up and rounds go forward.
   */
  timings?: Partial<Record<Pattern, Timing[]>>;
  /** What was left out of the notes and why (for the record; not shown). */
  dropped?: string[];
  boards: Record<string, BoardNote>;
};

/** What the validator needs to know about the catalogue. */
export type NotesCatalogue = {
  unit(id: string): boolean;
  /** Item kind, or null when unknown. */
  item(id: string): { component: boolean; emblem: boolean } | null;
  trait(id: string): { breakpoints: number[] } | null;
  boardIds: Set<string>;
};

const ROUND = /^([1-9])-([1-7])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_LEVEL = 10;
const MAX_CONDITIONS = 3;

/** "4-2" as [stage, round], or null when not a round. */
export function parseRound(text: string): [number, number] | null {
  const m = ROUND.exec(text);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** Whether a round ("4-2") falls in a stage block ("1-2", "3", "4", "5+"). */
export function roundInStage(round: string, stage: StageKey): boolean {
  const r = parseRound(round);
  if (!r) return false;
  if (stage === "1-2") return r[0] <= 2;
  if (stage === "5+") return r[0] >= 5;
  return r[0] === Number(stage);
}

/** Earlier-or-equal order of two rounds. */
export const roundOrder = (a: string, b: string) => {
  const x = parseRound(a);
  const y = parseRound(b);
  return x && y ? x[0] - y[0] || x[1] - y[1] : 0;
};

/**
 * Checks a notes file: every board id is a saved board; unit, item and trait
 * ids resolve; rounds are "stage-round" and sit in their stage block; levels
 * are 1 to 10 and never go down through the stages; stars are 1 to 3; trait
 * counts are a breakpoint; enums are known. Returns the problems (empty when
 * the file is good).
 */
export function validateBoardNotes(file: BoardNotesFile, cat: NotesCatalogue): string[] {
  const problems: string[] = [];
  if (!file.source) problems.push("source is missing");
  if (!file.patch) problems.push("patch is missing");
  if (!DAY.test(file.checkedOn ?? "")) problems.push(`checkedOn "${file.checkedOn}" is not a date`);
  for (const [pattern, list] of Object.entries(file.timings ?? {})) {
    if (!PATTERNS.includes(pattern as Pattern)) problems.push(`timings: pattern "${pattern}" is unknown`);
    let last: Timing | null = null;
    for (const t of list ?? []) {
      if (!Number.isInteger(t.level) || t.level < 1 || t.level > MAX_LEVEL) problems.push(`timings ${pattern}: level ${t.level} is not 1 to ${MAX_LEVEL}`);
      if (!parseRound(t.at)) problems.push(`timings ${pattern}: round "${t.at}" is not stage-round`);
      if (last && (t.level <= last.level || roundOrder(t.at, last.at) <= 0)) problems.push(`timings ${pattern}: level ${t.level} at ${t.at} does not come after level ${last.level} at ${last.at}`);
      last = t;
    }
  }
  for (const [boardId, note] of Object.entries(file.boards ?? {})) {
    const at = (what: string) => problems.push(`${boardId}: ${what}`);
    if (!cat.boardIds.has(boardId)) at("is not a saved board");
    if (!PATTERNS.includes(note.pattern)) at(`pattern "${note.pattern}" is unknown`);
    if (typeof note.beginner !== "boolean") at("beginner must be true or false");
    const unit = (id: string, where: string) => {
      if (!cat.unit(id)) at(`${where}: unit ${id} is not in the catalogue`);
    };
    const trait = (id: string, where: string) => cat.trait(id) ?? (at(`${where}: trait ${id} is not in the catalogue`), null);
    const round = (text: string, stage: StageKey | null, where: string) => {
      if (!parseRound(text)) at(`${where}: round "${text}" is not stage-round`);
      else if (stage && !roundInStage(text, stage)) at(`${where}: round ${text} is not in stage ${stage}`);
    };
    const level = (n: number, where: string) => {
      if (!Number.isInteger(n) || n < 1 || n > MAX_LEVEL) at(`${where}: level ${n} is not 1 to ${MAX_LEVEL}`);
    };

    if (!Array.isArray(note.playWhen) || note.playWhen.length === 0 || note.playWhen.length > MAX_CONDITIONS) at(`playWhen needs 1 to ${MAX_CONDITIONS} conditions`);
    for (const c of note.playWhen ?? []) {
      const where = `playWhen ${c.kind}`;
      if (c.kind === "item" || c.kind === "parts" || c.kind === "emblem") {
        const item = cat.item(c.item);
        if (!item) at(`${where}: item ${c.item} is not in the catalogue`);
        else if (c.kind === "parts" && !item.component) at(`${where}: ${c.item} is not an item part`);
        else if (c.kind === "item" && (item.component || item.emblem)) at(`${where}: ${c.item} is not a finished item`);
        else if (c.kind === "emblem" && !item.emblem) at(`${where}: ${c.item} is not an emblem`);
      } else if (c.kind === "early-unit") unit(c.unit, where);
      else if (c.kind === "early-trait") trait(c.trait, where);
      else if (c.kind === "augment") {
        if (!AUGMENT_KINDS.includes(c.augment)) at(`${where}: augment kind ${c.augment} is unknown`);
      } else if (!["items", "gold", "level-9"].includes((c as { kind: string }).kind)) at(`condition kind ${(c as { kind: string }).kind} is unknown`);
    }
    for (const id of note.itemHolders ?? []) unit(id, "itemHolders");

    let lastLevel = 0;
    let lastRound = "";
    for (const key of Object.keys(note.stages ?? {})) if (!STAGE_KEYS.includes(key as StageKey)) at(`stage "${key}" is unknown`);
    for (const stage of STAGE_KEYS) {
      const steps = note.stages?.[stage];
      if (!Array.isArray(steps)) {
        at(`stage ${stage} is missing`);
        continue;
      }
      steps.forEach((step, i) => {
        const where = `stage ${stage} step ${i + 1} (${step.do})`;
        const rounds: string[] = [];
        if (step.do === "level") {
          level(step.to, where);
          if (step.to < lastLevel) at(`${where}: level ${step.to} comes after level ${lastLevel}`);
          lastLevel = Math.max(lastLevel, step.to);
          if (step.at) rounds.push(step.at);
        } else if (step.do === "roll") {
          level(step.level, where);
          if (step.at) rounds.push(step.at);
          if (!Array.isArray(step.for) || step.for.length === 0) at(`${where}: needs units to roll for`);
          for (const t of step.for ?? []) {
            unit(t.unit, where);
            if (![1, 2, 3].includes(t.stars)) at(`${where}: ${t.stars} stars is not 1 to 3`);
          }
        } else if (step.do === "trait") {
          const t = trait(step.trait, where);
          if (t && !t.breakpoints.includes(step.count)) at(`${where}: ${step.count} is not a step of ${step.trait}`);
          for (const id of step.for ?? []) unit(id, where);
          if (step.why !== undefined && step.why !== "shops") at(`${where}: reason ${step.why} is unknown`);
        } else if (step.do === "fallback") {
          if (!["items-missing", "shaky"].includes(step.if) || !["other-board", "four-cost-board"].includes(step.then)) at(`${where}: unknown fallback`);
          if (step.by) round(step.by, stage, where);
        } else if (step.do === "save") {
          if (!parseRound(step.for) && !STAGE_KEYS.includes(step.for as StageKey)) at(`${where}: "${step.for}" is neither a round nor a stage`);
        } else if (step.do === "key") {
          unit(step.unit, where);
          if (![1, 2, 3].includes(step.stars)) at(`${where}: ${step.stars} stars is not 1 to 3`);
        } else if (step.do === "backup") {
          unit(step.unit, where);
          unit(step.for, where);
          if (![1, 2, 3].includes(step.stars)) at(`${where}: ${step.stars} stars is not 1 to 3`);
        } else if (step.do === "play" || step.do === "add") {
          if (!Array.isArray(step.units) || step.units.length === 0) at(`${where}: needs units`);
          for (const id of step.units ?? []) unit(id, where);
          if (step.do === "add") level(step.atLevel, where);
        } else if (step.do !== "streak" && step.do !== "holdItems" && step.do !== "skipLuxury") {
          at(`${where}: unknown step`);
        }
        for (const r of rounds) {
          round(r, stage, where);
          if (!parseRound(r)) continue;
          if (lastRound && roundOrder(r, lastRound) < 0) at(`${where}: round ${r} comes after ${lastRound}`);
          else lastRound = r;
        }
      });
    }

    if (!Array.isArray(note.augmentPriority)) at("augmentPriority must be a list");
    const seen = new Set<string>();
    for (const group of note.augmentPriority ?? []) {
      for (const kind of group) {
        if (!AUGMENT_KINDS.includes(kind)) at(`augment kind ${kind} is unknown`);
        if (seen.has(kind)) at(`augment kind ${kind} is listed twice`);
        seen.add(kind);
      }
    }
  }
  return problems;
}

/** Names the condition lines need, looked up by the caller. */
export type NameOf = (id: string) => string;

const AUGMENT_WORDS: Record<AugmentKind, string> = {
  ECON: "economy",
  ITEMS: "item",
  COMBAT: "combat",
  EMBLEM: "emblem",
  REROLL: "reroll",
  TRAIT: "trait",
};

/** "a Sword" / "an Emblem". */
const article = (word: string) => `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;

/** "Play this when" lines, each finishing "Play this when ...". */
export function playWhenLines(conditions: PlayWhen[], name: NameOf): string[] {
  return conditions.map((c) => {
    switch (c.kind) {
      case "item":
        return `you've built ${name(c.item)} early, because the carry leans on it`;
      case "parts":
        return `you keep picking up ${name(c.item)}s (an item part)`;
      case "items":
        return "you've collected plenty of items";
      case "gold":
        return "you've saved up a lot of gold, because this board spends a lot on rerolls";
      case "early-unit":
        return `you find ${name(c.unit)} early`;
      case "early-trait":
        return `your early units are mostly ${name(c.trait)}`;
      case "emblem":
        return `you hold ${article(name(c.item))} (an item that adds a trait), which makes it much stronger`;
      case "augment":
        return `you've taken ${article(AUGMENT_WORDS[c.augment])} augment early`;
      case "level-9":
        return "you expect to reach level 9, because it falls short if you get stuck at 8";
    }
  });
}

const listWords = (words: string[], joiner = "and") =>
  words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} ${joiner} ${words[words.length - 1]}`;

/** The augment fact line in priority order ("item or emblem first, then economy, then combat"). */
export function augmentPriorityLine(groups: AugmentKind[][]): string | null {
  const words = groups.map((g) => listWords(g.map((k) => AUGMENT_WORDS[k]), "or")).filter(Boolean);
  if (words.length === 0) return null;
  if (words.length === 1) return `Augment kinds that suit it: ${words[0]}.`;
  return `Augment kinds that suit it, best first: ${words[0]}, then ${words.slice(1).join(", then ")}.`;
}

/**
 * The augment picture's logic: the choose-one-of-three moment. Each situation
 * is a concrete moment at an augment round (stage, health, gold, level,
 * streak, the board and bench) and offers three augments of one tier, one per
 * kind the lesson names: economy, combat or item, and trait or "direction".
 * A reroll swaps a card for the next augment of the same kind and tier.
 * `fitOf` marks each card best, okay or poor from the lesson's own rules.
 * They are tendencies (owner, 2026-11-15): each moment states the facts that
 * make its best card clearly best, and the other cards stay "okay" unless the
 * moment shows why they don't fit.
 *
 * - low health: fight now (combat and item cards);
 * - healthy at the first augment round with a reason to save (a strong
 *   opening, or a plan to save), or healthy and ahead: economy;
 * - a trait your final board is built around (the moment marks it
 *   `committed`): that trait's augment. A trait that is on is not a plan by
 *   itself (owner, 2026-11-15): units played because they are strong now
 *   are not units played because they are part of your final board, so
 *   without the mark a trait card is at most okay;
 * - a strong trait board kept for now, before a planned move to another
 *   board ("temporary", healthy): economy, which pays for the move;
 * - a trait on but no decision yet whether to keep it ("flexible"): a card
 *   that helps whichever board you end with (combat or item);
 * - pairs on the bench: rerolls;
 * - no plan yet: a direction augment (units or emblems to build around);
 * - an emblem card is never poor by itself, only at low health, where its
 *   slow payoff is the moment's stated reason; a trait card for a trait you
 *   don't play is okay at the first round or with no plan when your units,
 *   with the ones the card gives, switch its trait on, and poor otherwise;
 * - at the last augment round the team plan decides (owner, 2026-11-14):
 *   important units missing key items: an item card ("late-items", which
 *   comes before the board's plan); otherwise level 9 for 5-cost units:
 *   economy ("late-nine"), a reroll or level 8 board: combat ("late-fight").
 *   The validator checks the plan against the saved board's play style.
 *
 * Real augments come from data/sets/<set>/augment-examples.json, chosen by
 * hand and checked here (`validateAugmentExamples`) against the set data and
 * data/rules.json: every card must be able to appear at its moment's round
 * (set-details.json augmentPool.rounds) and share the moment's tier, as the
 * game offers one tier per pick; ./augment-examples turns the file into the
 * picture's view.
 * A set without the file gets `GENERIC_VIEW`: one plain card per kind and
 * three abstract situations. No names in code. Nothing here reads a live game.
 */

import type { UnitView } from "@/lib/sets/catalog";

/** The three cards of an offer, one per kind the lesson names. */
export const SLOTS = ["economy", "fight", "plan"] as const;
export type Slot = (typeof SLOTS)[number];

export const AUGMENT_KINDS = ["economy", "combat", "item", "trait", "direction"] as const;
export type AugmentKind = (typeof AUGMENT_KINDS)[number];

/** Which slot each kind fills. */
export const SLOT_OF: Record<AugmentKind, Slot> = { economy: "economy", combat: "fight", item: "fight", trait: "plan", direction: "plan" };

/** What an economy augment pays in (the lesson's "Kinds of economy"). */
export const PAYS = ["gold", "xp", "rerolls", "units"] as const;
export type Pays = (typeof PAYS)[number];

export const RULES = ["early", "ahead", "low", "trait", "temporary", "flexible", "pairs", "no-plan", "late-nine", "late-fight", "late-items"] as const;
export type Rule = (typeof RULES)[number];

/** The rules for the last augment round, where the team plan decides: the card kind each one wants. */
export const LATE_RULES = { "late-nine": "economy", "late-fight": "combat", "late-items": "item" } as const satisfies Partial<Record<Rule, AugmentKind>>;
const isLate = (rule: Rule): rule is keyof typeof LATE_RULES => rule in LATE_RULES;

export const TIERS = ["silver", "gold", "prismatic"] as const;
export type Tier = (typeof TIERS)[number];

export type Fit = "best" | "okay" | "poor";

/** The words before a card's reason in the caption. */
export const FIT_WORD: Record<Fit, string> = { best: "Best fit", okay: "Okay", poor: "Poor fit" };

/**
 * What the fit of a card depends on: its kind, what an economy card pays in,
 * and for a trait card whether the board plays that trait (has at least the
 * trait's first step on), whether it could start it (the units on the
 * board and bench, with the units the card gives, reach the first step), and
 * whether the moment marks its trait as the one the final board is built
 * around (`committed`).
 */
export type FitInput = { kind: AugmentKind; pays?: Pays; playsTrait?: boolean; startsTrait?: boolean; committed?: boolean };

/** How well a card fits a situation's rule (see the module note). */
export function fitOf(rule: Rule, card: FitInput): Fit {
  const fights = card.kind === "combat" || card.kind === "item";
  if (card.kind === "trait" && !card.playsTrait) {
    // A trait you don't play yet can still set a direction while the board is open, if your units and the card's own can switch it on.
    return (rule === "early" || rule === "no-plan") && card.startsTrait ? "okay" : "poor";
  }
  switch (rule) {
    case "low":
      // Low health is the stated reason an emblem's slow payoff falls short.
      return fights ? "best" : card.kind === "trait" ? "okay" : "poor";
    case "early":
    case "ahead":
      return card.kind === "economy" ? "best" : "okay";
    case "trait":
      // Only the trait the final board is built around: a trait that is merely on helps now, but is not the plan.
      return card.kind === "trait" && card.committed ? "best" : "okay";
    case "temporary":
      return card.kind === "economy" ? "best" : "okay";
    case "flexible":
      return fights ? "best" : "okay";
    case "pairs":
      return card.kind === "economy" && card.pays === "rerolls" ? "best" : "okay";
    case "no-plan":
      return card.kind === "direction" ? "best" : "okay";
    case "late-nine":
    case "late-fight":
    case "late-items":
      return card.kind === LATE_RULES[rule] ? "best" : "okay";
  }
}

/** A card as the picture draws it. */
export type AugmentCardView = {
  id: string;
  name: string;
  /** What it does, short (our words, or the game's text when short). */
  short: string;
  /** The game's full text, shown when the card is picked; null when `short` is all there is. */
  full: string | null;
  tier: Tier | null;
  /** Its icon, or null (a placeholder in the game files): the card draws `traitIcon` or a glyph instead. */
  imageUrl: string | null;
  kind: AugmentKind;
  pays?: Pays;
  /** The trait a trait card boosts. */
  trait?: { name: string; iconUrl: string | null };
  fit: Fit;
  /** One line on why it fits or not, in the coach's voice. */
  why: string;
};

export type SituationFacts = { round: string; health: number; gold: number; level: number; streak: number };

export type SituationView = {
  id: string;
  label: string;
  rule: Rule;
  /** What the player sees; null in the generic picture, which has `text` instead. */
  facts: SituationFacts | null;
  /** One sentence for the generic picture. */
  text?: string;
  board: UnitView[];
  bench: UnitView[];
  /** Traits switched on, with their counts, most units first. */
  traitsOn: { name: string; count: number }[];
  /** Cards per slot: the first is offered, a reroll moves to the next. */
  offers: Record<Slot, AugmentCardView[]>;
  /** Asked in the augment quiz only: the lesson picture leaves it out (`lessonAugmentView`). */
  quizOnly?: true;
  /** The moment's quiz question (augment-examples.json `quiz`), when it has one; the lesson picture shows only its situation line. */
  quiz?: {
    offer: AugmentCardView[];
    best: string;
    notes: Record<string, string>;
    takeaway: string;
    difficulty: 1 | 2 | 3;
    situation: string;
    question: string;
    objective: Objective;
    /** The units to picture (only when the block flags a board), those marked, and the traits listed with their counts. */
    board?: { units: UnitView[]; marked: string[]; traits: { name: string; count: number }[] };
  };
};

export type AugmentChoiceView = { real: boolean; situations: SituationView[] };

/** The card a slot shows after `rerolls` rerolls. */
export function cardAt(cards: AugmentCardView[], rerolls: number): AugmentCardView {
  return cards[rerolls % cards.length];
}

/** Stage-round names such as "2-1" from the rules text ("2-1, 3-2 and 4-2"). */
export function augmentRoundList(text: string): string[] {
  return text.match(/\d+-\d+/g) ?? [];
}

/** "3 wins in a row", "2 losses in a row", "No streak". */
export function streakWords(streak: number): string {
  if (streak === 0) return "No streak";
  const n = Math.abs(streak);
  return streak > 0 ? `${n} ${n === 1 ? "win" : "wins"} in a row` : `${n} ${n === 1 ? "loss" : "losses"} in a row`;
}

// ---------------------------------------------------------------------------
// Generic picture, for a set without augment-examples.json: one plain card per
// kind, a made-up situation per rule, and the same fit rules.

type GenericCard = Omit<AugmentCardView, "fit" | "why" | "id" | "tier" | "imageUrl" | "full"> & { key: string; playsTrait?: boolean; committed?: boolean };

const GENERIC_CARDS: Record<Slot, GenericCard[]> = {
  economy: [
    { key: "gold", kind: "economy", pays: "gold", name: "Economy", short: "More gold in later rounds." },
    { key: "units", kind: "economy", pays: "units", name: "Economy", short: "Free units later in the game." },
  ],
  fight: [
    { key: "damage", kind: "combat", name: "Combat", short: "Your units deal more damage, starting now." },
    { key: "tough", kind: "combat", name: "Combat", short: "Your units are tougher, starting now." },
  ],
  plan: [
    { key: "on", kind: "trait", name: "Trait", short: "Boosts the trait your final board is built around.", playsTrait: true, committed: true },
    { key: "off", kind: "trait", name: "Trait", short: "Boosts a trait you do not play.", playsTrait: false },
  ],
};

const GENERIC_SITUATIONS: { id: string; rule: Rule; label: string; text: string; why: Record<string, string> }[] = [
  {
    id: "low",
    rule: "low",
    label: "Moment 1",
    text: "You are low on health and losing fights.",
    why: {
      gold: "gold later helps only if you live that long. Combat helps most when you are losing.",
      units: "free units later help only if you live that long. Combat helps most when you are losing.",
      damage: "low on health, you need to win fights soon, and combat helps right away.",
      tough: "low on health, you need to win fights soon, and combat helps right away.",
      on: "it boosts the board you have, which helps a little now. Combat helps more when you are losing.",
      off: "a boost for a trait you do not play sounds strong but helps little. Pick one that fits your board, or reroll.",
    },
  },
  {
    id: "ahead",
    rule: "ahead",
    label: "Moment 2",
    text: "You are healthy and winning early.",
    why: {
      gold: "healthy and ahead, you can afford to invest, and economy pays off later.",
      units: "healthy and ahead, you can afford to invest, and economy pays off later.",
      damage: "you are already winning. Healthy and ahead is a good time for economy.",
      tough: "you are already winning. Healthy and ahead is a good time for economy.",
      on: "it helps if you keep that trait. Healthy and ahead, economy can pay off even more.",
      off: "a boost for a trait you do not play sounds strong but helps little. Pick one that fits your board, or reroll.",
    },
  },
  {
    id: "trait",
    rule: "trait",
    label: "Moment 3",
    text: "You've decided your final board is built around one trait, and your health is fine.",
    why: {
      gold: "economy is fine while your health is good, but taking only economy augments is risky.",
      units: "economy is fine while your health is good, but taking only economy augments is risky.",
      damage: "stronger fights always help. A boost for your trait fits even better.",
      tough: "stronger fights always help. A boost for your trait fits even better.",
      on: "it boosts the trait your final board is built around, so it helps every fight from now on.",
      off: "a boost for a trait you do not play sounds strong but helps little. Pick one that fits your board, or reroll.",
    },
  },
];

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const GENERIC_VIEW: AugmentChoiceView = {
  real: false,
  situations: GENERIC_SITUATIONS.map((s) => ({
    id: s.id,
    label: s.label,
    rule: s.rule,
    facts: null,
    text: s.text,
    board: [],
    bench: [],
    traitsOn: [],
    offers: Object.fromEntries(
      SLOTS.map((slot) => [
        slot,
        GENERIC_CARDS[slot].map(({ key, playsTrait, committed, ...card }) => ({
          ...card,
          id: `${slot}-${key}`,
          tier: null,
          imageUrl: null,
          full: null,
          fit: fitOf(s.rule, { kind: card.kind, pays: card.pays, playsTrait, committed }),
          why: cap(s.why[key]),
        })),
      ]),
    ) as Record<Slot, AugmentCardView[]>,
  })),
};

// ---------------------------------------------------------------------------
// The hand-entered file and its checks.

export type ExampleAugment = {
  kind: AugmentKind;
  /** Economy cards: what it pays in. */
  pays?: Pays;
  /** Trait cards: the trait id it boosts. */
  trait?: string;
  /** Trait cards: the units it gives (ids), when its game text names them. */
  gives?: string[];
  /** What it does, short: our own words without changing the facts, or the game's text when short. */
  short: string;
};

export type ExampleOffer = { id: string; why: string };

/** The one thing an augment question teaches (one situation, one decision, one objective). */
export const OBJECTIVES = ["economy", "stabilizing", "strength-now", "itemization", "team-direction", "trait", "rerolls"] as const;
export type Objective = (typeof OBJECTIVES)[number];

/** The augment quiz's question when a block gives none. */
export const DEFAULT_AUGMENT_QUESTION = "Which augment do you take?";

/** Sentences in a piece of text (ends at ., ! or ? followed by a space or the end). */
export const sentenceCount = (text: string): number => text.trim().split(/(?<=[.!?])\s+/).filter(Boolean).length;

/**
 * A moment's quiz question (the augment quiz; the lesson picture shows only
 * its situation line): one situation, one decision, one objective. The `situation` holds only
 * the facts the decision needs, in one or two short sentences (the quiz shows
 * no facts row); then a direct question, one card per slot, the one best card
 * by `fitOf`, a note on each other card and a takeaway. A board is pictured
 * only when the block flags one, because seeing it is needed to answer.
 */
export type AugmentQuizBlock = {
  offer: [string, string, string];
  best: string;
  /** Why each other card is weaker here; the best card's note (why it wins) may be left out when the moment's offers give its reason. */
  notes: Record<string, string>;
  takeaway: string;
  /** 1 = one idea, 2 = two, 3 = several combined; 2 when left out. */
  difficulty?: 1 | 2 | 3;
  /** One or two short sentences with only the facts the decision needs. */
  situation: string;
  /** The direct question; `DEFAULT_AUGMENT_QUESTION` when left out. */
  question?: string;
  objective: Objective;
  /** Picture a board only when seeing it is needed: the units that matter (from the moment's board), those to mark, and trait ids to list. */
  board?: { units: string[]; marked?: string[]; traits?: string[] };
};

export type ExampleSituation = {
  id: string;
  label: string;
  rule: Rule;
  tier: Tier;
  round: string;
  health: number;
  gold: number;
  level: number;
  /** Wins in a row (positive) or losses in a row (negative); 0 for none. */
  streak: number;
  /** The saved recommended board (meta-boards.json id) the units are taken from. */
  from: string;
  board: string[];
  bench: string[];
  /** The trait the board plays: for the "trait" rule, and the trait kept for now in "temporary" and "flexible". */
  trait?: string;
  /**
   * The moment says `trait` is part of the planned final board (owner, 2026-11-15): only then is that trait's card the best
   * fit. The "trait" rule needs it; "temporary" and "flexible" boards play the trait now without it.
   */
  committed?: boolean;
  offers: Record<Slot, ExampleOffer[]>;
  quiz?: AugmentQuizBlock;
  /** A moment for the augment quiz only, kept out of the lesson picture; it must have a quiz block. */
  quizOnly?: boolean;
};

export type AugmentExamplesFile = {
  _note?: string;
  _sources?: Record<string, string>;
  checkedOn: string;
  /** Augment ids never to use (each with its reason in `_note`). */
  avoid?: string[];
  augments: Record<string, ExampleAugment>;
  situations: ExampleSituation[];
};

/** What the checks need from the set data. */
export type ExamplesCatalogue = {
  augment(id: string): { name: string; tier: Tier | null; text: string; placeholderIcon: boolean; rounds: string[] | null } | null;
  unit(id: string): { traits: string[]; name?: string } | null;
  trait(id: string): { name: string; breakpoints: number[] } | null;
  /** Every trait name in the set. */
  traitNames: string[];
  /** Every unit name in the set. */
  unitNames: string[];
  /** Every item name in the set (parts, finished, radiant, artifacts). */
  itemNames: string[];
  /** The units a saved board uses (final, early and late upgrades), or null for an unknown board. */
  boardUnits(id: string): Set<string> | null;
  /** A saved board's play style (meta-boards.json guide.style: "reroll" or "fast-level", and the level it levels to), or null when unknown. */
  boardStyle(id: string): { kind: string; level?: number } | null;
};

/** The rules the checks read from data/rules.json. */
export type ExampleRules = {
  augmentRounds: string;
  startingHealth: number;
  eliminatedAtHealth: number;
  maxLevel: number;
  benchSize: number;
  carouselRound: number;
  monsterRound: number;
  playerDamageBaseByStage: number[];
  playerDamagePerUnit: number;
};

/** Teaching lines the situations must sit clearly on one side of (the quiz's level-or-roll guide uses the same). */
export const SITUATION_GUIDE = {
  /** At or below: low health, fight now. */
  lowHealth: 40,
  /** At or above: healthy, economy can pay off. */
  healthy: 60,
  /** This many pairs or more counts as "several pairs". */
  severalPairs: 2,
  /** A win streak this long or longer counts as ahead. */
  aheadStreak: 3,
  /** Longest short text on a card, in characters. */
  shortChars: 90,
  /** Most sentences in a quiz block's situation. */
  situationSentences: 2,
} as const;

/** Text clues per kind: a light check that a label does not contradict the game text. */
const KIND_CLUE: Record<Exclude<AugmentKind, "trait" | "direction">, RegExp> = {
  economy: /\b(gold|xp|experience|rerolls?|refresh(es)?|champions?)\b/i,
  combat: /\b(health|damage|armor|magic resist|attack speed|ability power|omnivamp|critical|mana|durability|shield)\b/i,
  item: /\b(items?|components?|anvils?|artifacts?)\b/i,
};
const PAYS_CLUE: Record<Pays, RegExp> = {
  gold: /\bgold\b/i,
  xp: /\b(xp|experience)\b/i,
  rerolls: /\b(rerolls?|refresh(es)?)\b/i,
  units: /\bchampions?\b/i,
};

const has = (text: string, name: string) => new RegExp(`(^|[^\\w'])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\w'])`, "i").test(text);
const numbers = (text: string): string[] => text.match(/\d+(\.\d+)?/g) ?? [];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The player fights before a round, as the stage of each fight (oldest
 * first): stage 1 has none (monster rounds), later stages fight every round
 * but the carousel and the monster round. The augment round itself is not
 * counted, as the pick comes before its fight.
 */
export function fightsBefore(round: string, rules: Pick<ExampleRules, "carouselRound" | "monsterRound">): number[] {
  const m = /^(\d+)-(\d+)$/.exec(round);
  if (!m) return [];
  const [stage, at] = [Number(m[1]), Number(m[2])];
  const out: number[] = [];
  for (let s = 2; s <= stage; s++) {
    const last = s < stage ? Math.max(rules.carouselRound, rules.monsterRound) : at - 1;
    for (let r = 1; r <= last; r++) if (r !== rules.carouselRound && r !== rules.monsterRound) out.push(s);
  }
  return out;
}

/** Trait counts for a board (each unit once), as trait id → count. */
export function traitCounts(board: string[], unitTraits: (id: string) => string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of new Set(board)) for (const t of unitTraits(id)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return counts;
}

/** Whether a board plays a trait: at least its first step on. */
export function plays(counts: Map<string, number>, breakpoints: number[], traitId: string): boolean {
  return breakpoints.length > 0 && (counts.get(traitId) ?? 0) >= breakpoints[0];
}

/**
 * What `fitOf` needs about a card in a moment: for a trait card, whether the
 * board plays its trait, whether the board and bench with the units the
 * card gives would switch it on, and whether the moment marks its trait as
 * the final board's.
 */
export function fitInput(
  entry: Pick<ExampleAugment, "kind" | "pays" | "trait" | "gives">,
  s: Pick<ExampleSituation, "board" | "bench"> & Partial<Pick<ExampleSituation, "trait" | "committed">>,
  unitTraits: (id: string) => string[],
  breakpoints: (traitId: string) => number[],
): FitInput {
  if (!entry.trait) return { kind: entry.kind, pays: entry.pays };
  const steps = breakpoints(entry.trait);
  return {
    kind: entry.kind,
    pays: entry.pays,
    playsTrait: plays(traitCounts(s.board ?? [], unitTraits), steps, entry.trait),
    startsTrait: plays(traitCounts([...(s.board ?? []), ...(s.bench ?? []), ...(entry.gives ?? [])], unitTraits), steps, entry.trait),
    committed: s.committed === true && s.trait === entry.trait,
  };
}

/**
 * Checks an examples file: every augment id is in the set data with a tier,
 * is not on the file's avoid list, every card offered (rerolls and quiz
 * cards too) can appear at its moment's round (the set's augment rounds; an
 * augment whose rounds are unknown can't be checked, so it fails),
 * and (except trait cards) a real icon, its kind matches its game text and
 * its short text adds no numbers; every situation's facts agree with
 * data/rules.json (an augment round, health no higher than its loss streak
 * allows and no lower than its fights allow, a streak no longer than the
 * fights so far, a team no bigger than the level, a bench that fits) and with
 * its rule; its units come from the saved board it names; each slot's cards
 * are of that slot's kind and the situation's tier; and the three cards on
 * offer have exactly one best fit. A quiz block offers one card per slot of
 * the moment's tier, and `best` is the only one `fitOf` rates best (so the
 * quiz agrees with the lesson); the other cards have notes; the situation
 * is one or two sentences, and a pictured board's units, marks and traits
 * are the moment's. Returns the problems (empty when good).
 */
export function validateAugmentExamples(file: AugmentExamplesFile, cat: ExamplesCatalogue, rules: ExampleRules): string[] {
  const problems: string[] = [];
  const say = (where: string, what: string) => problems.push(`${where}: ${what}`);
  if (!DAY.test(file.checkedOn ?? "")) say("file", `checkedOn "${file.checkedOn}" is not a date`);
  const augments = file.augments ?? {};
  const used = new Set<string>();

  for (const [id, entry] of Object.entries(augments)) {
    const where = `augment ${id}`;
    const saved = cat.augment(id);
    if (!saved) {
      say(where, "is not in the set data");
      continue;
    }
    if (file.avoid?.includes(id)) say(where, "is on the file's avoid list");
    if (!saved.tier) say(where, "has no tier in the set data");
    if (!AUGMENT_KINDS.includes(entry.kind)) say(where, `kind "${entry.kind}" is unknown`);
    if (saved.placeholderIcon && entry.kind !== "trait") say(where, "has no real icon; pick one that has");
    if (!entry.short?.trim()) say(where, "short text is missing");
    else if (entry.short.length > SITUATION_GUIDE.shortChars) say(where, `short text is longer than ${SITUATION_GUIDE.shortChars} characters`);
    const text = saved.text;
    for (const n of numbers(entry.short ?? "")) if (!numbers(text).includes(n)) say(where, `short text says ${n}, which the game text does not`);
    if ((entry.kind === "economy") !== (entry.pays !== undefined)) say(where, "pays is given for economy cards only, and always for them");
    if ((entry.kind === "trait") !== (entry.trait !== undefined)) say(where, "trait is given for trait cards only, and always for them");
    if (entry.gives !== undefined && entry.kind !== "trait") say(where, "gives is for trait cards only");
    for (const unitId of entry.gives ?? []) {
      const unit = cat.unit(unitId);
      if (!unit) say(where, `gives ${unitId}, which is not in the set data`);
      else if (unit.name && !has(text, unit.name)) say(where, `gives ${unit.name}, which its game text does not name`);
    }
    if (entry.pays !== undefined && !PAYS.includes(entry.pays)) say(where, `pays "${entry.pays}" is unknown`);
    if (entry.kind === "economy" || entry.kind === "combat") {
      if (!KIND_CLUE[entry.kind].test(text)) say(where, `labelled ${entry.kind}, but its text has no ${entry.kind} words`);
    }
    if (entry.pays && PAYS.includes(entry.pays) && !PAYS_CLUE[entry.pays].test(text)) say(where, `pays ${entry.pays}, but its text does not mention it`);
    if (entry.kind === "item" && !KIND_CLUE.item.test(text) && !cat.itemNames.some((n) => has(text, n))) say(where, "labelled item, but its text names no item");
    if (entry.kind === "trait" && entry.trait) {
      const trait = cat.trait(entry.trait);
      if (!trait) say(where, `trait ${entry.trait} is not in the set data`);
      // Its text names the trait, or every unit it gives (two or more) plays it.
      else if (!has(text, trait.name) && !((entry.gives?.length ?? 0) >= 2 && entry.gives!.every((u) => cat.unit(u)?.traits.includes(entry.trait!))))
        say(where, `labelled a ${trait.name} augment, but its text does not name ${trait.name} and the units it gives are not all ${trait.name}`);
    }
    if (entry.kind === "direction") {
      const units = cat.unitNames.filter((n) => has(text, n)).length;
      if (!/emblem/i.test(text) && !cat.traitNames.some((n) => has(text, n)) && units < 2) say(where, "labelled direction, but its text gives no emblem, trait or units");
    }
  }

  const ids = new Set<string>();
  const firstRound = augmentRoundList(rules.augmentRounds)[0];
  const lastRound = augmentRoundList(rules.augmentRounds).slice(-1)[0];
  for (const s of file.situations ?? []) {
    const where = `situation ${s.id}`;
    // The game offers each augment only at its own augment rounds: a card that can't appear at this round makes the moment impossible.
    const availability = (at: string, what: string, rounds: string[] | null) => {
      if (!rounds) say(at, `${what} has no augment rounds in the set data, so it can't be checked for ${s.round}`);
      else if (!rounds.includes(s.round)) say(at, `${what} can't appear at ${s.round} (only ${rounds.join(", ") || "no augment round"})`);
    };
    if (!s.id || ids.has(s.id)) say(where, "id is missing or repeated");
    ids.add(s.id);
    if (!s.label?.trim()) say(where, "label is missing");
    if (!RULES.includes(s.rule)) say(where, `rule "${s.rule}" is unknown`);
    if (!TIERS.includes(s.tier)) say(where, `tier "${s.tier}" is unknown`);

    // Facts against the rules.
    const fights = fightsBefore(s.round, rules);
    if (!augmentRoundList(rules.augmentRounds).includes(s.round)) say(where, `round ${s.round} is not an augment round (${rules.augmentRounds})`);
    const int = (n: unknown) => typeof n === "number" && Number.isInteger(n);
    if (!int(s.health) || s.health <= rules.eliminatedAtHealth || s.health > rules.startingHealth)
      say(where, `health ${s.health} is not above ${rules.eliminatedAtHealth} and at most ${rules.startingHealth}`);
    if (!int(s.gold) || s.gold < 0) say(where, `gold ${s.gold} is not a whole number of 0 or more`);
    if (!int(s.level) || s.level < 1 || s.level > rules.maxLevel) say(where, `level ${s.level} is not 1 to ${rules.maxLevel}`);
    if (!int(s.streak) || Math.abs(s.streak) > fights.length) say(where, `a streak of ${s.streak} is longer than the ${fights.length} player fights before ${s.round}`);
    const base = (stage: number) => rules.playerDamageBaseByStage[Math.min(stage, rules.playerDamageBaseByStage.length) - 1] ?? 0;
    const mostLost = fights.reduce((sum, stage) => sum + base(stage) + rules.playerDamagePerUnit * rules.maxLevel, 0);
    if (s.health < rules.startingHealth - mostLost) say(where, `health ${s.health} is lower than ${fights.length} player fights can take you`);
    if (s.streak < 0) {
      const leastLost = fights.slice(s.streak).reduce((sum, stage) => sum + base(stage) + rules.playerDamagePerUnit, 0);
      if (s.health > rules.startingHealth - leastLost) say(where, `health ${s.health} is higher than ${-s.streak} lost fights allow`);
    }

    // Units: from the named board, fit the level and the bench, no unit with three copies.
    const pool = cat.boardUnits(s.from);
    if (!pool) say(where, `board ${s.from} is not a saved board`);
    const board = s.board ?? [];
    const bench = s.bench ?? [];
    for (const id of [...board, ...bench]) {
      if (!cat.unit(id)) say(where, `unit ${id} is not in the set data`);
      else if (pool && !pool.has(id)) say(where, `unit ${id} is not on board ${s.from}`);
    }
    if (board.length === 0 || board.length > s.level) say(where, `${board.length} units on the board does not fit level ${s.level}`);
    if (new Set(board).size !== board.length) say(where, "a unit is on the board twice");
    if (bench.length > rules.benchSize) say(where, `${bench.length} units do not fit a bench of ${rules.benchSize}`);
    const copies = new Map<string, number>();
    for (const id of [...board, ...bench]) copies.set(id, (copies.get(id) ?? 0) + 1);
    for (const [id, n] of copies) if (n >= 3) say(where, `${n} copies of ${id} would have combined`);
    const pairs = [...copies].filter(([id, n]) => n === 2 && !board.includes(id)).length;

    const unitTraits = (id: string) => cat.unit(id)?.traits ?? [];
    const counts = traitCounts(board, unitTraits);
    const breakpoints = (id: string) => cat.trait(id)?.breakpoints ?? [];
    const plan = [...counts.keys()].some((t) => breakpoints(t)[0] >= 2 && plays(counts, breakpoints(t), t));

    // Facts against the rule.
    const g = SITUATION_GUIDE;
    if (s.rule === "low" && (s.health > g.lowHealth || s.streak >= 0)) say(where, `low health means at most ${g.lowHealth} health and losing`);
    if ((s.rule === "early" || s.rule === "ahead") && s.health < g.healthy) say(where, `${s.rule} means at least ${g.healthy} health`);
    if (s.rule === "early" && s.round !== firstRound) say(where, `early means the first augment round, ${firstRound}`);
    if (s.rule === "ahead" && s.streak < g.aheadStreak) say(where, `ahead means a win streak of ${g.aheadStreak} or more`);
    if (s.rule === "trait" || s.rule === "temporary" || s.rule === "flexible") {
      if (!s.trait || !cat.trait(s.trait)) say(where, `the ${s.rule} rule needs the board's trait`);
      else if (!plays(counts, breakpoints(s.trait), s.trait)) say(where, `the board does not play ${s.trait}`);
    }
    // A trait that is on is not a plan by itself: only a moment that says the trait is part of the final board marks it.
    if (s.rule === "trait" && s.committed !== true) say(where, "the trait rule needs the trait marked committed (part of the planned final board)");
    if (s.committed !== undefined && (s.rule !== "trait" || typeof s.committed !== "boolean")) say(where, "committed goes only with the trait rule, as true");
    if (s.rule === "temporary" && s.health < g.healthy) say(where, `temporary means at least ${g.healthy} health (a strong board kept for now)`);
    if (s.rule === "pairs" && pairs < g.severalPairs) say(where, `the pairs rule needs ${g.severalPairs} or more pairs on the bench`);
    if (s.rule === "no-plan" && plan) say(where, "no plan means no trait switched on");
    if (s.rule !== "no-plan" && s.rule !== "early" && !plan) say(where, "the board needs a trait switched on (it has a plan)");

    // The last augment round: the team plan decides, and it must be the saved board's.
    if (RULES.includes(s.rule)) {
      if (s.round === lastRound && !isLate(s.rule)) say(where, `at ${lastRound} the team plan decides: use a late rule, not ${s.rule}`);
      if (isLate(s.rule) && s.round !== lastRound) say(where, `${s.rule} is for the last augment round, ${lastRound}`);
    }
    const style = cat.boardStyle(s.from);
    const levelsTo = (level: number) => style?.kind === "fast-level" && style.level === level;
    if (s.rule === "late-nine") {
      if (!levelsTo(9)) say(where, `late-nine needs a board that levels to 9, and ${s.from} does not`);
      if (s.health < g.healthy) say(where, `late-nine means at least ${g.healthy} health`);
    }
    if (s.rule === "late-fight" && style?.kind !== "reroll" && !levelsTo(8)) say(where, `late-fight needs a reroll or level 8 board, and ${s.from} is neither`);

    // Offers.
    const firsts: Fit[] = [];
    for (const slot of SLOTS) {
      const list = s.offers?.[slot] ?? [];
      if (list.length === 0) say(where, `no ${slot} card`);
      list.forEach((offer, i) => {
        used.add(offer.id);
        const entry = augments[offer.id];
        const saved = cat.augment(offer.id);
        if (!entry) return say(where, `${slot} card ${offer.id} is not in the file's augments`);
        if (SLOT_OF[entry.kind] !== slot) say(where, `${offer.id} is a ${entry.kind} card in the ${slot} slot`);
        if (saved && saved.tier !== s.tier) say(where, `${offer.id} is ${saved.tier ?? "no tier"}, not ${s.tier} like the rest of the offer`);
        if (saved) availability(where, offer.id, saved.rounds);
        if (!offer.why?.trim()) say(where, `${offer.id} has no reason`);
        if (i === 0) firsts.push(fitOf(s.rule, fitInput(entry, s, unitTraits, breakpoints)));
      });
    }
    const best = firsts.filter((f) => f === "best").length;
    if (firsts.length === SLOTS.length && best !== 1) say(where, `the three cards on offer have ${best} best fits, not exactly one`);

    if (s.quizOnly && !s.quiz) say(where, "a quiz-only moment needs a quiz block");
    if (s.quizOnly !== undefined && typeof s.quizOnly !== "boolean") say(where, "quizOnly must be true or false");

    // The quiz block: one card per slot, exactly one best fit and it is `best`.
    const q = s.quiz;
    if (q) {
      const offer: string[] = Array.isArray(q.offer) ? q.offer : [];
      const slots = new Set<Slot>();
      const bests: string[] = [];
      if (offer.length !== SLOTS.length || new Set(offer).size !== offer.length) say(where, "the quiz offer needs three different cards");
      for (const id of offer) {
        used.add(id);
        const entry = augments[id];
        if (!entry) {
          say(where, `quiz card ${id} is not in the file's augments`);
          continue;
        }
        slots.add(SLOT_OF[entry.kind]);
        const saved = cat.augment(id);
        if (saved && saved.tier !== s.tier) say(where, `quiz card ${id} is ${saved.tier ?? "no tier"}, not ${s.tier} like the moment`);
        if (saved) availability(where, `quiz card ${id}`, saved.rounds);
        if (fitOf(s.rule, fitInput(entry, s, unitTraits, breakpoints)) === "best") bests.push(id);
        if (id !== q.best && !q.notes?.[id]?.trim()) say(where, `quiz card ${id} has no note`);
        if (id === q.best && !q.notes?.[id]?.trim() && !SLOTS.some((slot) => s.offers?.[slot]?.some((o) => o.id === id && o.why?.trim())))
          say(where, `quiz best ${id} needs a note, or a reason in the moment's offers`);
      }
      if (offer.length === SLOTS.length && slots.size !== SLOTS.length) say(where, "the quiz offer needs one card from each slot");
      if (!offer.includes(q.best)) say(where, `quiz best ${q.best} is not in the offer`);
      if (bests.length !== 1 || bests[0] !== q.best) say(where, `the quiz's best fits by the lesson's rules are ${bests.join(", ") || "none"}, not exactly ${q.best}`);
      for (const id of Object.keys(q.notes ?? {})) if (!offer.includes(id)) say(where, `quiz note for ${id}, which is not in the offer`);
      if (!q.takeaway?.trim()) say(where, "the quiz has no takeaway");
      if (q.difficulty !== undefined && ![1, 2, 3].includes(q.difficulty)) say(where, `quiz difficulty ${q.difficulty} is not 1, 2 or 3`);
      if (!q.situation?.trim()) say(where, "the quiz has no situation");
      else if (sentenceCount(q.situation) > g.situationSentences) say(where, `the quiz situation is longer than ${g.situationSentences} sentences`);
      if (q.question !== undefined && !/\S.*\?$/.test(q.question.trim())) say(where, "the quiz question must be a question");
      if (!OBJECTIVES.includes(q.objective)) say(where, `quiz objective "${q.objective}" is unknown`);
      if (q.board) {
        const units = q.board.units ?? [];
        if (units.length === 0) say(where, "a quiz board needs its units");
        if (new Set(units).size !== units.length) say(where, "a quiz board lists a unit twice");
        for (const id of units) if (!board.includes(id)) say(where, `quiz board unit ${id} is not on the moment's board`);
        for (const id of q.board.marked ?? []) if (!units.includes(id)) say(where, `marked unit ${id} is not on the quiz board`);
        for (const id of q.board.traits ?? []) if (!cat.trait(id) || !plays(counts, breakpoints(id), id)) say(where, `quiz board trait ${id} is not one the board plays`);
      }
    }
  }

  for (const id of Object.keys(augments)) if (!used.has(id)) say(`augment ${id}`, "is in no situation");
  return problems;
}

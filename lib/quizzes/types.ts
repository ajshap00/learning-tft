import type { AugmentKind, Fit, Rule, Tier } from "@/lib/lessons/augment-choice";
import type { TrackId } from "@/lib/lessons/types";
import type { ItemView, UnitView } from "@/lib/sets/catalog";

/** Gradebook subjects, in the order the gradebook lists them (teaching order). */
export type QuizSubject = "items" | "traits" | "positioning" | "shop" | "levelling" | "gold" | "decisions" | "augments" | "boards";

export const QUIZ_SUBJECTS: ReadonlyArray<{ id: QuizSubject; name: string; blurb: string }> = [
  { id: "items", name: "Items", blurb: "What parts make, and who should hold an item." },
  { id: "traits", name: "Traits", blurb: "Which unit switches a trait on." },
  { id: "positioning", name: "Positioning", blurb: "Where each kind of unit stands." },
  { id: "shop", name: "Shop and upgrades", blurb: "Shop odds, copies for stars, selling." },
  { id: "levelling", name: "Levelling", blurb: "Buy experience, refresh the shop, or hold." },
  { id: "gold", name: "Gold", blurb: "Interest and streak gold." },
  { id: "decisions", name: "Decisions", blurb: "Health, losses and when to spend." },
  { id: "augments", name: "Augments", blurb: "Which augment fits the moment." },
  { id: "boards", name: "Boards", blurb: "Carries and their items on real boards." },
];

export type QuizKind =
  | "parts-make"
  | "who-holds-it"
  | "completes-trait"
  | "where-stands"
  | "who-moves"
  | "common-cost"
  | "copies-left"
  | "sell-back"
  | "level-or-roll"
  | "keep-interest"
  | "streak-gold"
  | "spend-or-save"
  | "loss-damage"
  | "augment-fit"
  | "board-carry"
  | "carry-item";

/** Which subject each kind of question counts toward. */
export const KIND_SUBJECT: Record<QuizKind, QuizSubject> = {
  "parts-make": "items",
  "who-holds-it": "items",
  "completes-trait": "traits",
  "where-stands": "positioning",
  "who-moves": "positioning",
  "common-cost": "shop",
  "copies-left": "shop",
  "sell-back": "shop",
  "level-or-roll": "levelling",
  "keep-interest": "gold",
  "streak-gold": "gold",
  "spend-or-save": "decisions",
  "loss-damage": "decisions",
  "augment-fit": "augments",
  "board-carry": "boards",
  "carry-item": "boards",
};

/**
 * The lesson that teaches each kind, shown as "Review: <lesson title>" after
 * an answer and on the results screen. Titles are read from the lesson files
 * on the server (lib/quizzes/load.ts); tests check every id exists.
 */
export const KIND_LESSON: Record<QuizKind, { track: TrackId; id: string }> = {
  "parts-make": { track: "quick-start", id: "items" },
  "who-holds-it": { track: "next-steps", id: "who-gets-the-item" },
  "completes-trait": { track: "quick-start", id: "traits" },
  "where-stands": { track: "next-steps", id: "unit-classes" },
  "who-moves": { track: "quick-start", id: "positioning" },
  "common-cost": { track: "next-steps", id: "shop-odds" },
  "copies-left": { track: "quick-start", id: "shop-and-upgrades" },
  "sell-back": { track: "quick-start", id: "shop-and-upgrades" },
  "level-or-roll": { track: "quick-start", id: "level-or-reroll" },
  "keep-interest": { track: "quick-start", id: "gold" },
  "streak-gold": { track: "next-steps", id: "streaks" },
  "spend-or-save": { track: "decisions", id: "spend-or-save" },
  "loss-damage": { track: "quick-start", id: "how-you-win" },
  "augment-fit": { track: "next-steps", id: "augments" },
  "board-carry": { track: "next-steps", id: "starter-boards" },
  "carry-item": { track: "next-steps", id: "who-gets-the-item" },
};

/** A lesson as a question links to it. */
export type QuizLesson = { title: string; href: string };

/**
 * A unit as the quizzes need it: enough to picture, name and place it. The
 * full catalogue unit (ability text, stats, recommended items) stays on the
 * server, so the page sends only this.
 */
export type QuizUnit = Pick<UnitView, "id" | "name" | "cost" | "portraitUrl" | "splashUrl" | "traits" | "ranged" | "role" | "forms">;

/** A trait as the quizzes need it. */
export type QuizTrait = { id: string; name: string; iconUrl: string | null; breakpoints: number[] };

/** An augment card as an answer: the augment-choice lesson's card without the long game text. */
export type QuizAugment = {
  id: string;
  name: string;
  short: string;
  tier: Tier | null;
  imageUrl: string | null;
  kind: AugmentKind;
  fit: Fit;
  /** The coach's line on why it fits or not (augment-examples.json). */
  why: string;
};

/** A hand-picked augment moment (augment-examples.json), as plain values. */
export type QuizAugmentMoment = {
  id: string;
  rule: Rule;
  facts: { round: string; health: number; gold: number; level: number; streak: number };
  /** Unit ids (found in the kit's `units` or `extraUnits`). */
  board: string[];
  traitsOn: { name: string; count: number }[];
  /** Cards per slot (economy, fight, plan); a question offers one from each. */
  offers: QuizAugment[][];
};

/** A saved recommended board (meta-boards.json) as sent to the page: ids only, looked up in the kit. */
export type QuizBoardData = {
  id: string;
  name: string;
  carryId: string;
  pieces: { unitId: string; row: number; col: number; stars: number; itemIds: string[] }[];
};

/** A unit on a saved board, looked up. */
export type QuizBoardPiece = { unit: QuizUnit; row: number; col: number; stars: number; items: ItemView[] };

/** A saved board with its units and items looked up (made in the browser from QuizBoardData). */
export type QuizBoard = { id: string; name: string; carryId: string; pieces: QuizBoardPiece[] };

export type QuizOption = {
  id: string;
  text: string;
  /** A second line under the text, such as a unit's traits. */
  detail?: string;
  unit?: QuizUnit;
  item?: ItemView;
  augment?: QuizAugment;
};

/** A unit on the small board picture (row 0 is the front row). */
export type QuizPiece = { unit: QuizUnit; row: number; col: number; stars?: number; items?: ItemView[]; marked?: boolean };

export type QuizPicture =
  | { type: "parts"; parts: [ItemView, ItemView] }
  | { type: "holder"; parts: [ItemView, ItemView]; item: ItemView; board: QuizPiece[] }
  | { type: "trait"; trait: { id: string; name: string; iconUrl: string | null; breakpoint: number }; board: QuizPiece[] }
  | { type: "facts"; facts: { label: string; value: string }[] }
  | { type: "gold"; gold: number }
  /** One unit and the four rows of your half of the board. */
  | { type: "rows"; unit: QuizUnit; role: string }
  /** A board as a picture: `label` describes it for screen readers. */
  | { type: "board"; board: QuizPiece[]; label: string; caption: string; focus?: { unit: QuizUnit; words: string } }
  /** Copies of one unit, each group at its star level. */
  | { type: "copies"; unit: QuizUnit; stars: number[] }
  /** Fight results, oldest first. */
  | { type: "streak"; results: ("win" | "loss")[] }
  /** An augment moment: the facts, the board and the traits switched on. */
  | { type: "moment"; facts: { label: string; value: string }[]; board: QuizUnit[]; traitsOn: { name: string; count: number }[] };

export type QuizQuestion = {
  /** Same key, same question: a run never repeats one. */
  key: string;
  kind: QuizKind;
  subject: QuizSubject;
  prompt: string;
  /** One line that sets the scene. */
  context?: string;
  picture: QuizPicture;
  options: QuizOption[];
  correctOptionId: string;
  /** Says why, in one or two lines; shown after any answer. */
  explanation: string;
  /** The lesson that teaches it (added by makeRun from the kit). */
  lesson?: QuizLesson;
};

/** An authored "level or roll" moment from content/quizzes/level-or-roll.json, placeholders filled. */
export type LevelOrRollScenario = {
  id: string;
  stage: string;
  health: number;
  gold: number;
  level: number;
  pairs: number;
  context: string;
  answer: "level" | "roll" | "save";
  explanation: string;
};

/** The data/rules.json numbers the makers use. */
export type QuizRules = {
  interestPerGold: number;
  interestPerStep: number;
  maxInterest: number;
  maxInterestGold: number;
  copiesToUpgrade: number;
  copiesForThreeStar: number;
  upgradedSellLoss: number;
  fullSellBackCost: number;
  minUnitCost: number;
  maxUnitCost: number;
  /** Streak lengths where the bonus grows, and the gold from there on. */
  streakSteps: { from: number; gold: number }[];
  /** Base health lost for a loss in stage 1, 2, 3... */
  playerDamageBaseByStage: number[];
  playerDamagePerUnit: number;
  startingHealth: number;
};

/** Everything the question makers need, as plain values safe to send to the browser. */
export type QuizKit = {
  units: QuizUnit[];
  traits: QuizTrait[];
  /** Finished items made from two parts, each with a picture. */
  recipes: ItemView[];
  /** Item parts used by those recipes, for their pictures and cards. */
  components: ItemView[];
  scenarios: LevelOrRollScenario[];
  rules: QuizRules;
  /** Shop odds per level (level 1 first, costs 1 to 5), or null when not downloaded. */
  shopOdds: number[][] | null;
  augmentMoments: QuizAugmentMoment[];
  boards: QuizBoardData[];
  /** For each saved board's carry, every item any saved board puts on it (variants included). */
  heldItems: Record<string, string[]>;
  /** Units on the saved boards or augment moments that `units` lacks. */
  extraUnits: QuizUnit[];
  /** Items held on the saved boards that `recipes` and `components` lack (artifacts, radiant items). */
  extraItems: ItemView[];
  /** The lesson behind each kind, when it exists. */
  lessons: Partial<Record<QuizKind, QuizLesson>>;
};

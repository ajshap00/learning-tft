import type { AugmentKind, Fit, Objective, Rule, Tier } from "@/lib/lessons/augment-choice";
import type { TrackId } from "@/lib/lessons/types";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import type { RoleJob } from "@/lib/sets/roles";
import type { BuildKind } from "@/lib/sets/builds";

/**
 * Gradebook subjects, in the order the gradebook lists them: the
 * fundamentals in teaching order, then the advanced decisions. Ids are
 * stored (browser gradebooks and the account's QuizAnswer rows), so never
 * rename one; a new subject simply starts empty.
 */
export type QuizSubject =
  | "items"
  | "traits"
  | "positioning"
  | "shop"
  | "levelling"
  | "gold"
  | "decisions"
  | "boards"
  | "streaks"
  | "roles"
  | "shop-odds"
  | "augments"
  | "item-decisions"
  | "game-decisions";

/**
 * Fundamentals teach how the game works; advanced decisions judge real game
 * moments. Internal: it decides which banks load with the page (advanced ones
 * load when a quiz that asks them starts) and the run's order. The page groups
 * subjects by lesson track instead (SUBJECT_TRACK).
 */
export type QuizSection = "fundamentals" | "advanced";

// In course order: each subject sits where the first lesson its questions come from sits (the quizzes hub, the
// gradebook and "Up next" all follow it). Stored grades use the ids, so the order can change freely.
export const QUIZ_SUBJECTS: ReadonlyArray<{ id: QuizSubject; section: QuizSection; name: string; blurb: string }> = [
  // The id stays "decisions" (stored grades use it); the name keeps it apart from the Advanced "decisions" lesson track.
  // It once held spend-or-save too, which moved to "game-decisions" with its Advanced lesson; old answers stay here.
  { id: "decisions", section: "fundamentals", name: "Health and losses", blurb: "How much health a lost fight costs." },
  { id: "gold", section: "fundamentals", name: "Gold", blurb: "Income, interest and streak gold." },
  { id: "shop", section: "fundamentals", name: "Shop and upgrades", blurb: "Copies for stars, and selling." },
  { id: "traits", section: "fundamentals", name: "Traits", blurb: "Which unit switches a trait on." },
  { id: "items", section: "fundamentals", name: "Items", blurb: "What two components make." },
  { id: "levelling", section: "fundamentals", name: "Leveling", blurb: "Buy experience, reroll or hold." },
  { id: "positioning", section: "fundamentals", name: "Positioning", blurb: "Where each kind of unit stands." },
  { id: "boards", section: "fundamentals", name: "Boards", blurb: "Who holds which item, and carries on real boards." },
  { id: "streaks", section: "fundamentals", name: "Streaks", blurb: "What a streak pays after it breaks." },
  { id: "roles", section: "fundamentals", name: "Unit roles", blurb: "What a unit's role says about its stats and mana." },
  { id: "shop-odds", section: "fundamentals", name: "Shop odds", blurb: "Which unit costs your shop shows at each level." },
  { id: "augments", section: "advanced", name: "Augments", blurb: "Which augment fits this moment of your game." },
  { id: "game-decisions", section: "advanced", name: "Game decisions", blurb: "Health, gold and tempo: when to commit, roll or level." },
  { id: "item-decisions", section: "advanced", name: "Item decisions", blurb: "Slam or wait, which item from your components and who holds it." },
];

/** The section a subject belongs to. */
export function sectionOf(subject: QuizSubject): QuizSection {
  return QUIZ_SUBJECTS.find((s) => s.id === subject)?.section ?? "fundamentals";
}

/**
 * The lesson track each subject is practiced under on the quizzes page (and
 * whose mixed quiz asks it). Every generated kind of a subject reviews a
 * lesson of this track (KIND_LESSON), and every authored scenario links to a
 * lesson of this track or an earlier one, never a later one, so a level's
 * quizzes ask only what that level and the ones before it teach.
 * tests/quizzes-tracks.test.ts checks this against the data. Display and the
 * mixed quizzes only: the section above still decides loading and the
 * difficulty mix, and stored ids are unchanged.
 */
export const SUBJECT_TRACK: Record<QuizSubject, TrackId> = {
  items: "quick-start",
  traits: "quick-start",
  positioning: "quick-start",
  shop: "quick-start",
  levelling: "quick-start",
  gold: "quick-start",
  decisions: "quick-start",
  boards: "next-steps",
  streaks: "next-steps",
  roles: "next-steps",
  "shop-odds": "next-steps",
  augments: "next-steps",
  "item-decisions": "decisions",
  "game-decisions": "decisions",
};

/**
 * Each lesson track's mixed quiz: a bit of every subject practiced under it
 * (SUBJECT_TRACK). Ids are stored (attempts and finished results), so never
 * rename one: "mixed" and "mixed-advanced" were the two sections' mixes
 * before the quizzes page followed the lesson tracks.
 */
export const TRACK_MIX = { "quick-start": "mixed", "next-steps": "mixed-intermediate", decisions: "mixed-advanced" } as const satisfies Record<TrackId, string>;
export type MixChoice = (typeof TRACK_MIX)[TrackId];
export const MIX_CHOICES: readonly MixChoice[] = Object.values(TRACK_MIX);

/** Kinds made from data by a maker in lib/quizzes/makers.ts. */
export type GeneratedKind =
  | "parts-make"
  | "who-holds-it"
  | "completes-trait"
  | "where-stands"
  | "role-stands"
  | "who-moves"
  | "common-cost"
  | "copies-left"
  | "sell-back"
  | "level-or-roll"
  | "keep-interest"
  | "round-income"
  | "interest-cap"
  | "streak-gold"
  | "streak-steps"
  | "spend-or-save"
  | "loss-damage"
  | "augment-fit"
  | "board-carry"
  | "carry-item";

/** Kinds of the authored advanced scenarios (data/sets/<set>/advanced-quiz.json); each scenario names its own lesson. */
export const SCENARIO_KINDS = [
  "item-slam",
  "item-from-parts",
  "item-priority",
  "item-carry",
  "item-flex",
  "item-holder",
  "game-tempo",
  "game-commit",
  "game-contest",
  "game-streak",
  "game-late",
] as const;
export type ScenarioKind = (typeof SCENARIO_KINDS)[number];

export type QuizKind = GeneratedKind | ScenarioKind;

/**
 * Which subject each kind of question counts toward. A kind's subject must sit
 * under the same lesson track as its KIND_LESSON (tests/quizzes-tracks.test.ts),
 * so a level's quizzes ask only what that level's lessons teach. Moving a kind
 * is safe for stored data: answers are stored by subject, so earlier answers
 * stay with the subject they were given in and fade out of its rolling window.
 */
export const KIND_SUBJECT: Record<QuizKind, QuizSubject> = {
  "parts-make": "items",
  "who-holds-it": "boards",
  "completes-trait": "traits",
  "where-stands": "positioning",
  "role-stands": "roles",
  "who-moves": "positioning",
  "common-cost": "shop-odds",
  "copies-left": "shop",
  "sell-back": "shop",
  "level-or-roll": "levelling",
  "keep-interest": "gold",
  "round-income": "gold",
  "interest-cap": "gold",
  "streak-gold": "gold",
  "streak-steps": "streaks",
  "spend-or-save": "game-decisions",
  "loss-damage": "decisions",
  "augment-fit": "augments",
  "board-carry": "boards",
  "carry-item": "boards",
  "item-slam": "item-decisions",
  "item-from-parts": "item-decisions",
  "item-priority": "item-decisions",
  "item-carry": "item-decisions",
  "item-flex": "item-decisions",
  "item-holder": "item-decisions",
  "game-tempo": "game-decisions",
  "game-commit": "game-decisions",
  "game-contest": "game-decisions",
  "game-streak": "game-decisions",
  "game-late": "game-decisions",
};

/**
 * The lesson that teaches each kind, shown as "Review: <lesson title>" after
 * an answer and on the results screen. Titles are read from the lesson files
 * on the server (lib/quizzes/load.ts); tests check every id exists. Scenario
 * kinds have none here: each scenario names its own lesson.
 */
export const KIND_LESSON: Record<GeneratedKind, { track: TrackId; id: string }> = {
  "parts-make": { track: "quick-start", id: "items" },
  "who-holds-it": { track: "next-steps", id: "who-gets-the-item" },
  "completes-trait": { track: "quick-start", id: "traits" },
  "where-stands": { track: "quick-start", id: "positioning" },
  "role-stands": { track: "next-steps", id: "unit-classes" },
  "who-moves": { track: "quick-start", id: "positioning" },
  "common-cost": { track: "next-steps", id: "shop-odds" },
  "copies-left": { track: "quick-start", id: "shop-and-upgrades" },
  "sell-back": { track: "quick-start", id: "shop-and-upgrades" },
  "level-or-roll": { track: "quick-start", id: "level-or-reroll" },
  "keep-interest": { track: "quick-start", id: "gold" },
  "round-income": { track: "quick-start", id: "gold" },
  "interest-cap": { track: "quick-start", id: "gold" },
  "streak-gold": { track: "quick-start", id: "gold" },
  "streak-steps": { track: "next-steps", id: "streaks" },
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
export type QuizUnit = Pick<UnitView, "id" | "name" | "cost" | "portraitUrl" | "splashUrl" | "traits" | "ranged" | "role" | "forms"> & {
  /** Its usual item ids (unit-items.json): always good fits, never a quiz's wrong holder (lib/game/item-fit holderFit). */
  usualItems?: string[];
  /** Max mana (0: it never casts from mana), for the item reasons (lib/game/item-fit fitReason). */
  mana?: number;
  /** The stats its ability scales with ("AD", "AP"), for the same reasons. */
  scales?: string[];
  /** Build profiles (lib/sets/builds): on a board, the held items pick one, whose range, role and usual items apply. */
  builds?: { default: BuildKind } & Record<BuildKind, { ranged: boolean; role?: UnitView["role"]; usualItems?: string[] }>;
};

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
  /** The moment's quiz question (augment-examples.json `quiz`); moments without one are not asked. */
  quiz?: {
    /** One card per slot. */
    offer: QuizAugment[];
    best: string;
    notes: Record<string, string>;
    takeaway: string;
    difficulty: Difficulty;
    /** One or two short sentences: only the facts the decision needs. */
    situation: string;
    question: string;
    objective: Objective;
    /** Pictured only when the block flags it: unit ids (in the kit's `units` or `extraUnits`), the marked ones, the traits listed. */
    board?: { units: string[]; marked: string[]; traits: { name: string; count: number }[] };
  };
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
  /** One unit and the four rows of your half of the board. */
  | { type: "rows"; unit: QuizUnit; role: string }
  /** One unit's card: its picture, name and role. */
  | { type: "card"; unit: QuizUnit; role: string }
  /** A board as a picture: `label` describes it for screen readers. */
  | { type: "board"; board: QuizPiece[]; label: string; caption: string; focus?: { unit: QuizUnit; words: string } }
  /** Copies of one unit, each group at its star level. */
  | { type: "copies"; unit: QuizUnit; stars: number[] }
  /** Fight results, oldest first. */
  | { type: "streak"; results: ("win" | "loss")[] }
  /** An augment moment's board, shown only when seeing it is needed: the units that matter (the key ones marked) and the traits that matter. */
  | { type: "moment"; board: { unit: QuizUnit; marked: boolean }[]; traitsOn: { name: string; count: number }[]; label: string }
  /** An advanced scenario: the facts row, the board with stars and items, the bench, held components and items, the traits switched on. */
  | {
      type: "scenario";
      facts: { label: string; value: string }[];
      board: QuizPiece[];
      bench: { unit: QuizUnit; stars: number }[];
      components: ItemView[];
      items: ItemView[];
      traitsOn: QuizTraitOn[];
      /** The board for screen readers. */
      label: string;
    };

/** A trait switched on, with how many units count toward it. */
export type QuizTraitOn = { name: string; count: number; iconUrl?: string | null };

/**
 * An authored advanced scenario (data/sets/<set>/advanced-quiz.json) as sent
 * to the page: placeholders filled, units and items by id (looked up in the
 * kit), traits counted from the board, the lesson looked up.
 */
export type QuizScenarioData = {
  id: string;
  kind: ScenarioKind;
  subject: QuizSubject;
  difficulty: Difficulty;
  /** `xp`: experience gained towards the next level and what that level takes, when the scenario gives it. */
  facts: { round: string; level: number; health: number; gold: number; streak: number; xp?: { have: number; need: number } };
  board: { unitId: string; row: number; col: number; stars: number; itemIds: string[] }[];
  bench: { unitId: string; stars: number }[];
  components: string[];
  items: string[];
  traitsOn: QuizTraitOn[];
  prompt: string;
  context: string;
  options: { id: string; text: string; itemId?: string; unitId?: string; note: string }[];
  answer: string;
  explanation: string;
  takeaway: string;
  lesson: QuizLesson;
};

/** Every picture type, for checking a saved attempt (lib/quizzes/attempt.ts). */
export const PICTURE_TYPES = ["parts", "holder", "trait", "facts", "rows", "card", "board", "copies", "streak", "moment", "scenario"] as const satisfies readonly QuizPicture["type"][];

/**
 * One question. Saved whole in an unfinished attempt (lib/quizzes/attempt.ts):
 * change this shape or QuizPicture's and bump ATTEMPT_VERSION there, so an
 * attempt saved in the old shape is dropped instead of drawn wrong.
 */
export type QuizQuestion = {
  /**
   * Same key, same question: `<kind>:<variant>`, where the variant is what is
   * really asked (the item, the trait, the scenario, the gold amount). An
   * attempt never repeats a key, and the device's recent keys steer the next
   * attempt to new ones.
   */
  key: string;
  kind: QuizKind;
  subject: QuizSubject;
  prompt: string;
  /** One line that sets the scene. */
  context?: string;
  /** None when the words say all the question needs (most augment moments). */
  picture?: QuizPicture;
  /** Answers, in the order shown. Everything about them (the answer, notes) is keyed by option id, never by place. */
  options: QuizOption[];
  /**
   * The options have a natural order the attempt keeps instead of shuffling:
   * numbers ascending, a fixed set of moves, the board's rows (lib/quizzes/select.ts `arrangeOptions`).
   */
  keepOrder?: true;
  correctOptionId: string;
  /** The concept and why the answer wins, in one or two lines; shown after any answer. */
  explanation: string;
  /** Per option id: why that option is weaker here, or when it would be right. Shown after an answer. */
  optionNotes?: Record<string, string>;
  /** Why the answer wins, in one line (authored scenarios); shown in the results' review. */
  answerNote?: string;
  /** One line to use in future games, shown after any answer. */
  takeaway?: string;
  /** The lesson that teaches it (a scenario's own, else added by makeRun from the kit). */
  lesson?: QuizLesson;
  /** Advanced questions: 1 = one idea, 2 = two ideas together, 3 = several combined. */
  difficulty?: Difficulty;
};

/**
 * What the question screen and its feedback read (components/quiz/QuizQuestionView,
 * QuizFeedback): a quiz question, or a final quiz question (lib/quizzes/final.ts),
 * which has no picture, kind or subject.
 */
export type ShownQuestion = Pick<QuizQuestion, "prompt" | "context" | "options" | "correctOptionId" | "explanation" | "optionNotes" | "takeaway" | "lesson" | "difficulty"> & {
  picture?: QuizPicture;
};

export type Difficulty = 1 | 2 | 3;

/** An authored "level or roll" moment from content/quizzes/level-or-roll.json, placeholders filled. */
export type LevelOrRollScenario = {
  id: string;
  stage: string;
  health: number;
  gold: number;
  level: number;
  pairs: number;
  /**
   * The situation in one or two short sentences, in words (the numbers above
   * are checked against the guide, not shown as tiles): only the facts the
   * decision turns on.
   */
  context: string;
  /** One direct question that names the tradeoff. */
  question: string;
  answer: "level" | "roll" | "save";
  /** Why each move that is not the answer loses here. */
  notes: Partial<Record<"level" | "roll" | "save", string>>;
  explanation: string;
};

/** The data/rules.json numbers the makers use. */
export type QuizRules = {
  interestPerGold: number;
  interestPerStep: number;
  maxInterest: number;
  maxInterestGold: number;
  /** Gold for one buy of experience. */
  xpCost: number;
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
  /** Gold every round pays from stage 2 on (the first rounds pay less). */
  baseIncome: number;
  /** Gold for winning a fight against another player. */
  pvpWinGold: number;
};

/** Everything the question makers need, as plain values safe to send to the browser. */
export type QuizKit = {
  units: QuizUnit[];
  traits: QuizTrait[];
  /** Finished items made from two components, each with a picture. */
  recipes: ItemView[];
  /** Components used by those recipes, for their pictures and cards. */
  components: ItemView[];
  scenarios: LevelOrRollScenario[];
  rules: QuizRules;
  /** Shop odds per level (level 1 first, costs 1 to 5), or null when not downloaded. */
  shopOdds: number[][] | null;
  augmentMoments: QuizAugmentMoment[];
  /** Authored advanced scenarios; none when the set has no advanced-quiz.json or it has problems. */
  advanced: QuizScenarioData[];
  boards: QuizBoardData[];
  /** For each saved board's carry, every item any saved board puts on it (variants included). */
  heldItems: Record<string, string[]>;
  /** Units on the saved boards, augment moments or advanced scenarios that `units` lacks. */
  extraUnits: QuizUnit[];
  /** Items on the saved boards or advanced scenarios that `recipes` and `components` lack (artifacts, radiant items). */
  extraItems: ItemView[];
  /** The lesson behind each generated kind, when it exists. */
  lessons: Partial<Record<GeneratedKind, QuizLesson>>;
  /** Each job's built-in rule lines from the game files (mana, then extra effect; lib/sets/roles jobRules), for the role questions. */
  jobRules?: Partial<Record<RoleJob, string[]>>;
  /**
   * The page's kit leaves the advanced section's authored banks out (they
   * grow, and most visits never open them): these are the kinds they hold,
   * loaded when an advanced quiz starts (`QuizAdvancedPart`). Empty or absent in a full kit.
   */
  deferredKinds?: QuizKind[];
};

/** The advanced section's banks, sent only when an advanced quiz starts (GET /api/quizzes/advanced; lib/quizzes/kit.ts `splitQuizKit`). */
export type QuizAdvancedPart = Pick<QuizKit, "augmentMoments" | "advanced" | "extraUnits" | "extraItems">;

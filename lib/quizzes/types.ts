import type { ItemView, TraitView, UnitView } from "@/lib/sets/catalog";

/** Gradebook subjects, in the order the gradebook lists them. */
export type QuizSubject = "items" | "traits" | "levelling" | "gold" | "decisions";

export const QUIZ_SUBJECTS: ReadonlyArray<{ id: QuizSubject; name: string; blurb: string }> = [
  { id: "items", name: "Items", blurb: "What parts make, and who should hold an item." },
  { id: "traits", name: "Traits", blurb: "Which unit switches a trait on." },
  { id: "levelling", name: "Levelling", blurb: "Buy experience, refresh the shop, or hold." },
  { id: "gold", name: "Gold", blurb: "Spending without losing interest." },
  { id: "decisions", name: "Decisions", blurb: "Spend or save, decided by your health." },
];

export type QuizKind = "parts-make" | "who-holds-it" | "completes-trait" | "level-or-roll" | "keep-interest" | "spend-or-save";

/** Which subject each kind of question counts toward. */
export const KIND_SUBJECT: Record<QuizKind, QuizSubject> = {
  "parts-make": "items",
  "who-holds-it": "items",
  "completes-trait": "traits",
  "level-or-roll": "levelling",
  "keep-interest": "gold",
  "spend-or-save": "decisions",
};

export type QuizOption = {
  id: string;
  text: string;
  /** A second line under the text, such as a unit's traits. */
  detail?: string;
  unit?: UnitView;
  item?: ItemView;
};

/** A unit on the small board picture (row 0 is the front row). */
export type QuizPiece = { unit: UnitView; row: number; col: number };

export type QuizPicture =
  | { type: "parts"; parts: [ItemView, ItemView] }
  | { type: "holder"; parts: [ItemView, ItemView]; item: ItemView; board: QuizPiece[] }
  | { type: "trait"; trait: { id: string; name: string; iconUrl: string | null; breakpoint: number }; board: QuizPiece[] }
  | { type: "facts"; facts: { label: string; value: string }[] }
  | { type: "gold"; gold: number };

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
  /** Restates the idea; shown after any answer. */
  explanation: string;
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

export type QuizRules = {
  interestPerGold: number;
  interestPerStep: number;
  maxInterest: number;
  maxInterestGold: number;
};

/** Everything the question makers need, as plain values safe to send to the browser. */
export type QuizKit = {
  units: UnitView[];
  traits: TraitView[];
  /** Finished items made from two parts, each with a picture. */
  recipes: ItemView[];
  /** Item parts used by those recipes, for their pictures and cards. */
  components: ItemView[];
  scenarios: LevelOrRollScenario[];
  rules: QuizRules;
};

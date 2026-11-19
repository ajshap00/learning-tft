import type { FigureSpec } from "./figures";
import type { LessonScenario } from "./scenarios";

export type TrackId = "quick-start" | "next-steps" | "decisions";

/** Tracks in the order the lessons board shows them. */
export const TRACK_IDS: readonly TrackId[] = ["quick-start", "next-steps", "decisions"];

/** The lessons page: every level and its lessons. Every "all lessons" link points here (light enough for client components). */
export const LESSONS_HREF = "/lessons";

/** One lesson's page: /lessons/<track>/<lesson>. */
export const lessonHref = (track: string, lessonId: string) => `${LESSONS_HREF}/${track}/${lessonId}`;

/** How many check questions a lesson may have. */
export const MIN_CHECKS = 1;
export const MAX_CHECKS = 4;

/**
 * The small picture on each lesson tile, named by the lesson's idea (never by
 * a unit, trait or set name). Drawn in components/lesson/LessonIcon.tsx.
 */
export const LESSON_ICONS = [
  "health",
  "stages",
  "interest",
  "stars",
  "trait-link",
  "combine",
  "level-or-reroll",
  "board-rows",
  "checklist",
  "two-boards",
  "transition",
  "streak",
  "tempo",
  "role",
  "handout",
  "front-back",
  "odds",
  "hexcore",
  "scout",
  "scales",
  "strength",
  "flag",
  "dawn",
  "roll-down",
  "streak-shield",
  "holder-swap",
  "item-call",
  "contested",
  "augment-fit",
  "crown",
] as const;
export type LessonIconName = (typeof LESSON_ICONS)[number];

export interface CheckOption {
  id: string;
  text: string;
}

export interface LessonCheck {
  question: string;
  options: CheckOption[];
  correctOptionId: string;
  explanation: string;
  /**
   * Per wrong option id: why that pick loses here, in one sentence (the quiz's
   * optionNotes shape). Shown as "Why not your pick" after a wrong answer; an
   * option without a note keeps the plain "Not quite" text.
   */
  optionNotes?: Record<string, string>;
}

/** Limits the loader checks, so every lesson reads the same way (docs/lesson-content.md). */
export const LESSON_LIMITS = {
  titleWords: { min: 2, max: 6 },
  titleChars: 40,
  subtitleWords: 13,
  subtitleChars: 80,
  headingWords: 5,
  termMeaningWords: 11,
  /** No sentence in sections, inGame or mistake may run longer than this. */
  sentenceWords: 30,
  /** "What you learned": 2 to 3 takeaways, each at most this many words once placeholders are filled. */
  recapItems: { min: 2, max: 3 },
  recapWords: 22,
} as const;

/**
 * How many sections, and lines (sentences) per section, each track allows.
 * A section reads as one short paragraph of 2 to 4 sentences. Next steps
 * and Decisions lessons go deeper with more sections, never longer paragraphs.
 * Raised 2026-11-13 (quick start 4 → 6, deeper tracks 6 → 8): the card reader
 * shows one section at a time, so more cards no longer mean a longer page.
 */
type TrackShape = { sections: { min: number; max: number }; linesPerSection: { min: number; max: number } };
const DEEP_SHAPE: TrackShape = { sections: { min: 2, max: 8 }, linesPerSection: { min: 2, max: 4 } };
export const TRACK_SHAPE: Record<TrackId, TrackShape> = {
  "quick-start": { sections: { min: 2, max: 6 }, linesPerSection: { min: 2, max: 4 } },
  "next-steps": DEEP_SHAPE,
  decisions: DEEP_SHAPE,
};

export interface LessonSection {
  /** A plain 2-5 word heading: "What a trait is". */
  heading: string;
  /** 2 to 4 connected sentences, one per entry, shown together as one paragraph. */
  lines: string[];
  /** The card's small picture (lib/lessons/figures, docs/lesson-content.md "Card figures"). Optional. */
  figure?: FigureSpec;
  /**
   * The part of the lesson's main picture this card is about (a name from lib/lessons/focus-regions for the
   * lesson's `visual`). While the card is open that part is lit and the rest of the picture dimmed. Optional.
   */
  focus?: string;
}

export interface LessonLink {
  label: string;
  /** A path on this site, starting with a single "/". */
  href: string;
}

export interface LessonTerm {
  term: string;
  /** Under 12 words. */
  meaning: string;
}

export interface Lesson {
  id: string;
  track: TrackId;
  order: number;
  /** Engaging and concrete, 2 to 6 words: "Make your gold grow". */
  title: string;
  /** One line under the title that says exactly what the lesson covers. */
  subtitle: string;
  /** The tile's small picture of the lesson's idea, one of LESSON_ICONS. */
  icon: LessonIconName;
  /** Finishes "After this lesson you can ...". */
  goal: string;
  visual: string;
  visualAlt: string;
  /** One line telling the learner what to do with the picture: "Press ... and watch ...". */
  pictureTask: string;
  /** The idea, in order: what it is, how it works, what you do. 2 to 6 sections (8 in Next steps and Decisions), see TRACK_SHAPE. */
  sections: LessonSection[];
  /** "New words": game words this lesson teaches first. Not repeated in later lessons. */
  terms?: LessonTerm[];
  /** "In a real game": when and how this shows up, with stage timings. */
  inGame: string[];
  /** One common beginner mistake and what to do instead. Optional. */
  mistake?: string;
  /**
   * "What you learned": 2 to 3 short takeaways shown once the quick check is finished. Each one restates a
   * reason the lesson taught (never a new fact), without repeating a heading, `inGame` or `mistake`.
   */
  recap?: string[];
  /** Optional link to another page of the site, shown at the end of "The idea". Internal hrefs only ("/boards"). */
  seeAlso?: LessonLink;
  /** The quick check: 1 to 4 questions, asked one at a time. */
  checks: LessonCheck[];
  /** Lessons this one builds on, by id (any track), named and linked under the title. */
  buildsOn?: string[];
  /** Worked situations (./scenarios), drawn as the lesson's picture when `visual` is "situations". */
  scenarios?: LessonScenario[];
}

export interface Track {
  id: TrackId;
  /** The track's level in the course: "Fundamentals", "Intermediate", "Advanced". */
  level: string;
  /** What that level is about, one short line: "How TFT works". */
  levelLine: string;
  /** What to finish first, for a track that builds on others; shown on its card. */
  needs?: string;
  title: string;
  description: string;
  finishTitle: string;
  finishMessage: string;
}

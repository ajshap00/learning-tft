import type { Difficulty, GeneratedKind } from "@/lib/quizzes/types";
import type { TrackId } from "@/lib/lessons/types";
import type { GradeLetter } from "@/lib/rating/types";

/**
 * Quiz gradebook numbers. Separate from the coaching grade (config/rating.ts):
 * quiz grades say how well a player answers practice questions, kept on this
 * device only, never compared with anyone.
 */
export const QUIZ = {
  /** Questions in one run. */
  questionsPerRun: 5,
  /** Each subject keeps only its most recent answers, so old misses fade out. */
  windowSize: 20,
  /** Answers a subject needs before it shows a letter. */
  minAnswers: 5,
  /** Most saved recommended boards the board questions use (the most played first), so the page stays small. */
  maxBoards: 24,
  /** Lowest share correct (0 to 1) for each letter, best first; below the last cutoff is D. */
  letterCutoffs: [
    { letter: "S", min: 0.9 },
    { letter: "A", min: 0.75 },
    { letter: "B", min: 0.6 },
    { letter: "C", min: 0.4 },
  ] as ReadonlyArray<{ letter: GradeLetter; min: number }>,
  /** Letter below every cutoff. */
  lowestLetter: "D" as GradeLetter,
} as const;

/**
 * Guide lines the authored "level or roll" scenarios must follow (checked by
 * tests/quizzes-scenarios.test.ts), taken from the quick-start lesson
 * "Level up or reroll" and LEVELLING.expectedLevelByStage in config/rating.ts.
 * Each scenario sits clearly on one side, so there is one defensible answer.
 */
export const LEVEL_OR_ROLL_GUIDE = {
  /** At or below this health counts as low (refresh the shop for pairs). */
  lowHealth: 40,
  /** At or above this health counts as healthy (fine to save). */
  healthy: 60,
  /** This many pairs or more counts as "several pairs". */
  severalPairs: 2,
} as const;

/**
 * Health bands for the "Spend or save?" lesson picture and the spend-or-save
 * quiz (lib/lessons/spend-or-save.ts). A TEACHING SIMPLIFICATION, not a game
 * rule: real players judge health against the lobby and the stage, so the
 * picture always shows these as "about". They reuse the level-or-roll lines
 * above so both quizzes agree.
 */
export const HEALTH_BANDS = {
  /** About this much or more counts as high. */
  high: LEVEL_OR_ROLL_GUIDE.healthy,
  /** About this much or less counts as low; in between is medium. */
  low: LEVEL_OR_ROLL_GUIDE.lowHealth,
  /** Made-up health shown for each band in the picture and the quiz. */
  example: { high: 82, medium: 51, low: 24 },
} as const;

/**
 * How a quiz attempt picks its questions (lib/quizzes/bank.ts and
 * lib/quizzes/select.ts) and what the device remembers between attempts
 * (lib/quizzes/history.ts, lib/quizzes/attempt.ts). Device only: no server
 * storage, no table.
 */
export const QUIZ_SELECTION = {
  /** Question keys remembered per subject (most recent first), so a new attempt avoids them. */
  recentPerSubject: 80,
  /** Finished attempts remembered per quiz (subject, Mixed or All advanced), for "last time" on the results. */
  resultsKept: 5,
  /** A saved, unfinished attempt older than this is dropped (set data may have changed). */
  attemptMaxAgeDays: 7,
  /**
   * Most of a run one kind (one question template) may take, as a share of its questions (1 of 5), so
   * a run never asks the same template twice. Only while other kinds still have questions to give: a
   * subject with fewer kinds than questions still fills its run.
   */
  maxKindShare: 0.2,
  /** Draws per generated kind when an attempt is made (each draw a fresh question from the data). */
  samplesPerKind: 48,
  /** Draws a generated kind may take in all while it still has fewer unseen questions than the run needs. */
  maxSamplesPerKind: 320,
  /**
   * The difficulty mix a run aims for, as weights per difficulty (1 = one
   * idea, 2 = two together, 3 = several combined). Unseen questions come
   * first; the mix decides between unseen ones.
   */
  difficultyMix: {
    fundamentals: { 1: 2, 2: 2, 3: 1 },
    advanced: { 1: 2, 2: 2, 3: 1 },
  },
  /**
   * Difficulty of each generated kind, used only to balance a run (not shown
   * on the question). Authored questions (augment moments, advanced
   * scenarios) carry their own.
   */
  kindDifficulty: {
    "parts-make": 1,
    "where-stands": 1,
    "role-stands": 1,
    "copies-left": 1,
    "streak-gold": 1,
    "streak-steps": 2,
    "common-cost": 1,
    "board-carry": 1,
    "who-holds-it": 2,
    "completes-trait": 2,
    "who-moves": 2,
    "sell-back": 2,
    "keep-interest": 2,
    "round-income": 1,
    "interest-cap": 1,
    "loss-damage": 2,
    "carry-item": 2,
    "augment-fit": 2,
    "level-or-roll": 3,
    "spend-or-save": 3,
  } as Record<GeneratedKind, Difficulty>,
} as const;

/**
 * The final quiz at the end of each lesson track (lib/quizzes/final.ts,
 * /lessons/<track>/final): how many questions an attempt asks, the share
 * right that passes (12 asks for 10, 15 for 12), how many finished results
 * each track keeps (on this device and, signed in, as FinalQuizResult rows;
 * the best is kept too when it is older), and what each question bank
 * (content/quizzes/final/<track>.json) needs before it is used. Private, like
 * the gradebook: never compared with anyone.
 */
export const FINAL_QUIZ = {
  questions: { "quick-start": 12, "next-steps": 15, decisions: 15 } as Record<TrackId, number>,
  passShare: 0.8,
  resultsKept: 10,
  /** Fewest questions a track's bank must hold, so a retake can ask mostly new ones. */
  minPool: { "quick-start": 36, "next-steps": 40, decisions: 40 } as Record<TrackId, number>,
  /** Fewest questions each lesson needs as its main lesson (the first in `lessons`). */
  minPerLesson: 3,
} as const;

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

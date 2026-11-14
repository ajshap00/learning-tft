import { LETTER_LABELS } from "@/content/grading";
import type { GradeLetter } from "@/lib/rating/types";

/**
 * The one grade colour convention for every school sheet (report card, test
 * results, the quiz gradebook and results, a game's grade tag): each letter
 * has its own accent, best in gold, then green, sky, orange and the marker's
 * red-pink. Never colour alone: the letter and its word (LETTER_LABELS) are
 * always shown or said too. Plain strings, no React, so server and client
 * components share them. Full class names so Tailwind sees them.
 */
export const LETTER_INK: Record<GradeLetter, string> = {
  S: "text-accent",
  A: "text-correct",
  B: "text-sky",
  C: "text-retry",
  D: "text-marker",
};

/** The same colours as fills, for a grade's progress bar, so the bar and its letter match. */
export const LETTER_FILL: Record<GradeLetter, string> = {
  S: "bg-accent",
  A: "bg-correct",
  B: "bg-sky",
  C: "bg-retry",
  D: "bg-marker",
};

/** A quiet ground in the letter's colour, for a small tag behind the letter (text in LETTER_INK passes contrast on it). */
export const LETTER_TINT: Record<GradeLetter, string> = {
  S: "bg-accent-tint",
  A: "bg-correct-tint",
  B: "bg-sky-tint",
  C: "bg-retry-tint",
  D: "bg-primary-tint",
};

/** The word for a letter ("Strong"), or the empty label for no grade yet. */
export function gradeWord(letter: GradeLetter | null, empty = "Not enough data"): string {
  return letter ? LETTER_LABELS[letter] : empty;
}

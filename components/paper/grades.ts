import { LETTER_LABELS } from "@/content/grading";
import type { GradeLetter } from "@/lib/rating/types";

/**
 * The one grade colour convention for every school sheet (report card, test
 * results, the quiz gradebook and results, a game's grade tag): each letter
 * has its own colour from the grade scale in app/globals.css (`grade-s` to
 * `grade-d`): S metallic gold with its star, A green, B silver, C
 * amber-brown, D the marker's pink-red. The scale never reuses a lesson
 * level's yellow, sky or orange (owner, 2026-11-15), so a letter never reads
 * as Fundamentals, Intermediate or Advanced. Every colour passes WCAG AA on
 * the dark grounds and its own tint. Never colour alone: the letter and its
 * word (LETTER_LABELS) are always shown or said too. Plain strings, no React,
 * so server and client components share them. Full class names so Tailwind
 * sees them.
 */
export const LETTER_INK: Record<GradeLetter, string> = {
  S: "text-grade-s",
  A: "text-grade-a",
  B: "text-grade-b",
  C: "text-grade-c",
  D: "text-grade-d",
};

/** The same colours as fills, for a grade's progress bar, so the bar and its letter match. */
export const LETTER_FILL: Record<GradeLetter, string> = {
  S: "bg-grade-s",
  A: "bg-grade-a",
  B: "bg-grade-b",
  C: "bg-grade-c",
  D: "bg-grade-d",
};

/** A quiet ground in the letter's colour, for a small tag behind the letter (text in LETTER_INK passes contrast on it). */
export const LETTER_TINT: Record<GradeLetter, string> = {
  S: "bg-grade-s-tint",
  A: "bg-grade-a-tint",
  B: "bg-grade-b-tint",
  C: "bg-grade-c-tint",
  D: "bg-grade-d-tint",
};

/**
 * A soft ground in the letter's colour (atmosphere, 2026-11-18): the start colour of a radial wash behind a
 * coaching grade letter (pair with `bg-radial` and `to-transparent`). Measured in tests/contrast.test.ts with
 * the letter, ink and ink-muted; never a level colour.
 */
export const LETTER_WASH: Record<GradeLetter, string> = {
  S: "from-wash-grade-s",
  A: "from-wash-grade-a",
  B: "from-wash-grade-b",
  C: "from-wash-grade-c",
  D: "from-wash-grade-d",
};

/** The S grade's star sticker, in the S colour. */
export const S_STAR_INK = "text-grade-s";

/** A bar with no letter yet: a neutral fill, so it never looks like a grade or a level. */
export const UNGRADED_FILL = "bg-ink-muted";

/** The word for a letter ("Strong"), or the empty label for no grade yet. */
export function gradeWord(letter: GradeLetter | null, empty = "Not enough data"): string {
  return letter ? LETTER_LABELS[letter] : empty;
}

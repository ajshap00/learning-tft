import { LETTER_INK, LETTER_TINT } from "@/components/paper/grades";
import { LETTER_LABELS } from "@/content/grading";
import type { GradeLetter } from "@/lib/rating/types";

/**
 * A grade letter on a small square tile in the site's display face, for
 * places where the circled marker grade (paper/MarkerGrade) is too loud: the
 * letter in its own colour on that colour's tint (paper/grades, the same
 * convention as every sheet). S alone is lit: solid yellow with the glow,
 * the earned moment. Never colour alone: the letter is always visible, and
 * screen readers hear "Coaching grade A, Strong" (`what` swaps the first
 * words, such as "Quiz grade"), or the caller hides it and says it nearby.
 */

const sizes = {
  sm: "size-12 text-2xl rounded-control",
  md: "size-14 text-3xl rounded-control",
  lg: "size-20 text-5xl rounded-card sm:size-28 sm:text-7xl",
};

export function GradeTile({
  letter,
  size = "sm",
  decorative = false,
  what = "Coaching grade",
  className,
}: {
  letter: GradeLetter | null;
  size?: keyof typeof sizes;
  /** Hide from screen readers when the grade is already said in words next to it. */
  decorative?: boolean;
  /** What kind of grade it is, said first to screen readers. */
  what?: string;
  className?: string;
}) {
  const label = letter ? `${what} ${letter}, ${LETTER_LABELS[letter]}` : `No ${what.toLowerCase()} yet`;
  const tone = !letter
    ? "border-2 border-dashed border-line-strong bg-transparent text-ink-muted"
    : letter === "S"
      ? "bg-accent text-on-accent shadow-glow"
      : `${LETTER_TINT[letter]} ${LETTER_INK[letter]}`;
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={`inline-flex shrink-0 items-center justify-center font-display leading-none ${tone} ${sizes[size]} ${className ?? ""}`}
    >
      {letter ?? "–"}
    </span>
  );
}

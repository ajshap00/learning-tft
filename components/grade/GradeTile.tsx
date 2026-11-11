import { LETTER_LABELS } from "@/content/grading";
import type { GradeLetter } from "@/lib/rating/types";

/**
 * The coaching grade letter on a lit tile. Never colour alone: the letter is
 * always visible, and screen readers hear "coaching grade A, Strong" (or the
 * caller hides it and says it in words nearby). S is the earned moment, so it
 * alone is lemon; C and D stay calm, never an alarm colour.
 */

const tones: Record<GradeLetter, string> = {
  S: "bg-accent text-on-accent shadow-[0_10px_26px_-10px_rgb(255_224_74/0.7)]",
  A: "bg-correct-tint text-correct",
  B: "bg-raised text-ink",
  C: "bg-sunken text-ink",
  D: "bg-sunken text-ink-muted",
};

const sizes = {
  sm: "size-12 text-2xl rounded-control",
  md: "size-14 text-3xl rounded-control",
  lg: "size-20 text-5xl rounded-card sm:size-28 sm:text-7xl",
};

export function GradeTile({
  letter,
  size = "sm",
  decorative = false,
  className,
}: {
  letter: GradeLetter | null;
  size?: keyof typeof sizes;
  /** Hide from screen readers when the grade is already said in words next to it. */
  decorative?: boolean;
  className?: string;
}) {
  const label = letter ? `Coaching grade ${letter}, ${LETTER_LABELS[letter]}` : "No coaching grade";
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={`inline-flex shrink-0 items-center justify-center font-display leading-none ${
        letter ? tones[letter] : "border-2 border-dashed border-line-strong bg-transparent text-ink-muted"
      } ${sizes[size]} ${className ?? ""}`}
    >
      {letter ?? "–"}
    </span>
  );
}

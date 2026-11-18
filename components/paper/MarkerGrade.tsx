import type { CSSProperties } from "react";
import { StarIcon } from "@/components/lesson/icons";
import { LETTER_LABELS } from "@/content/grading";
import type { GradeLetter } from "@/lib/rating/types";
import { LETTER_INK, S_STAR_INK } from "./grades";

/** A pen loop that overshoots its start, the way a teacher circles a grade. */
const CIRCLE = "M54 8 C82 7 95 26 93 48 C91 73 70 92 46 91 C21 90 5 71 7 47 C9 24 27 8 58 12";

/** Each grade on a sheet leans a little differently, so the column looks handwritten. */
const TILTS = ["-rotate-6", "rotate-3", "-rotate-2", "rotate-6", "-rotate-3", "rotate-2"];

// One colour per letter, shared by every sheet (./grades). LETTER_FILL stays exported here for older imports.
export { LETTER_FILL } from "./grades";

const sizes = {
  sm: { box: "size-12", text: "text-3xl", star: 16, stroke: 5 },
  lg: { box: "size-20 sm:size-24", text: "text-5xl sm:text-6xl", star: 24, stroke: 3.5 },
};

/**
 * A grade written in marker and circled, as on a marked test. Each letter
 * has its own colour (LETTER_INK in ./grades); a subject with no grade yet shows an
 * empty dashed circle. The letter lands first, then the circle is drawn around it; S also
 * gets a gold star sticker with a dark outline. `index` staggers the motion
 * down a column. Screen readers hear "A, Strong" unless `label` is false
 * (say it nearby). `emptyLabel` is what screen readers hear for no grade
 * (default "No grade: not enough data"; a quiz says "No grade yet").
 */
export function MarkerGrade({
  letter,
  size = "sm",
  index = 0,
  label = true,
  emptyLabel = "No grade: not enough data",
}: {
  letter: GradeLetter | null;
  size?: keyof typeof sizes;
  index?: number;
  label?: boolean;
  emptyLabel?: string;
}) {
  const s = sizes[size];
  if (!letter) {
    return (
      <span className={`inline-flex shrink-0 items-center justify-center ${s.box}`}>
        {/* Not graded yet: an empty dashed circle waiting for its mark, clear but quiet. */}
        <span
          aria-hidden="true"
          className={`flex size-[78%] items-center justify-center rounded-full border-2 border-dashed border-ink-muted/60 font-marker leading-none text-ink-muted ${size === "lg" ? "text-4xl" : "text-2xl"}`}
        >
          ?
        </span>
        {label && <span className="sr-only">{emptyLabel}</span>}
      </span>
    );
  }
  const delay = { "--d": `${350 + index * 120}ms` } as CSSProperties;
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center ${s.box}`} style={delay}>
      <span
        aria-hidden="true"
        className={`animate-pop font-marker leading-none ${LETTER_INK[letter]} [animation-delay:var(--d)] ${s.text} ${TILTS[index % TILTS.length]}`}
      >
        {letter}
      </span>
      <svg aria-hidden="true" viewBox="0 0 100 100" className={`absolute inset-0 size-full overflow-visible ${LETTER_INK[letter]}`}>
        <path
          d={CIRCLE}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={s.stroke}
          strokeLinecap="round"
          strokeDasharray={1}
          className="animate-draw [animation-delay:calc(var(--d)_+_var(--dur-base))]"
        />
      </svg>
      {letter === "S" && (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -right-2 grid rotate-12 animate-pop place-items-center [animation-delay:calc(var(--d)_+_var(--dur-slow))]"
        >
          <StarIcon size={s.star + 5} className="col-start-1 row-start-1 text-sunken" />
          <StarIcon size={s.star} className={`col-start-1 row-start-1 ${S_STAR_INK}`} />
        </span>
      )}
      {label && (
        <span className="sr-only">
          {letter}, {LETTER_LABELS[letter]}
        </span>
      )}
    </span>
  );
}

import type { CSSProperties } from "react";
import { StarIcon } from "@/components/lesson/icons";
import { LETTER_LABELS } from "@/content/grading";
import type { GradeLetter } from "@/lib/rating/types";

/** A pen loop that overshoots its start, the way a teacher circles a grade. */
const CIRCLE = "M54 8 C82 7 95 26 93 48 C91 73 70 92 46 91 C21 90 5 71 7 47 C9 24 27 8 58 12";

/** Each grade on a sheet leans a little differently, so the column looks handwritten. */
const TILTS = ["-rotate-6", "rotate-3", "-rotate-2", "rotate-6", "-rotate-3", "rotate-2"];

const sizes = {
  sm: { box: "size-12", text: "text-3xl", star: 18 },
  md: { box: "size-[4.5rem]", text: "text-5xl", star: 24 },
  xl: { box: "size-28 sm:size-32", text: "text-6xl sm:text-7xl", star: 34 },
};

/**
 * A grade written in the teacher's red marker and circled, as on a marked
 * test. The letter lands first, then the circle is drawn around it; S also
 * gets a gold star sticker. `index` staggers the motion down a column.
 * Screen readers hear "A, Strong" unless `label` is false (say it nearby).
 */
export function MarkerGrade({
  letter,
  size = "md",
  index = 0,
  label = true,
}: {
  letter: GradeLetter | null;
  size?: keyof typeof sizes;
  index?: number;
  label?: boolean;
}) {
  const s = sizes[size];
  if (!letter) {
    return (
      <span className={`inline-flex items-center justify-center ${s.box}`}>
        <span aria-hidden="true" className={`font-marker leading-none text-card-muted ${s.text}`}>
          –
        </span>
        {label && <span className="sr-only">No grade: not enough data</span>}
      </span>
    );
  }
  const delay = { "--d": `${350 + index * 140}ms` } as CSSProperties;
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center ${s.box}`} style={delay}>
      <span
        aria-hidden="true"
        className={`animate-pop font-marker leading-none text-pen [animation-delay:var(--d)] ${s.text} ${TILTS[index % TILTS.length]}`}
      >
        {letter}
      </span>
      <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible text-pen">
        <path
          d={CIRCLE}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={size === "xl" ? 3 : 4}
          strokeLinecap="round"
          strokeDasharray={1}
          className="animate-draw [animation-delay:calc(var(--d)_+_200ms)]"
        />
      </svg>
      {letter === "S" && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-2 rotate-12 animate-pop text-accent drop-shadow-[0_1px_0_rgb(36_26_58/0.7)] [animation-delay:calc(var(--d)_+_500ms)]"
        >
          <StarIcon size={s.star} />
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

/**
 * A marked grade with its word and score under it, as one column on a sheet:
 * the red-marker letter, "Strong" in red handwriting, then "89/100". Screen
 * readers hear "A, Strong, 89 out of 100" once.
 */
export function MarkedScore({ letter, score, index = 0 }: { letter: GradeLetter | null; score: number | null; index?: number }) {
  return (
    <div className="flex w-24 shrink-0 flex-col items-center text-center">
      <MarkerGrade letter={letter} index={index} />
      {letter && (
        <span aria-hidden="true" className="font-hand text-base leading-tight text-pen">
          {LETTER_LABELS[letter]}
        </span>
      )}
      {letter && score !== null && (
        <span className="font-hand text-base leading-tight text-card-muted tabular">
          <span aria-hidden="true">
            {Math.floor(score)}
            <span className="text-sm">/100</span>
          </span>
          <span className="sr-only">, {Math.floor(score)} out of 100</span>
        </span>
      )}
    </div>
  );
}

/** "Revise" links: red pen where the subject needs work, quiet ink where it went well. */
export function reviseLinkClass(letter: GradeLetter | null, focus = false): string {
  const needsWork = focus || letter === null || letter === "B" || letter === "C" || letter === "D";
  return `mt-1 inline-flex min-h-12 items-center font-hand text-xl underline decoration-2 ${
    needsWork ? "text-pen hover:text-card-ink" : "text-card-muted decoration-card-rule hover:text-card-ink hover:decoration-card-ink"
  }`;
}

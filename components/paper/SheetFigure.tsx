import type { ReactNode } from "react";
import { SHEET_LABEL } from "./links";

/**
 * One big count on a school sheet: a small printed label, the number in
 * Bungee with "of N" beside it in the body face, and an optional quiet note.
 * For real counts only (lessons done, final quizzes passed, a quiz score),
 * never a made-up overall figure. `tone` colours the number (a `text-…`
 * class; cream by default).
 */
export function SheetFigure({
  label,
  value,
  of,
  note,
  tone = "text-ink",
  decoration,
  className = "",
}: {
  label: string;
  value: ReactNode;
  /** The total, shown as "of 30". */
  of?: ReactNode;
  note?: ReactNode;
  tone?: string;
  /** Optional: a celebration drawn around the figure (ui/Celebrate Burst); the figure becomes its `relative` host. */
  decoration?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 ${decoration ? "relative" : ""} ${className}`}>
      {decoration}
      <dt className={SHEET_LABEL}>{label}</dt>
      <dd className="m-0 mt-1.5">
        <span className="flex items-baseline gap-1.5">
          <span className={`font-display text-4xl leading-none tabular sm:text-5xl ${tone}`}>{value}</span>
          {of !== undefined && <span className="text-body font-bold text-ink-muted tabular">of {of}</span>}
        </span>
        {note && <span className="mt-1.5 block text-sm leading-snug text-ink-muted">{note}</span>}
      </dd>
    </div>
  );
}

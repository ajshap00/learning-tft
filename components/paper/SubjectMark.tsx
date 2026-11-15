import { ArrowRightIcon, StarIcon } from "@/components/lesson/icons";

/**
 * The two markers a subject can carry on a school sheet, each a word as well
 * as a colour:
 * - `strongest`: a small green tag with a gold star, "Strongest", printed in
 *   the site's type (a fact, not a teacher's remark).
 * - `practice`: "Try this next", the same small tag in the teacher's marker
 *   pink with an arrow, on the one subject to work on (owner, 2026-11-15: a
 *   tag like "Strongest", not loose coloured text). `label` swaps the words.
 * - `lowest`: a quiet printed "Lowest grade" tag, for the lowest subject when
 *   it is not the one to try next (a fact, kept calm: no red pen).
 * Inline, so it sits after the subject's name on the same line.
 */
export function SubjectMark({ kind, label }: { kind: "strongest" | "practice" | "lowest"; label?: string }) {
  if (kind === "lowest") {
    return (
      <span className="inline-flex items-center rounded-full bg-sunken px-2 py-0.5 text-xs leading-none font-bold text-ink-muted ring-1 ring-line">
        {label ?? "Lowest grade"}
      </span>
    );
  }
  if (kind === "strongest") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-correct-tint py-0.5 pr-2 pl-1.5 text-xs leading-none font-bold text-correct">
        <StarIcon size={13} className="text-accent" />
        {label ?? "Strongest"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary-tint py-0.5 pr-1.5 pl-2 text-xs leading-none font-bold text-marker">
      {label ?? "Try this next"}
      <ArrowRightIcon size={12} />
    </span>
  );
}

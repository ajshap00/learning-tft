import { StarIcon } from "@/components/lesson/icons";

/**
 * The two markers a subject can carry on a school sheet, each a word as well
 * as a colour:
 * - `strongest`: a small green tag with a gold star, "Strongest", printed in
 *   the site's type (a fact, not a teacher's remark).
 * - `practice`: "try this next!" in the teacher's red hand, on the one subject
 *   to work on (the only exclamation mark the site allows). `label` swaps the words.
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
  return <span className="font-hand text-lg leading-none font-normal text-marker">{label ?? "try this next!"}</span>;
}

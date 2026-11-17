import { ArrowRightIcon, StarIcon } from "@/components/lesson/icons";
import { Badge } from "@/components/ui/Badge";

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
      <Badge>{label ?? "Lowest grade"}</Badge>
    );
  }
  if (kind === "strongest") {
    return (
      <Badge tone="correct">
        <StarIcon size={12} className="text-accent" />
        {label ?? "Strongest"}
      </Badge>
    );
  }
  return (
    <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-primary-tint px-2 text-micro leading-none font-bold whitespace-nowrap text-marker">
      {label ?? "Try this next"}
      <ArrowRightIcon size={12} />
    </span>
  );
}

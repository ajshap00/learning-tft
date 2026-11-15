import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightIcon } from "@/components/lesson/icons";
import type { GradeLetter } from "@/lib/rating/types";
import { GradeBar } from "./GradeBar";
import { gradeWord } from "./grades";
import { MarkerGrade } from "./MarkerGrade";
import { SubjectMark } from "./SubjectMark";

export type SheetSubject = {
  key: string;
  name: string;
  letter: GradeLetter | null;
  /** 0 to 100, or null without enough data. Drawn as the row's bar. */
  score: number | null;
  /** The one subject to work on next: a small "Try this next" tag in marker pink. */
  focus?: boolean;
  /** Words for the focus tag instead of "Try this next" (such as "lowest grade"). */
  focusLabel?: string;
  /** The best subject on the sheet: a small green "Strongest" tag with a star. */
  strongest?: boolean;
  /** The lowest graded subject when it is not the focus: a quiet printed "Lowest grade" tag. */
  lowest?: boolean;
  /** What the unfolded view says about this subject (SubjectSheet only). */
  detail?: ReactNode;
  /** One line always shown under the row (a game's own number), when given. */
  line?: ReactNode;
  /** The small line beside the bar, such as "8 of 10 right". Defaults to "74 of 100". */
  note?: ReactNode;
  /**
   * The row's link to its lesson or quiz: a short visible word plus a full label for screen readers. With
   * `onClick` instead of `href` it is a button (a client page starting that subject's quiz; `disabled` while
   * another start loads).
   */
  action?: { label: string; srLabel: string; href: string } | { label: string; srLabel: string; onClick: () => void; disabled?: boolean };
};

/** The row's link: quiet until hovered, 44px tall. */
const ACTION =
  "inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-control bg-transparent px-2.5 text-sm font-bold text-ink-muted transition-colors hover:bg-raised hover:text-ink";

/**
 * One subject on one line, the same on every school sheet: the circled
 * marker grade, the name (bold) with its marker ("Strongest" or "try this
 * next!"), the word for the letter (or `emptyLabel`) and its count, a small
 * bar in the letter's colour, and the link. The bar sits beside the words
 * when the row's container is at least 32rem wide (`@container` on a parent:
 * SubjectSheet's list sets it), and tucks under the name otherwise.
 * `index` staggers the marks down a column; set `--d` on the row's parent to
 * time the bar after its letter. A server component: any page can use it.
 */
export function SubjectRow({
  subject,
  index = 0,
  showAction = true,
  emptyLabel = "Not enough data",
}: {
  subject: SheetSubject;
  index?: number;
  showAction?: boolean;
  /** The words for a subject with no letter yet ("2 more answers for a grade"). */
  emptyLabel?: string;
}) {
  const score = subject.score === null ? null : Math.max(0, Math.min(100, subject.score));
  const note = subject.note ?? (score !== null ? `${Math.floor(score)} of 100` : null);
  const action = subject.action;

  return (
    <div className="flex items-center gap-3">
      <MarkerGrade letter={subject.letter} index={index} emptyLabel={emptyLabel} />
      <div className="grid min-w-0 flex-1 items-center gap-x-5 gap-y-1.5 @lg:grid-cols-[minmax(0,1fr)_minmax(4rem,9rem)]">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base leading-tight font-extrabold">
            {subject.name}
            {subject.strongest && <SubjectMark kind="strongest" />}
            {subject.focus && <SubjectMark kind="practice" label={subject.focusLabel} />}
            {subject.lowest && !subject.focus && <SubjectMark kind="lowest" />}
          </h3>
          <p className="text-sm leading-snug text-ink-muted">
            {subject.letter ? (
              <>
                <span aria-hidden="true" className="font-semibold text-ink">
                  {gradeWord(subject.letter)}
                </span>
                {score !== null && !subject.note && <span className="sr-only">{Math.floor(score)} out of 100</span>}
              </>
            ) : (
              <span aria-hidden="true">{emptyLabel}</span>
            )}
            {note && (
              <span aria-hidden={subject.note ? undefined : true} className="whitespace-nowrap tabular">
                {" · "}
                {note}
              </span>
            )}
          </p>
        </div>
        <GradeBar value={score} letter={subject.letter} />
      </div>
      {showAction && action && "onClick" in action && (
        <button type="button" onClick={action.onClick} disabled={action.disabled} className={`${ACTION} disabled:cursor-wait disabled:opacity-60`}>
          <span aria-hidden="true">{action.label}</span>
          <span className="sr-only">{action.srLabel}</span>
          <ArrowRightIcon size={14} />
        </button>
      )}
      {showAction && action && "href" in action && (
        <Link href={action.href} className={ACTION}>
          <span aria-hidden="true">{action.label}</span>
          <span className="sr-only">{action.srLabel}</span>
          <ArrowRightIcon size={14} />
        </Link>
      )}
    </div>
  );
}

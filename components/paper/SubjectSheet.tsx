"use client";

import { useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { calm } from "@/components/game/motion";
import { Button } from "@/components/ui/Button";
import { Collapse } from "@/components/ui/Collapse";
import type { GradeLetter } from "@/lib/rating/types";
import { gradeWord, LETTER_INK } from "./grades";
import { SHEET_LABEL } from "./links";
import { MarkerGrade } from "./MarkerGrade";
import { Sheet } from "./Sheet";
import { Squiggle } from "./Squiggle";
import { SubjectRow, type SheetSubject } from "./SubjectRow";

export type { SheetSubject } from "./SubjectRow";

/**
 * One sheet for the school pieces: the report card (many games), a game's
 * test results (one game). A lit tile with a faint squared ruling; the site's
 * own type for the title, labels, subjects and numbers; the teacher's hand
 * only for what a teacher writes (the circled marker grades, "try this
 * next!", the teacher's note). Read top to bottom in order of weight: the
 * title, the overall grade (when there is one) big with its word and score,
 * the teacher's note (what went well, one thing to try, the lesson), then
 * each subject as one SubjectRow, the unfold button under the list, and the
 * foot (plain facts, links on, the signature line). Unfolding adds each
 * subject's detail under its row and keeps the reader at the top of the sheet.
 */
export function SubjectSheet({
  headingId,
  title,
  kicker,
  meta,
  overall,
  overallLabel = "Coaching grade",
  overallNote,
  notice,
  subjects,
  extra,
  teacher,
  footLine,
  nav,
  subjectsLabel = "Subjects",
  emptyLabel,
  signature = true,
  openLabel,
  closeLabel,
  className = "",
}: {
  headingId: string;
  title: string;
  /** Small printed line above the title: "Ranked game · private to you". */
  kicker: string;
  /** Under the title: who it is for. */
  meta: ReactNode;
  /** The overall grade, circled big under the title with its word and score (a game's test results). */
  overall?: { letter: GradeLetter; score: number };
  /** What the overall grade is, printed above its word and said to screen readers. Default "Coaching grade". */
  overallLabel?: string;
  /** One quiet line beside the overall grade, such as "Marked on 6 of 6 subjects". */
  overallNote?: ReactNode;
  /** A boxed note under the header, such as "Marked on 4 of 6 subjects". */
  notice?: ReactNode;
  subjects: SheetSubject[];
  /** A compact section under the subjects, such as a game's team notes. */
  extra?: ReactNode;
  /** The teacher's note and lesson link, under the header (before the subjects). */
  teacher: ReactNode;
  /** One line of plain facts in the foot. */
  footLine: ReactNode;
  /** Quiet links on from the sheet, in the foot (paperLinkClass(false)). */
  nav?: ReactNode;
  /** Small printed label over the subject list. */
  subjectsLabel?: string;
  /** Words for a subject with no letter (SubjectRow's default "Not enough data"). */
  emptyLabel?: string;
  /** The "Parent's signature" hairline at the very end. */
  signature?: boolean;
  /** Labels of the unfold button; leave both out for a sheet that does not unfold. */
  openLabel?: string;
  closeLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  /** Folding changes the sheet's height, so bring its top back into view (gliding, while the write-ups fold) and put focus there. */
  function toggle() {
    setOpen((v) => !v);
    requestAnimationFrame(() => {
      headingRef.current?.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" });
      headingRef.current?.focus({ preventScroll: true });
    });
  }

  return (
    <Sheet aria-labelledby={headingId} className={className}>
      <header className="px-5 pt-5 sm:px-6 sm:pt-6">
        <p className={SHEET_LABEL}>{kicker}</p>
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className="mt-1.5 scroll-mt-24 text-2xl outline-none sm:text-3xl">
          {title}
          {overall && (
            <span className="sr-only">
              : {overallLabel.toLowerCase()} {overall.letter}, {gradeWord(overall.letter)}, {Math.floor(overall.score)} out of 100
            </span>
          )}
        </h2>
        <Squiggle className="mt-1 w-24 text-marker sm:w-28" />
        <div className="mt-2 text-base leading-snug text-ink-muted">{meta}</div>

        {overall && (
          // The headline of the sheet: the grade circled big, its word large in the letter's colour, the score quiet beside it.
          <div aria-hidden="true" className="mt-5 flex items-center gap-4 border-t border-line pt-5 sm:gap-5">
            <MarkerGrade letter={overall.letter} size="lg" label={false} />
            <div className="min-w-0">
              <p className={SHEET_LABEL}>{overallLabel}</p>
              <p className={`mt-1 text-3xl leading-none font-extrabold sm:text-4xl ${LETTER_INK[overall.letter]}`}>
                {gradeWord(overall.letter)}
              </p>
              <p className="mt-1.5 text-sm leading-snug text-ink-muted">
                <span className="font-bold text-ink tabular">{Math.floor(overall.score)}</span>
                <span className="tabular"> of 100</span>
                {overallNote && <> · {overallNote}</>}
              </p>
            </div>
          </div>
        )}
      </header>

      {notice && <p className="mx-5 mt-4 rounded-control bg-sunken px-4 py-2.5 text-base leading-snug sm:mx-6">{notice}</p>}

      {/* The teacher's note comes before the subjects: the one thing to take away, read first. A marker rule, not another box. */}
      <div className="mx-5 mt-5 border-l-[3px] border-marker/70 pl-4 sm:mx-6">
        <h3 className={SHEET_LABEL}>Teacher&apos;s note</h3>
        {teacher}
      </div>

      <h3 className={`mx-5 mt-6 mb-1 sm:mx-6 ${SHEET_LABEL}`}>{subjectsLabel}</h3>
      {/* A container, so each row puts its bar beside the words only when the sheet itself is wide (it can sit in a narrow column). */}
      <ul id={listId} className="@container m-0 list-none px-5 sm:px-6">
        {subjects.map((subject, i) => (
          <li key={subject.key} style={{ "--d": `${350 + i * 120}ms` } as CSSProperties} className="border-t border-line py-2.5">
            <SubjectRow subject={subject} index={i} showAction={!open} emptyLabel={emptyLabel} />
            {subject.line && <p className="mt-1 min-w-0 text-sm leading-snug text-ink sm:pl-[3.75rem]">{subject.line}</p>}
            {subject.detail && (
              <Collapse open={open} className="mt-2 mb-2 ml-[3.75rem] min-w-0 border-l-2 border-line-strong pl-4 text-base leading-relaxed text-ink max-sm:ml-1">
                {subject.detail}
              </Collapse>
            )}
          </li>
        ))}
      </ul>

      {openLabel && closeLabel && (
        <div className="border-t border-line px-5 py-3 sm:px-6">
          <Button variant="secondary" aria-expanded={open} aria-controls={listId} onClick={toggle}>
            {open ? closeLabel : openLabel}
          </Button>
        </div>
      )}

      {extra && <div className="border-t border-line px-5 py-3 sm:px-6">{extra}</div>}

      <footer className="border-t border-line-strong px-5 pt-3 pb-5 sm:px-6">
        <p className="text-sm leading-snug text-ink-muted">{footLine}</p>
        {nav && <nav aria-label="From this sheet" className="mt-1 flex flex-wrap gap-x-6">{nav}</nav>}
        {signature && (
          <p aria-hidden="true" className={`mt-3 flex items-end gap-3 ${SHEET_LABEL}`}>
            Parent&apos;s signature
            <span className="mb-1 h-px flex-1 bg-line-strong" />
          </p>
        )}
      </footer>
    </Sheet>
  );
}

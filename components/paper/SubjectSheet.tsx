"use client";

import Link from "next/link";
import { useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRightIcon } from "@/components/lesson/icons";
import { Button } from "@/components/ui/Button";
import { LETTER_LABELS } from "@/content/grading";
import type { GradeLetter } from "@/lib/rating/types";
import { LETTER_FILL, MarkerGrade } from "./MarkerGrade";
import { Sheet } from "./Sheet";
import { Squiggle } from "./Squiggle";

export type SheetSubject = {
  key: string;
  name: string;
  letter: GradeLetter | null;
  /** 0 to 100, or null without enough data. Drawn as the row's bar. */
  score: number | null;
  /** The one subject to work on next: "try this next!" in marker. */
  focus?: boolean;
  /** What the unfolded view says about this subject. */
  detail: ReactNode;
  /** The small line beside the bar, such as "8 of 10 right". Defaults to the score out of 100. */
  note?: ReactNode;
  /** Said instead of "Not enough data" when there is no letter yet. */
  emptyLabel?: string;
  /** The row's link to its lesson or quiz: a short visible word plus a full label for screen readers. */
  action?: { label: string; srLabel: string; href?: string; onClick?: () => void };
};

/** Small printed label: crisp capitals in the body face. */
export const SHEET_LABEL = "text-xs font-bold tracking-[0.12em] text-ink-muted uppercase";

/**
 * One sheet for the school pieces: the report card (many games), a game's
 * test results (one game) and the quiz gradebook. A lit tile with a faint
 * squared ruling; the site's own type for the title, labels, subjects and
 * numbers; the teacher's hand only for what a teacher writes (the circled
 * marker grades, "try this next!", the teacher's note). Each subject is one
 * tidy row: grade, name and word, a small bar with its count, and a link to
 * its lesson or quiz. The unfold button (optional) adds each subject's detail
 * under its row and keeps the reader at the top of the sheet.
 */
export function SubjectSheet({
  headingId,
  title,
  kicker,
  meta,
  overall,
  notice,
  subjects,
  teacher,
  footLine,
  openLabel,
  closeLabel,
  signature = true,
  className = "",
}: {
  headingId: string;
  title: string;
  /** Small printed line above the title: "Ranked game · private to you". */
  kicker: string;
  /** Under the title: who it is for. */
  meta: ReactNode;
  /** The overall grade, circled big in the corner (a game's test results). */
  overall?: { letter: GradeLetter; score: number };
  /** A boxed note under the header, such as "Marked on 4 of 6 subjects". */
  notice?: ReactNode;
  subjects: SheetSubject[];
  /** The teacher's note and lesson link, in the footer. */
  teacher: ReactNode;
  /** One line of plain facts under the teacher's note. */
  footLine: ReactNode;
  /** Labels of the unfold button; leave both out for a sheet that does not unfold. */
  openLabel?: string;
  closeLabel?: string;
  /** The "Parent's signature" line at the foot (on by default). */
  signature?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  /** Folding changes the sheet's height, so bring its top back into view and put focus there. */
  function toggle() {
    setOpen((v) => !v);
    requestAnimationFrame(() => {
      headingRef.current?.scrollIntoView({ block: "start" });
      headingRef.current?.focus({ preventScroll: true });
    });
  }

  return (
    <Sheet aria-labelledby={headingId} className={className}>
      <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
        <div className="min-w-0">
          <p className={SHEET_LABEL}>{kicker}</p>
          <h2
            id={headingId}
            ref={headingRef}
            tabIndex={-1}
            className="mt-1.5 scroll-mt-24 text-2xl outline-none sm:text-3xl"
          >
            {title}
            {overall && (
              <span className="sr-only">
                : coaching grade {overall.letter}, {LETTER_LABELS[overall.letter]}, {Math.floor(overall.score)} out of 100
              </span>
            )}
          </h2>
          <Squiggle className="mt-1 w-24 text-marker sm:w-28" />
          <div className="mt-2 text-base leading-snug text-ink-muted">{meta}</div>
        </div>
        {overall && (
          <div aria-hidden="true" className="flex shrink-0 flex-col items-center text-center">
            <MarkerGrade letter={overall.letter} size="lg" label={false} />
            <p className="mt-1 text-base leading-tight font-bold text-ink">{LETTER_LABELS[overall.letter]}</p>
            <p className="text-sm leading-tight text-ink-muted tabular">{Math.floor(overall.score)}/100</p>
          </div>
        )}
      </header>

      {notice && (
        <p className="mx-5 mb-4 rounded-control bg-sunken px-4 py-2.5 text-base leading-snug sm:mx-6">{notice}</p>
      )}

      <ul id={listId} className="m-0 list-none px-5 sm:px-6">
        {subjects.map((subject, i) => (
          <li
            key={subject.key}
            style={{ "--d": `${350 + i * 120}ms` } as CSSProperties}
            className="border-t border-line py-2.5"
          >
            <SubjectRow subject={subject} index={i} showAction={!open} />
            {open && (
              <div className="mt-2 mb-2 min-w-0 text-base leading-relaxed text-ink sm:pl-[3.75rem]">{subject.detail}</div>
            )}
          </li>
        ))}
      </ul>

      <footer className="border-t border-line-strong px-5 pt-4 pb-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
          <div className="min-w-0 flex-1 basis-72">
            <h3 className={SHEET_LABEL}>Teacher&apos;s note</h3>
            {teacher}
          </div>
          {openLabel && closeLabel && (
            <Button variant="secondary" aria-expanded={open} aria-controls={listId} onClick={toggle}>
              {open ? closeLabel : openLabel}
            </Button>
          )}
        </div>

        <p className="mt-3 border-t border-line pt-3 text-sm leading-snug text-ink-muted">{footLine}</p>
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

/**
 * One subject on one line: the circled grade, the name with its word (or how
 * many answers are still needed), a small bar with its count, and the link.
 * On phones the bar tucks under the name.
 */
function SubjectRow({ subject, index, showAction }: { subject: SheetSubject; index: number; showAction: boolean }) {
  const score = subject.score === null ? null : Math.max(0, Math.min(100, subject.score));
  const note = subject.note ?? (score !== null ? `${Math.floor(score)}/100` : null);
  const bar = (
    <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-sunken ring-1 ring-line">
      {score !== null && (
        <div
          // The fill takes the grade's own colour (the site's yellow while a subject has no grade yet), so progress stands out.
          className={`h-full origin-left animate-fill rounded-full ${subject.letter ? LETTER_FILL[subject.letter] : "bg-accent"} [animation-delay:calc(var(--d)_+_250ms)]`}
          style={{ width: `${Math.max(score, 4)}%` }}
        />
      )}
    </div>
  );
  const action = subject.action;
  const actionClass =
    "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1 rounded-control bg-transparent px-2.5 text-sm font-bold text-ink-muted transition-colors hover:bg-raised hover:text-ink";
  const actionInner = action && (
    <>
      <span aria-hidden="true">{action.label}</span>
      <span className="sr-only">{action.srLabel}</span>
      <ArrowRightIcon size={14} />
    </>
  );

  return (
    <div className="flex items-center gap-3">
      <MarkerGrade letter={subject.letter} index={index} />
      <div className="grid min-w-0 flex-1 items-center gap-x-5 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(4rem,9rem)]">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-baseline gap-x-2 text-base leading-tight font-extrabold">
            {subject.name}
            {subject.focus && <span className="font-hand text-lg leading-none font-normal text-marker">try this next!</span>}
          </h3>
          <p className="text-sm leading-snug text-ink-muted">
            {subject.letter ? (
              <>
                <span aria-hidden="true" className="font-semibold text-ink">
                  {LETTER_LABELS[subject.letter]}
                </span>
                {score !== null && <span className="sr-only">{Math.floor(score)} out of 100</span>}
              </>
            ) : (
              (subject.emptyLabel ?? "Not enough data")
            )}
            {note && (
              <span aria-hidden={subject.note ? undefined : true} className="tabular">
                {" · "}
                {note}
              </span>
            )}
          </p>
        </div>
        {bar}
      </div>
      {showAction &&
        action &&
        (action.href ? (
          <Link href={action.href} className={actionClass}>
            {actionInner}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className={actionClass}>
            {actionInner}
          </button>
        ))}
    </div>
  );
}

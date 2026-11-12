"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { LETTER_LABELS } from "@/content/grading";
import type { GradeLetter } from "@/lib/rating/types";
import { MarkerGrade } from "./MarkerGrade";
import { Sheet } from "./Sheet";
import { Squiggle } from "./Squiggle";

export type SheetSubject = {
  key: string;
  name: string;
  letter: GradeLetter | null;
  /** 0 to 100, or null without enough data. */
  score: number | null;
  /** The one subject to work on next: marked in the unfolded view. */
  focus?: boolean;
  /** What the unfolded view says about this subject. */
  detail: ReactNode;
  /** A small printed line under the grade word, such as "12 answers counted". */
  note?: ReactNode;
  /** Said instead of "Not enough data" when there is no letter yet. */
  emptyLabel?: string;
};

/** Small printed-form label: crisp capitals in the body face. */
const LABEL = "text-xs font-bold tracking-[0.12em] text-card-muted uppercase";

/**
 * One sheet for both paper screens: the report card (many games) and a game's
 * test results (one game). They share everything but their words, so they
 * read as the same school's paperwork: a printed form in crisp type, filled
 * in by hand. Title in handwriting, the six subjects each with a red-marker
 * grade and its word, the teacher's note, a line of plain facts and a
 * signature line. Folded it is small; the button unfolds each subject's
 * detail and keeps the reader at the top of the sheet.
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
  envelope = false,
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
  envelope?: boolean;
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
    <Sheet envelope={envelope} aria-labelledby={headingId} className={className}>
      <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-4 sm:px-8 sm:pt-6">
        <div className="min-w-0">
          <p className={LABEL}>{kicker}</p>
          <h2
            id={headingId}
            ref={headingRef}
            tabIndex={-1}
            className="mt-1 scroll-mt-24 font-hand text-3xl leading-none font-normal tracking-wide text-card-ink uppercase outline-none sm:text-5xl"
          >
            {title}
            {overall && (
              <span className="sr-only">
                : coaching grade {overall.letter}, {LETTER_LABELS[overall.letter]}, {Math.floor(overall.score)} out of 100
              </span>
            )}
          </h2>
          <Squiggle className="mt-1 w-40 text-card-ink sm:w-52" />
          <div className="mt-2 text-base leading-snug text-card-muted">{meta}</div>
        </div>
        {overall && (
          <div aria-hidden="true" className="flex shrink-0 flex-col items-center text-center">
            <MarkerGrade letter={overall.letter} size="lg" label={false} />
            <p className="mt-1 text-base leading-tight font-bold text-pen">{LETTER_LABELS[overall.letter]}</p>
            <p className="text-sm leading-tight text-card-muted tabular">{Math.floor(overall.score)}/100</p>
          </div>
        )}
      </header>

      {notice && (
        <p className="mx-5 mb-4 rounded-md border border-card-ink/25 px-4 py-2 text-base leading-snug sm:mx-8">
          {notice}
        </p>
      )}

      <ul
        id={listId}
        className={`m-0 grid list-none px-5 sm:px-8 ${open ? "" : `${subjects.length % 3 === 0 ? "grid-cols-3" : "grid-cols-2"} gap-x-1 sm:grid-cols-2 sm:gap-x-10`}`}
      >
        {subjects.map((subject, i) =>
          open ? (
            <li
              key={subject.key}
              className="grid gap-x-6 gap-y-3 border-t border-card-ink/20 py-4 sm:grid-cols-[13rem_minmax(0,1fr)]"
            >
              <div className="flex items-center gap-3 sm:items-start">
                <MarkerGrade letter={subject.letter} index={i} />
                <div className="min-w-0">
                  <h3 className="font-hand text-2xl leading-tight font-normal tracking-wide text-card-ink uppercase">
                    {subject.name}
                  </h3>
                  <SubjectWord subject={subject} withScore />
                  {subject.focus && (
                    <p className="font-marker text-base leading-tight text-pen">try this next!</p>
                  )}
                </div>
              </div>
              <div className="min-w-0 text-base leading-relaxed text-card-ink">{subject.detail}</div>
            </li>
          ) : (
            <li
              key={subject.key}
              className="flex flex-col-reverse items-center gap-1 border-t border-card-ink/20 py-2.5 text-center sm:flex-row sm:justify-between sm:gap-4 sm:text-left"
            >
              <div className="min-w-0">
                <h3 className="font-hand text-base leading-tight font-normal text-card-ink uppercase sm:text-2xl sm:tracking-wide">
                  {subject.name}
                </h3>
                <SubjectWord subject={subject} />
              </div>
              <MarkerGrade letter={subject.letter} index={i} />
            </li>
          ),
        )}
      </ul>

      <footer className="border-t-2 border-card-ink px-5 pt-4 pb-4 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
          <div className="min-w-0 flex-1 basis-72">
            <h3 className={LABEL}>Teacher&apos;s note</h3>
            {teacher}
          </div>
          {openLabel && closeLabel && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={listId}
              onClick={toggle}
              className="inline-flex min-h-12 cursor-pointer items-center rounded-md border-2 border-card-ink bg-transparent px-4 text-base font-bold text-card-ink transition-colors hover:bg-card-ink hover:text-card"
            >
              {open ? closeLabel : openLabel}
            </button>
          )}
        </div>

        <p className="mt-3 border-t border-card-ink/20 pt-3 text-sm leading-snug text-card-muted">{footLine}</p>
        {signature && (
          <p aria-hidden="true" className={`mt-3 flex items-end gap-3 ${LABEL}`}>
            Parent&apos;s signature
            <span className="mb-1 h-px flex-1 bg-card-ink/40" />
          </p>
        )}
      </footer>
    </Sheet>
  );
}

/** The word for a grade ("Strong") in red, with the score when the sheet is unfolded. */
function SubjectWord({ subject, withScore = false }: { subject: SheetSubject; withScore?: boolean }) {
  const note = subject.note ? <p className="text-sm leading-tight text-card-muted">{subject.note}</p> : null;
  if (!subject.letter) {
    return (
      <>
        <p className="text-sm leading-tight text-card-muted">{subject.emptyLabel ?? "Not enough data"}</p>
        {note}
      </>
    );
  }
  return (
    <>
      <p className="text-sm leading-tight font-bold text-pen sm:text-base">
        <span aria-hidden="true">{LETTER_LABELS[subject.letter]}</span>
        {withScore && subject.score !== null && (
          <span className="font-normal text-card-muted tabular">
            <span aria-hidden="true"> · {Math.floor(subject.score)}/100</span>
            <span className="sr-only">{Math.floor(subject.score)} out of 100</span>
          </span>
        )}
      </p>
      {note}
    </>
  );
}

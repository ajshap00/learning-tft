"use client";

import Link from "next/link";
import { useMemo, type CSSProperties } from "react";
import { lookOf } from "@/components/hub/looks";
import { CheckIcon, StarIcon } from "@/components/lesson/icons";
import { useProgress } from "@/components/lesson/useProgress";
import { finalQuizHref, finalStatusLine } from "@/components/quiz/final/status";
import { ReadAgain } from "@/components/quiz/ReadAgain";
import { useFinalDevice } from "@/components/quiz/final/useFinalQuiz";
import { useGradebook } from "@/components/quiz/useGradebook";
import { GradeBar } from "@/components/paper/GradeBar";
import { paperLinkClass, SHEET_LABEL, TEACHER_HAND } from "@/components/paper/links";
import { SheetFigure } from "@/components/paper/SheetFigure";
import { Sheet } from "@/components/paper/Sheet";
import { Squiggle } from "@/components/paper/Squiggle";
import { SubjectRow, type SheetSubject } from "@/components/paper/SubjectRow";
import { Button } from "@/components/ui/Button";
import { FINAL_QUIZ, QUIZ } from "@/config/quiz";
import { LESSONS_HREF, type TrackId } from "@/lib/lessons/types";
import {
  learningReport,
  type LearningReport as Report,
  type NextStep,
  type ReportSubject,
  type ReportTrack,
  type ReportTrackState,
} from "@/lib/player/learning-report";
import { gradeBarScore, needsReview } from "@/lib/quizzes/gradebook";
import type { ReviewLessons } from "@/lib/quizzes/hub";
import type { QuizSubject } from "@/lib/quizzes/types";

/** Where the full quiz gradebook lives (the quizzes page's gradebook sheet; it may be folded on that device). */
export const GRADEBOOK_HREF = "/quizzes#quiz-gradebook";

const lessonHref = (track: TrackId, id: string) => `/lessons/${track}/${id}`;

/**
 * The learning report card at the top of Profile, for everyone (guests too):
 * the course's progress from this device's lesson progress, quiz gradebook
 * and final quiz results (an account's copy is synced into them on page
 * load). Counts first (lessons done, final quizzes passed, quiz subjects
 * graded; there is no overall grade to invent), the teacher's note with the
 * one next step, each lesson level as a ruled row, the strongest and lowest
 * practice quiz subjects (highlights only; the full gradebook is on
 * /quizzes), and what the latest finished lessons taught. Practice quiz
 * letters and final quiz results never mix: a final quiz is passed or not,
 * with its best score. Nothing shows until the stores are read, so nothing
 * flashes.
 */
export function LearningReport({
  tracks,
  subjects,
  reviewLessons = {},
}: {
  tracks: ReportTrack[];
  subjects?: QuizSubject[];
  /** Each subject's lesson to read again (lib/quizzes/load.ts `getReportQuizzes`), linked under a low highlighted grade. */
  reviewLessons?: ReviewLessons;
}) {
  const { progress, ready: progressReady } = useProgress();
  const { book, ready: bookReady } = useGradebook();
  const { device, ready: finalReady } = useFinalDevice();
  const ready = progressReady && bookReady && finalReady;
  const report = useMemo(
    // `subjects`: the ones /quizzes offers (getOfferedSubjects), so the next step is always one that page can start.
    () => learningReport(tracks, progress, book, device.results, subjects ? { subjects } : {}),
    [tracks, progress, book, device.results, subjects],
  );

  return (
    <Sheet id="learning-report" aria-labelledby="learning-report-heading" className="scroll-mt-6">
      <header className="px-5 pt-5 sm:px-6 sm:pt-6">
        <p className={SHEET_LABEL}>Lessons and quizzes · private to you</p>
        <h2 id="learning-report-heading" className="mt-1.5 text-2xl sm:text-3xl">
          Report card
        </h2>
        <Squiggle className="mt-1 w-24 text-marker sm:w-28" />
        <p className="mt-2 max-w-prose text-base leading-snug text-ink-muted">
          Everything you have finished so far, from the lessons, practice quizzes and final quizzes.
        </p>
      </header>
      {!ready ? <ReportSkeleton /> : <ReportBody report={report} reviewLessons={reviewLessons} />}
    </Sheet>
  );
}

function ReportSkeleton() {
  return (
    <div aria-hidden="true" className="px-5 pt-6 pb-6 sm:px-6">
      <div className="grid grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 rounded-control bg-sunken" />
        ))}
      </div>
      <div className="mt-6 h-40 rounded-control bg-sunken" />
      <p className="sr-only">Loading your report card…</p>
    </div>
  );
}

function ReportBody({ report, reviewLessons }: { report: Report; reviewLessons: ReviewLessons }) {
  const { lessons, finals, subjects } = report;
  return (
    <>
      {report.started && (
        <dl className="m-0 mx-5 mt-5 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-5 sm:mx-6 sm:grid-cols-3">
          <SheetFigure label="Lessons done" value={lessons.done} of={lessons.total} />
          <SheetFigure label="Final quizzes passed" value={finals.passed} of={finals.total} />
          <SheetFigure
            label="Quiz subjects graded"
            value={subjects.graded}
            of={subjects.total}
            note={subjects.answered > 0 ? `from ${subjects.answered} recent practice answers` : undefined}
            className="col-span-2 sm:col-span-1"
          />
        </dl>
      )}

      <TeacherNote next={report.next} started={report.started} quizAnswers={report.subjects.answered} />

      <section aria-labelledby="report-levels" className="mt-6">
        <h3 id="report-levels" className={`mx-5 mb-1 sm:mx-6 ${SHEET_LABEL}`}>
          By level
        </h3>
        <ul className="m-0 list-none px-5 sm:px-6">
          {report.tracks.map((track, t) => (
            <LevelRow
              key={track.id}
              track={track}
              t={t}
              // The teacher's note already links the next lesson: no second link to it here.
              showContinue={!(report.next?.kind === "lesson" && report.next.track === track.id)}
              started={report.started}
            />
          ))}
        </ul>
      </section>

      {report.started && <QuizHighlights report={report} reviewLessons={reviewLessons} />}

      {report.learned.length > 0 && (
        <section aria-labelledby="report-learned" className="mx-5 mt-6 border-t border-line pt-4 sm:mx-6">
          <h3 id="report-learned" className={SHEET_LABEL}>
            What you&apos;ve learned lately
          </h3>
          <ul className="m-0 mt-2 list-none space-y-3 p-0">
            {report.learned.map((lesson) => (
              <li key={lesson.id} className="flex gap-3">
                <CheckIcon size={18} className="mt-1 shrink-0 text-correct" />
                <p className="min-w-0 text-base leading-snug">
                  <Link
                    href={lessonHref(lesson.track, lesson.id)}
                    className="-my-3 inline-block py-3 font-bold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
                  >
                    {lesson.title}
                  </Link>
                  <span className="text-ink-muted"> · {lesson.level}</span>
                  <span className="block text-ink-muted">You can now {lesson.goal}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-6 border-t border-line-strong px-5 pt-3 pb-5 sm:px-6">
        {report.started && (
          <p className="text-sm leading-snug text-ink-muted">
            Practice quiz grades count each subject&apos;s last {QUIZ.windowSize} answers, with a letter after{" "}
            {QUIZ.minAnswers}. A final quiz has no letter: you pass it with {Math.round(FINAL_QUIZ.passShare * 100)}%
            right.
          </p>
        )}
        <nav aria-label="From the report card" className="mt-1 flex flex-wrap gap-x-6">
          <Link href={LESSONS_HREF} className={paperLinkClass(false)}>
            All lessons
          </Link>
          {!report.started && (
            <Link href="/quizzes" className={paperLinkClass(false)}>
              Quizzes
            </Link>
          )}
        </nav>
        <p aria-hidden="true" className={`mt-3 flex items-end gap-3 ${SHEET_LABEL}`}>
          Parent&apos;s signature
          <span className="mb-1 h-px flex-1 bg-line-strong" />
        </p>
      </footer>
    </>
  );
}

/** The one next step, in the teacher's hand, with its button. Quiz work done before any lesson is named first. */
function TeacherNote({ next, started, quizAnswers }: { next: NextStep | null; started: boolean; quizAnswers: number }) {
  let line: string;
  let action: { href: string; label: string } | null = null;
  if (!next) {
    line = "Every lesson and final quiz done. Well earned.";
  } else if (next.kind === "final") {
    line = `${next.level} lessons all done. Time for its final quiz.`;
    action = {
      href: finalQuizHref(next.track),
      label: `Take the ${next.level} final quiz`,
    };
  } else if (next.kind === "lesson") {
    line = !next.first
      ? `Next up: ${next.lesson.title}.`
      : quizAnswers > 0
        ? "You've made a start on the quizzes. The lessons teach what they ask, so begin with lesson 1."
        : "Your report card fills in as you go. Start with lesson 1.";
    action = {
      href: lessonHref(next.track, next.lesson.id),
      label: next.first ? "Start the first lesson" : "Continue the lessons",
    };
  } else {
    line = `Every lesson done. Keep your quizzes sharp: ${next.subject.name} is up next.`;
    action = { href: "/quizzes", label: "Practice in the quizzes" };
  }
  return (
    <div className={`mx-5 border-l-[3px] border-marker/70 pl-4 sm:mx-6 ${started ? "mt-6" : "mt-5"}`}>
      <h3 className={SHEET_LABEL}>Teacher&apos;s note</h3>
      <p className={`${TEACHER_HAND} mt-1 text-marker`}>{line}</p>
      {action && (
        <div className="mt-3">
          <Button href={action.href} variant="advance" fullWidth className="sm:w-auto">
            {action.label}
          </Button>
        </div>
      )}
    </div>
  );
}

/** One lesson level: its name in the level's colour, lessons done with a bar, its final quiz and its practice subjects. */
function LevelRow({
  track,
  t,
  showContinue,
  started,
}: {
  track: ReportTrackState;
  t: number;
  showContinue: boolean;
  started: boolean;
}) {
  const look = lookOf(t);
  const pct = track.total === 0 ? 0 : (track.done / track.total) * 100;
  return (
    <li
      style={{ "--d": `${200 + t * 120}ms` } as CSSProperties}
      className="grid gap-x-6 gap-y-2 border-t border-line py-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
    >
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-2.5">
          <span className={`font-display text-xl leading-none ${look.text}`}>{track.level}</span>
          <span className="text-base leading-tight font-extrabold">{track.title}</span>
        </p>
        {started && (
          // A quiet cream bar: the level's colour stays on its name, so it never reads as a grade colour.
          <div className="mt-2 flex items-center gap-3">
            <GradeBar value={pct} fill="bg-ink-muted" className="flex-1" />
            <span className="shrink-0 text-sm text-ink-muted tabular">
              <span className="font-bold text-ink">{track.done}</span> of {track.total} lessons
            </span>
          </div>
        )}
      </div>
      {started ? (
        <div className="min-w-0 space-y-1 text-sm leading-snug">
          <FinalLine track={track} />
          <p className="text-ink-muted">
            <span className="font-bold text-ink">Practice quizzes</span> ·{" "}
            {track.subjects === 0
              ? "none for this level"
              : `${track.graded} of ${track.subjects} ${track.subjects === 1 ? "subject" : "subjects"} graded`}
          </p>
          {showContinue && track.nextLesson && track.done > 0 && (
            <Link
              href={lessonHref(track.id, track.nextLesson.id)}
              className="inline-flex min-h-11 items-center font-bold text-primary underline decoration-2 underline-offset-4 hover:text-ink"
            >
              Continue: {track.nextLesson.title}
            </Link>
          )}
        </div>
      ) : (
        // Before anything is started: just what the level covers, no row of zeros.
        <p className="text-sm leading-snug text-ink-muted sm:self-center">
          {track.total} lessons, then a final quiz
          {track.subjects > 0
            ? ` · ${track.subjects} practice quiz ${track.subjects === 1 ? "subject" : "subjects"}`
            : ""}
        </p>
      )}
    </li>
  );
}

/** A level's final quiz in words, with an icon for passed: never a letter (finalStatusLine is the same line as on the quizzes page). */
function FinalLine({ track }: { track: ReportTrackState }) {
  const { state } = track.final;
  return (
    <p className={state === "passed" ? "text-correct" : "text-ink-muted"}>
      {state === "passed" && <StarIcon size={14} className="mr-1 inline -translate-y-px text-accent" />}
      <span className={`font-bold ${state === "passed" ? "text-correct" : "text-ink"}`}>Final quiz</span> ·{" "}
      {state === "ready" && !track.final.best ? (
        <Link
          href={finalQuizHref(track.id)}
          className="-my-3 inline-block py-3 font-bold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
        >
          Ready to take
        </Link>
      ) : (
        finalStatusLine(track.final)
      )}
    </p>
  );
}

/**
 * Practice quiz highlights: the strongest and lowest subjects (two rows, not the full gradebook), or the one graded
 * subject while it is the only one, with "Read again: <lesson>" under a low grade, and the next one up.
 */
function QuizHighlights({ report, reviewLessons }: { report: Report; reviewLessons: ReviewLessons }) {
  const { strongest, lowest, onlyGraded, practice } = report;
  const rows: (SheetSubject & { review?: { title: string; href: string } })[] = [];
  const toRow = (s: ReportSubject, mark: "strongest" | "lowest" | "only") => ({
    key: `${mark}-${s.subject}`,
    name: s.name,
    letter: s.letter,
    score: gradeBarScore(s),
    note: `${s.correct} of ${s.answered} right`,
    strongest: mark === "strongest",
    // The lowest subject gets "try this next!" only when it is the quizzes page's next subject too; otherwise a quiet tag.
    focus: mark === "lowest" && s.subject === practice.subject,
    lowest: mark === "lowest",
    review: mark !== "strongest" && needsReview(s.letter) ? reviewLessons[s.subject] : undefined,
  });
  if (strongest) rows.push(toRow(strongest, "strongest"));
  if (lowest) rows.push(toRow(lowest, "lowest"));
  if (onlyGraded) rows.push(toRow(onlyGraded, "only"));
  // A low grade with its lesson is the one pointer: no "Up next" to another subject beside it.
  const reviewing = rows.some((r) => r.review);
  const shown = [strongest, lowest, onlyGraded].map((s) => s?.subject);
  const upNext = !reviewing && !shown.includes(practice.subject);
  const needed = Math.max(0, QUIZ.minAnswers - practice.answered);

  return (
    <section aria-labelledby="report-quizzes" className="mt-6">
      <h3 id="report-quizzes" className={`mx-5 mb-1 sm:mx-6 ${SHEET_LABEL}`}>
        Practice quiz highlights
      </h3>
      {rows.length > 0 ? (
        <ul className="@container m-0 list-none px-5 sm:px-6">
          {rows.map((row, i) => (
            <li
              key={row.key}
              style={{ "--d": `${350 + i * 120}ms` } as CSSProperties}
              className="border-t border-line py-2.5"
            >
              <SubjectRow subject={row} index={i} emptyLabel="No grade yet" />
              {row.review && <ReadAgain lesson={row.review} className="mt-1 pl-[3.75rem]" />}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mx-5 border-t border-line pt-3 text-base leading-snug text-ink-muted sm:mx-6">
          {report.subjects.graded === 0
            ? `No quiz grades yet: a subject gets its letter after ${QUIZ.minAnswers} answers.`
            : "Your graded subjects are level so far. Your strongest and lowest show here once one pulls ahead."}
        </p>
      )}
      <p className="mx-5 mt-1 text-sm leading-snug text-ink-muted sm:mx-6">
        {upNext && (
          <>
            Up next in the quizzes: <strong className="font-bold text-ink">{practice.name}</strong>
            {practice.letter === null && needed > 0
              ? ` (${needed} more ${needed === 1 ? "answer" : "answers"} for a grade)`
              : ""}
            .{" "}
          </>
        )}
        <Link
          href={GRADEBOOK_HREF}
          className="-my-3 inline-block py-3 font-bold text-primary underline decoration-2 underline-offset-4 hover:text-ink"
        >
          See every subject in the gradebook
        </Link>
      </p>
    </section>
  );
}

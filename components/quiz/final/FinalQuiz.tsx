"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GuestPrompt } from "@/components/account/GuestPrompt";
import { lookOf } from "@/components/hub/looks";
import { ArrowRightIcon, CheckIcon, StarIcon } from "@/components/lesson/icons";
import { LessonIcon } from "@/components/lesson/LessonIcon";
import { paperLinkClass, SHEET_LABEL } from "@/components/paper/links";
import { Sheet } from "@/components/paper/Sheet";
import { SheetFigure } from "@/components/paper/SheetFigure";
import { Squiggle } from "@/components/paper/Squiggle";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FINAL_QUIZ } from "@/config/quiz";
import { seededRng } from "@/lib/game/sandbox";
import type { TrackId } from "@/lib/lessons/types";
import { advance, attemptScore, withPick } from "@/lib/quizzes/attempt";
import { isPassed, lessonsToRevisit, makeFinalAttempt, passMark, type FinalAttempt, type FinalQuestion } from "@/lib/quizzes/final";
import { compareResults, type AttemptResult } from "@/lib/quizzes/history";
import type { ShownQuestion } from "@/lib/quizzes/types";
import { LessonTiles } from "../LessonTiles";
import { QuizQuestionView } from "../QuizQuestionView";
import { QuizReview } from "../QuizReview";
import { passMarkLine, useFinalStatus } from "./status";
import { currentFinalAttempt, currentFinalDevice, recordFinalResult, saveFinalAttempt, saveFinalDevice, useFinalAttempt } from "./useFinalQuiz";

export type FinalTrack = { id: TrackId; level: string; title: string; t: number };
export type FinalLesson = { id: string; title: string; href: string };

type Finished = { attempt: FinalAttempt; result: AttemptResult; earlier: AttemptResult[] };

/**
 * A track's final quiz (/lessons/<track>/final). Waits for stored progress,
 * then: locked (lessons left: how many, and links to each), the intro (what
 * it covers, the question count, the pass mark, last and best), the run (one
 * question at a time with a progress bar, the explanation after each answer;
 * saved on this device under its own key, so a refresh carries on), then the
 * results (score, Passed or Not yet, against last time, the lessons to go
 * over again, every question to review, misses first). Answers never count toward the subject
 * gradebook; the finished score is kept per track (and on the account).
 */
export function FinalQuiz({ track, lessons, pool, nextTrack, heading }: { track: FinalTrack; lessons: FinalLesson[]; pool: FinalQuestion[] | null; nextTrack?: FinalTrack; /** Overrides the not-yet card's heading (the done page says it is the finish line, not the quiz). */ heading?: string }) {
  const lessonIds = lessons.map((l) => l.id);
  const { status, ready } = useFinalStatus(track.id, lessonIds);
  const saved = useFinalAttempt(track.id);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [failed, setFailed] = useState(false);
  const topRef = useRef<HTMLDivElement | null>(null);
  const byId = new Map(lessons.map((l) => [l.id, l]));

  function scrollTop() {
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: "start" }));
  }

  /** A new attempt, steered away from the questions the last one asked here. */
  function start() {
    if (!pool) return;
    const device = currentFinalDevice();
    const attempt = makeFinalAttempt(pool, track.id, lessonIds, {
      rng: seededRng(Math.floor(Math.random() * 2 ** 31)),
      now: Date.now(),
      avoid: new Set(device.lastAsked[track.id] ?? []),
    });
    if (!attempt) {
      setFailed(true);
      return;
    }
    saveFinalDevice({ ...device, lastAsked: { ...device.lastAsked, [track.id]: attempt.questions.map((q) => q.id) } });
    saveFinalAttempt(track.id, attempt);
    setFinished(null);
    setFailed(false);
    scrollTop();
  }

  function answer(id: string, index: number, picked: string) {
    const current = currentFinalAttempt(track.id);
    if (!current || current.id !== id) return;
    const next = withPick(current, index, picked);
    if (next) saveFinalAttempt(track.id, next);
  }

  function next() {
    const current = currentFinalAttempt(track.id);
    if (!current) return;
    const moved = advance(current);
    if (moved === current) return;
    if (moved) saveFinalAttempt(track.id, moved);
    else {
      const { right, total } = attemptScore(current);
      const result = { right, total, at: Date.now() };
      const earlier = currentFinalDevice().results[track.id] ?? [];
      recordFinalResult(track.id, result);
      saveFinalAttempt(track.id, null);
      setFinished({ attempt: current, result, earlier });
    }
    scrollTop();
  }

  let body: React.ReactNode;
  if (!ready) {
    body = (
      <div aria-busy="true" className="min-h-[28rem] rounded-card bg-surface opacity-60 shadow-card">
        <p className="sr-only">Loading the final quiz…</p>
      </div>
    );
  } else if (finished) {
    body = <Results track={track} finished={finished} byId={byId} nextTrack={nextTrack} onAgain={start} />;
  } else if (!status.unlocked) {
    body = <Locked track={track} heading={heading} remaining={status.remaining.flatMap((id) => byId.get(id) ?? [])} passedBest={status.passed ? status.best : undefined} />;
  } else if (saved) {
    const q = saved.questions[saved.index];
    body = (
      <Run
        track={track}
        attempt={saved}
        question={shown(q, byId)}
        onAnswer={(picked) => answer(saved.id, saved.index, picked)}
        onNext={next}
      />
    );
  } else if (!pool) {
    body = <NotReady track={track} />;
  } else {
    body = <Intro track={track} lessonCount={lessons.length} last={status.last} best={status.best} onStart={start} failed={failed} />;
  }

  return (
    <div ref={topRef} className="scroll-mt-4">
      {body}
    </div>
  );
}

/** A final question as the shared question screen reads it, with its main lesson as the "Review" link. */
function shown(q: FinalQuestion, byId: Map<string, FinalLesson>): ShownQuestion {
  const lesson = byId.get(q.lessons[0]);
  return {
    prompt: q.question,
    options: q.options,
    correctOptionId: q.correctOptionId,
    explanation: q.explanation,
    ...(q.optionNotes ? { optionNotes: q.optionNotes } : {}),
    ...(lesson ? { lesson: { title: lesson.title, href: lesson.href } } : {}),
  };
}

/** The level and "Final quiz" as a small tag in the track's colour. */
function Kicker({ track }: { track: FinalTrack }) {
  const look = lookOf(track.t);
  return (
    <p className="flex items-center gap-2 text-base font-bold whitespace-nowrap text-ink-muted">
      <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${look.tint} ${look.text}`}>
        {track.level}
        <span className="sr-only">:</span>
      </span>
      Final quiz
    </p>
  );
}

/** The flag on a big round badge: lit in the track's colour, green once passed, grey while locked. */
function Badge({ track, tone }: { track: FinalTrack; tone: "open" | "passed" | "locked" }) {
  const look = lookOf(track.t);
  const cls = tone === "passed" ? "bg-correct text-on-accent shadow-glow" : tone === "open" ? `${look.bg} text-on-accent shadow-card` : "bg-sunken text-ink-muted ring-1 ring-line";
  return (
    <span aria-hidden="true" className={`flex size-16 shrink-0 items-center justify-center rounded-full sm:size-20 ${cls} ${tone === "passed" ? "animate-pop" : ""}`}>
      {tone === "passed" ? <StarIcon size={36} /> : <LessonIcon name="flag" size={36} />}
    </span>
  );
}

function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return ref;
}

function Locked({ track, heading, remaining, passedBest }: { track: FinalTrack; heading?: string; remaining: FinalLesson[]; passedBest?: AttemptResult }) {
  const n = remaining.length;
  const first = remaining[0];
  return (
    <Card padding="lg" elevation="lift" className="animate-rise">
      <div className="flex items-start gap-4 sm:gap-6">
        <Badge track={track} tone="locked" />
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight sm:text-4xl">{heading ?? `${track.level} final quiz`}</h1>
          <div className="mt-2">
            <Kicker track={track} />
          </div>
          <p className="mt-3 max-w-prose text-lg">
            It opens once every {track.level} lesson is done. {n} {n === 1 ? "lesson" : "lessons"} to go.
          </p>
          {passedBest && (
            <p className="mt-2 max-w-prose text-base text-ink-muted">
              You passed it before, with {passedBest.right} of {passedBest.total}.
            </p>
          )}
        </div>
      </div>
      <h2 className="mt-7 text-lg">Still to do</h2>
      <LessonLinks lessons={remaining.slice(0, 3)} />
      {n > 3 && (
        <details className="motion-details group">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-2 text-base font-bold text-ink-muted hover:text-ink [&::-webkit-details-marker]:hidden">
            <ArrowRightIcon size={16} className="shrink-0 transition-transform duration-150 ease-snap group-open:rotate-90 motion-reduce:transition-none" />
            And {n - 3} more
          </summary>
          <LessonLinks lessons={remaining.slice(3)} />
        </details>
      )}
      {first && (
        <Button href={first.href} variant="advance" size="lg" fullWidth className="mt-6 sm:w-auto">
          Continue: {first.title}
          <ArrowRightIcon size={20} />
        </Button>
      )}
    </Card>
  );
}

function LessonLinks({ lessons }: { lessons: FinalLesson[] }) {
  return (
    <ul className="m-0 mt-2 grid list-none gap-1 p-0">
      {lessons.map((l) => (
        <li key={l.id}>
          <Link
            href={l.href}
            className="group flex min-h-12 items-center gap-3 rounded-control px-2 text-lg font-bold text-ink no-underline transition-colors duration-150 hover:bg-raised"
          >
            <span className="flex-1">{l.title}</span>
            <ArrowRightIcon size={18} className="shrink-0 text-ink-muted group-hover:text-ink" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function NotReady({ track }: { track: FinalTrack }) {
  return (
    <Card padding="lg" elevation="lift" className="animate-rise">
      <div className="flex items-start gap-4 sm:gap-6">
        <Badge track={track} tone="locked" />
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight sm:text-4xl">{track.level} final quiz</h1>
          <div className="mt-2">
            <Kicker track={track} />
          </div>
          <p className="mt-3 max-w-prose text-lg">Every lesson is done. Its questions are still being written, so check back soon.</p>
          <Button href="/quizzes" variant="secondary" size="lg" fullWidth className="mt-6 sm:w-auto">
            Take a quiz meanwhile
          </Button>
        </div>
      </div>
    </Card>
  );
}

function Intro({
  track,
  lessonCount,
  last,
  best,
  onStart,
  failed,
}: {
  track: FinalTrack;
  lessonCount: number;
  last?: AttemptResult;
  best?: AttemptResult;
  onStart: () => void;
  failed: boolean;
}) {
  const count = FINAL_QUIZ.questions[track.id];
  const passed = best ? isPassed(best) : false;
  return (
    <Card padding="lg" elevation="lift" className="ruled animate-rise">
      <div className="flex items-start gap-4 sm:gap-6">
        <Badge track={track} tone={passed ? "passed" : "open"} />
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight sm:text-4xl">{track.level} final quiz</h1>
          <div className="mt-2">
            <Kicker track={track} />
          </div>
          <p className="mt-3 max-w-prose text-lg">
            All {lessonCount} {track.level} lessons in one go: every lesson comes up at least once, mixed with real game moments.
          </p>
        </div>
      </div>
      <dl className="m-0 mt-7 grid gap-3 sm:grid-cols-3">
        {[
          { label: "Questions", value: String(count) },
          { label: "Pass mark", value: passMarkLine(track.id) },
          { label: "After each answer", value: "See why" },
        ].map((f) => (
          <div key={f.label} className="rounded-control bg-sunken px-4 py-3">
            <dt className="text-sm font-bold text-ink-muted">{f.label}</dt>
            <dd className="m-0 mt-0.5 text-xl font-extrabold tabular">{f.value}</dd>
          </div>
        ))}
      </dl>
      {best && last && (
        <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-base">
          {passed ? (
            <span className="inline-flex items-center gap-1.5 font-bold text-correct">
              <CheckIcon size={16} /> Passed
            </span>
          ) : (
            <span className="font-bold text-ink">Not passed yet</span>
          )}
          <span className="text-ink-muted tabular">
            Last time {last.right} of {last.total} · best {best.right} of {best.total}
          </span>
        </p>
      )}
      <p className="mt-5 max-w-prose text-base text-ink-muted">
        Pick one answer for each question, then check it. Your score stays private and does not change your quiz gradebook.
      </p>
      <Button variant="advance" size="lg" fullWidth className="mt-6 sm:w-auto sm:min-w-64" onClick={onStart}>
        {last ? "Take it again" : "Start the final quiz"}
        <ArrowRightIcon size={20} />
      </Button>
      {failed && (
        <p role="alert" className="mt-3 text-base font-bold text-retry">
          Something went wrong on our side. Please try again in a minute.
        </p>
      )}
    </Card>
  );
}

function Run({
  track,
  attempt,
  question,
  onAnswer,
  onNext,
}: {
  track: FinalTrack;
  attempt: FinalAttempt;
  question: ShownQuestion;
  onAnswer: (picked: string) => void;
  onNext: () => void;
}) {
  const total = attempt.questions.length;
  const done = attempt.picks.length;
  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-3">
        <Kicker track={track} />
        <Link
          href={`/lessons/${track.id}`}
          className="inline-flex min-h-12 shrink-0 items-center rounded-control px-3 text-base font-bold whitespace-nowrap text-ink-muted no-underline hover:bg-surface hover:text-ink"
        >
          Leave for now
        </Link>
      </div>
      {/* The whole quiz as one bar: a segment per question, lit once answered. "Question 3 of 12" is read out by the question itself. */}
      <div aria-hidden="true" className="mb-6 flex items-center gap-3">
        <div className="flex flex-1 gap-1">
          {attempt.questions.map((q, i) => (
            <span
              key={q.id}
              className={`h-2 flex-1 rounded-full transition-colors duration-300 ${i < done ? lookOf(track.t).bg : i === attempt.index ? "bg-line-strong" : "bg-sunken"}`}
            />
          ))}
        </div>
        {/* The finish line: the final quiz's flag at the end of the bar. */}
        <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full text-on-accent ${lookOf(track.t).bg}`}>
          <LessonIcon name="flag" size={18} />
        </span>
      </div>
      <p className="mb-6 -mt-3 text-base text-ink-muted">
        Pick one answer, then check it. Each answer shows why.
      </p>
      <QuizQuestionView
        key={`${attempt.id}:${attempt.index}`}
        question={question}
        number={attempt.index + 1}
        total={total}
        answered={attempt.picks[attempt.index]}
        onAnswer={(_correct, picked) => onAnswer(picked)}
        onNext={onNext}
      />
    </div>
  );
}

function compareLine(now: AttemptResult, last: AttemptResult | undefined): string | null {
  if (!last) return null;
  const was = `Last time ${last.right} of ${last.total}, this time ${now.right} of ${now.total}.`;
  const how = compareResults(now, last);
  if (how === "better") return `${was} The review is paying off.`;
  if (how === "same") return `${was} Same score, on a new mix of questions.`;
  return `${was} A new mix of questions, so a dip is normal.`;
}

/**
 * A final quiz's results: the milestone version of the practice results, in
 * the same language but weightier. A lifted ruled sheet with the badge (the
 * green star pops in once passed), "Final quiz passed" or "Not passed yet"
 * with the level tag and "Final quiz" on a line under it, then three figures (correct of total,
 * the pass mark, Passed or Not yet with how many more were needed; never a
 * letter), a kind line, last time against this time and the best so far.
 * Then the lessons to go over again (main lessons of the misses first),
 * "Review answers" (../QuizReview, misses first), and the next step: the next
 * level or "Take it again", back to the level, and the report card on Profile.
 */
function Results({
  track,
  finished,
  byId,
  nextTrack,
  onAgain,
}: {
  track: FinalTrack;
  finished: Finished;
  byId: Map<string, FinalLesson>;
  nextTrack?: FinalTrack;
  onAgain: () => void;
}) {
  const { attempt, result } = finished;
  const passed = isPassed(result);
  const mark = passMark(result.total);
  const revisit = lessonsToRevisit(attempt).flatMap((id) => byId.get(id) ?? []);
  const line = compareLine(result, finished.earlier[0]);
  const best = [result, ...finished.earlier].reduce((b, r) => (r.right / r.total > b.right / b.total ? r : b));
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const short = Math.max(0, mark - result.right);
  const questions = attempt.questions.map((q) => ({ ...shown(q, byId), key: q.id }));

  return (
    <section aria-labelledby="final-score">
      <Sheet className="px-5 pt-6 pb-7 shadow-lift sm:px-8 sm:pt-8">
        <div className="flex items-start gap-4 sm:gap-6">
          <Badge track={track} tone={passed ? "passed" : "open"} />
          <div className="min-w-0">
            <h1 id="final-score" ref={headingRef} tabIndex={-1} className="text-3xl leading-tight outline-none sm:text-4xl">
              {passed ? "Final quiz passed" : "Not passed yet"}
            </h1>
            <Squiggle className={`mt-1 w-28 sm:w-36 ${passed ? "text-correct" : "text-marker"}`} />
            {/* Under the heading, not above it: which quiz this was. */}
            <div className="mt-2">
              <Kicker track={track} />
            </div>
          </div>
        </div>

        <dl className="m-0 mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-5 sm:grid-cols-3">
          <SheetFigure label="Correct" value={result.right} of={result.total} tone={passed ? "text-correct" : "text-accent"} />
          <SheetFigure label="Pass mark" value={mark} of={result.total} note={`${Math.round(FINAL_QUIZ.passShare * 100)}% right`} />
          <div className="col-span-2 min-w-0 sm:col-span-1">
            <dt className={SHEET_LABEL}>Result</dt>
            <dd className="m-0 mt-1.5">
              {passed ? (
                <span className="inline-flex items-center gap-2 text-2xl leading-none font-extrabold text-correct">
                  <StarIcon size={24} className="text-accent" />
                  Passed
                </span>
              ) : (
                <span className="text-2xl leading-none font-extrabold text-ink">Not yet</span>
              )}
              <span className="mt-1.5 block text-sm leading-snug text-ink-muted">
                {passed ? `All ${result.total} answered` : `${short} more correct to pass`}
              </span>
            </dd>
          </div>
        </dl>

        <p className="mt-5 max-w-prose text-lg leading-snug">
          {passed
            ? result.right === result.total
              ? "Every answer correct. You have this level down."
              : "You made the pass mark. The review below shows the ones that got away."
            : "Go over the lessons below, then take it again. Each try asks a new mix of questions."}
        </p>
        {line && (
          <p className="mt-4 max-w-prose border-t border-line pt-4 text-base font-bold">
            {line}
            {finished.earlier.length > 0 && (
              <span className="block font-normal text-ink-muted tabular">
                Best so far: {best.right} of {best.total}
              </span>
            )}
          </p>
        )}
      </Sheet>

      {revisit.length > 0 && (
        <section aria-labelledby="final-revisit" className="mt-8">
          <h2 id="final-revisit" className="text-xl sm:text-2xl">
            Lessons to go over again
          </h2>
          <p className="mt-1 max-w-prose text-base leading-snug text-ink-muted">The lessons behind the questions you missed, the main one first.</p>
          <LessonTiles lessons={revisit} />
        </section>
      )}

      <QuizReview className="mt-8" questions={questions} picks={attempt.picks} />

      <section aria-labelledby="final-next" className="mt-8">
        <h2 id="final-next" className="text-xl sm:text-2xl">
          What next
        </h2>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {passed ? (
            <>
              {nextTrack ? (
                <Button href={`/lessons/${nextTrack.id}`} variant="advance" size="lg" fullWidth className="sm:w-auto">
                  Next: {nextTrack.level} lessons
                  <ArrowRightIcon size={20} />
                </Button>
              ) : (
                <Button href="/quizzes" variant="advance" size="lg" fullWidth className="sm:w-auto">
                  Keep practicing with quizzes
                  <ArrowRightIcon size={20} />
                </Button>
              )}
              <Button size="lg" variant="secondary" fullWidth className="sm:w-auto" onClick={onAgain}>
                Take it again
              </Button>
            </>
          ) : (
            <Button size="lg" variant="advance" fullWidth className="sm:w-auto" onClick={onAgain}>
              Take it again
              <ArrowRightIcon size={20} />
            </Button>
          )}
        </div>
        <nav aria-label="After the final quiz" className="mt-3 flex flex-wrap gap-x-6">
          <Link href={`/lessons/${track.id}`} className={paperLinkClass(false)}>
            Back to {track.level}
          </Link>
          <Link href="/matches#learning-report" className={paperLinkClass(false)}>
            See your report card
          </Link>
        </nav>
      </section>
      <GuestPrompt text="Your final quiz results are saved in this browser only." className="mt-8 sm:justify-start" />
    </section>
  );
}


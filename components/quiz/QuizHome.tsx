"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GuestPrompt } from "@/components/account/GuestPrompt";
import { ArrowRightIcon, CheckIcon, RetryIcon } from "@/components/lesson/icons";
import { MarkerGrade } from "@/components/paper/MarkerGrade";
import { Button } from "@/components/ui/Button";
import { QUIZ, QUIZ_SELECTION } from "@/config/quiz";
import { LETTER_LABELS } from "@/content/grading";
import { timeAgo } from "@/lib/format";
import { seededRng } from "@/lib/game/sandbox";
import { advance, attemptScore, makeAttempt, withPick, type QuizAttempt } from "@/lib/quizzes/attempt";
import { choiceSection, offeredKinds, withPart, type RunChoice } from "@/lib/quizzes/bank";
import { gradebookChanges, practiseNext, type Gradebook } from "@/lib/quizzes/gradebook";
import { addResult, compareResults, markSeen, type AttemptResult } from "@/lib/quizzes/history";
import { seenWith } from "@/lib/quizzes/select";
import { KIND_SUBJECT, QUIZ_SECTIONS, QUIZ_SUBJECTS, type QuizKit, type QuizQuestion, type QuizSubject } from "@/lib/quizzes/types";
import { QuizFeedback } from "./QuizFeedback";
import { choiceName, LoadFailed, QuizHub, type HubLessons } from "./QuizHub";
import type { FinalTrackInfo } from "./final/FinalQuizzes";
import { QuizQuestionView } from "./QuizQuestionView";
import { currentAttempt, deviceHistory, saveAttempt, saveDeviceHistory, useDeviceHistory, useSavedAttempt } from "./useAttempt";
import { currentGradebook, recordQuizAnswer, useGradebook } from "./useGradebook";

/** A finished attempt on its results screen, with this quiz's earlier results (most recent first). */
type Finished = { attempt: QuizAttempt; result: AttemptResult; earlier: AttemptResult[] };

/**
 * The quizzes screen. Home: the quizzes hub (./QuizHub: the quiz to take
 * next, a meter, both sections as lanes of subjects that each start their
 * quiz in one tap, and the gradebook). An attempt: up to five questions one at a time, made once
 * when it starts (lib/quizzes/attempt.ts) from questions this device has not
 * seen lately, and saved here, so a refresh or a later visit carries on at
 * the same question; pausing puts "Carry on" in the hub's panel. Then the
 * results: the score against last time, each missed question with the right
 * answer and its lesson, "Try again" (new questions) and the next subject to
 * practise. Every answer counts toward its subject at once (stored on this
 * device), so leaving early keeps what was answered. Private: nothing is
 * compared with anyone.
 */
export function QuizHome({ kit, lessons = {}, finals = [] }: { kit: QuizKit; lessons?: HubLessons; finals?: FinalTrackInfo[] }) {
  const { book, ready } = useGradebook();
  const { attempt: saved } = useSavedAttempt();
  const history = useDeviceHistory();
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState<Finished | null>(null);
  /** The quiz whose questions are loading, and the one whose questions could not load. */
  const [busy, setBusy] = useState<RunChoice | null>(null);
  const [failed, setFailed] = useState<RunChoice | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);
  /** The kit with the advanced banks, once fetched (shared by every later advanced start). */
  const advancedRef = useRef<Promise<QuizKit | null> | null>(null);
  const subjects = useMemo(() => {
    const kinds = offeredKinds(kit);
    return QUIZ_SUBJECTS.filter((s) => kinds.some((k) => KIND_SUBJECT[k] === s.id)).map((s) => s.id);
  }, [kit]);

  /** The kit a choice needs: the page's own for fundamentals; for advanced, with the banks fetched once (null when that fails). */
  function kitFor(next: RunChoice): Promise<QuizKit | null> {
    if (choiceSection(next) === "fundamentals" || !kit.deferredKinds?.length) return Promise.resolve(kit);
    advancedRef.current ??= fetch("/api/quizzes/advanced")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((part) => withPart(kit, part))
      .catch(() => {
        advancedRef.current = null;
        return null;
      });
    return advancedRef.current;
  }

  /** Pointer over or focus on an advanced quiz: start fetching its banks, so the start is quick. */
  function prefetch(next: RunChoice) {
    if (choiceSection(next) === "advanced") void kitFor(next);
  }

  function scrollTop() {
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: "start" }));
  }

  /** Make a new attempt (replacing any unfinished one, whose questions then count as just seen). */
  async function start(next: RunChoice) {
    if (busy) return;
    setFailed(null);
    setBusy(next);
    const source = await kitFor(next);
    setBusy(null);
    if (!source) {
      setFailed(next);
      return;
    }
    const history = deviceHistory();
    const dropped = currentAttempt();
    const seen = dropped ? seenWith(history.seen, dropped.questions) : history.seen;
    const attempt = makeAttempt(source, next, { rng: seededRng(Math.floor(Math.random() * 2 ** 31)), seen, now: Date.now(), before: currentGradebook() });
    if (!attempt) return;
    saveAttempt(attempt);
    setFinished(null);
    setPaused(false);
    scrollTop();
  }

  /** One answer: saved into the attempt first, so a refresh can never count it twice, then to the gradebook and the recent keys. */
  function answer(id: string, index: number, question: QuizQuestion, correct: boolean, picked: string) {
    const current = currentAttempt();
    if (!current || current.id !== id) return;
    const next = withPick(current, index, picked);
    if (!next) return;
    saveAttempt(next);
    recordQuizAnswer(question.subject, correct);
    saveDeviceHistory(markSeen(deviceHistory(), question.subject, question.key));
  }

  function next() {
    const current = currentAttempt();
    if (!current) return;
    const moved = advance(current);
    if (moved === current) return;
    if (moved) saveAttempt(moved);
    else {
      // Finished: keep the score with this quiz's earlier ones, then clear the attempt.
      const { right, total } = attemptScore(current);
      const result = { right, total, at: Date.now() };
      const history = deviceHistory();
      saveDeviceHistory(addResult(history, current.choice, result));
      saveAttempt(null);
      setFinished({ attempt: current, result, earlier: history.results[current.choice] ?? [] });
    }
    scrollTop();
  }

  function home() {
    setFinished(null);
    setPaused(true);
    scrollTop();
  }

  if (finished) {
    const { attempt } = finished;
    const suggestion = practiseNext(book, { among: subjects, exclude: attempt.choice === "mixed" || attempt.choice === "mixed-advanced" ? undefined : attempt.choice });
    return (
      <div ref={topRef} className="scroll-mt-4">
        <RunResults finished={finished} after={book} next={suggestion} onAgain={() => start(attempt.choice)} onNext={() => start(suggestion)} onHome={home} />
        {failed && <LoadFailed className="mx-auto max-w-3xl" />}
      </div>
    );
  }

  if (saved && !paused) {
    const q = saved.questions[saved.index];
    return (
      <div ref={topRef} className="mx-auto max-w-3xl scroll-mt-4">
        <div className="mb-5 flex items-center justify-between gap-3">
          <p className="flex min-w-0 flex-col items-start gap-1 text-base font-bold text-ink-muted sm:flex-row sm:items-center sm:gap-2">
            <LevelTag choice={saved.choice} />
            <span>{choiceName(saved.choice)} quiz</span>
          </p>
          <button
            type="button"
            onClick={home}
            className="inline-flex min-h-12 shrink-0 cursor-pointer items-center rounded-control bg-transparent px-3 text-base font-bold whitespace-nowrap text-ink-muted hover:bg-surface hover:text-ink"
          >
            Pause the quiz
          </button>
        </div>
        <QuizQuestionView
          key={`${saved.id}:${saved.index}`}
          question={q}
          number={saved.index + 1}
          total={saved.questions.length}
          answered={saved.picks[saved.index]}
          onAnswer={(correct, picked) => answer(saved.id, saved.index, q, correct, picked)}
          onNext={next}
        />
      </div>
    );
  }

  return (
    <div ref={topRef} className="scroll-mt-4">
      <QuizHub
        subjects={subjects}
        book={book}
        history={history}
        saved={saved}
        ready={ready}
        lessons={lessons}
        busy={busy}
        failed={failed}
        onStart={start}
        onPrefetch={prefetch}
        onResume={() => setPaused(false)}
        finals={finals}
      />
    </div>
  );
}

/** The quiz's level as a small tag in the section's colour ("Fundamentals", "Advanced decisions"), on a run, its results and the resume card. */
function LevelTag({ choice }: { choice: RunChoice }) {
  const section = choiceSection(choice);
  const name = QUIZ_SECTIONS.find((s) => s.id === section)?.name ?? section;
  return (
    <span className={`mr-1 inline-block shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold ${section === "advanced" ? "bg-sky-tint text-sky" : "bg-accent-tint text-accent"}`}>
      {name}
      <span className="sr-only">:</span>
    </span>
  );
}

/** One line comparing this score with last time (runs can differ in length, so by share right). */
function progressLine(now: AttemptResult, last: AttemptResult | undefined): string | null {
  if (!last) return null;
  const was = `Last time ${last.right}/${last.total}, this time ${now.right}/${now.total}.`;
  const how = compareResults(now, last);
  if (how === "better") return `${was} That is the practice paying off.`;
  if (how === "same") return `${was} Same score, on new questions.`;
  return `${was} New questions this time, so a dip is normal.`;
}

/** The end of a run: the score against last time, how the gradebook moved, each missed question to review, then what next. */
function RunResults({
  finished,
  after,
  next,
  onAgain,
  onNext,
  onHome,
}: {
  finished: Finished;
  after: Gradebook;
  next: QuizSubject;
  onAgain: () => void;
  onNext: () => void;
  onHome: () => void;
}) {
  const run = finished.attempt;
  const total = run.questions.length;
  const missed = run.questions.flatMap((q, i) => (run.picks[i] !== undefined && run.picks[i] !== q.correctOptionId ? [{ q, picked: run.picks[i] }] : []));
  const right = run.picks.length - missed.length;
  const changes = gradebookChanges(run.before, after);
  const line =
    right === total
      ? "Every answer right. Lovely work."
      : right === 0
        ? "None right this time, and that is how learning starts. Each one below links to its lesson."
        : `${right} right. Have a look at the ${missed.length === 1 ? "one" : missed.length} below, then go again.`;
  const sameAsNext = run.choice === next;
  // "See your score" leaves the page, so focus moves to the results heading instead of falling to the page.
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section aria-labelledby="run-score" className="mx-auto max-w-3xl animate-rise">
      <div className="ruled rounded-card bg-surface p-6 shadow-lift sm:p-8">
        <p className="flex flex-col items-start gap-1 text-sm font-bold text-ink-muted sm:flex-row sm:items-center sm:gap-2">
          <LevelTag choice={run.choice} />
          <span>{choiceName(run.choice)} quiz</span>
        </p>
        <h2 id="run-score" ref={headingRef} tabIndex={-1} className="mt-1 text-2xl outline-none sm:text-3xl">
          Quiz finished
        </h2>
        <p className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <span className="font-display text-6xl text-accent tabular" aria-hidden="true">
            {right}/{total}
          </span>
          <span className="sr-only">
            {right} of {total} right.
          </span>
          <span className="max-w-prose text-lg">{line}</span>
        </p>
        <RecentTries now={finished.result} earlier={finished.earlier} />

        {changes.length > 0 && (
          <ul className="m-0 mt-6 flex list-none flex-wrap gap-3 p-0" aria-label="Your gradebook">
            {changes.map(({ before, after: now }, i) => {
              const name = choiceName(now.subject);
              return (
                <li key={now.subject} className="flex items-center gap-3 rounded-control bg-sunken py-2 pr-4 pl-2">
                  <MarkerGrade letter={now.letter} index={i} label={false} />
                  <span className="text-base">
                    <span className="block font-extrabold">{name}</span>
                    <span className="block text-ink-muted">
                      {now.letter ? (
                        <>
                          {before.letter && before.letter !== now.letter ? `${before.letter} to ` : ""}
                          {now.letter}, {LETTER_LABELS[now.letter]}
                          <span className="sr-only">, quiz grade</span>
                          {before.letter === null && (
                            <span className="ml-1 inline-flex items-center gap-1 font-bold text-correct">
                              <CheckIcon size={14} /> first grade
                            </span>
                          )}
                        </>
                      ) : (
                        `${QUIZ.minAnswers - now.answered} more for a grade`
                      )}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {missed.length > 0 && (
        <section aria-labelledby="run-review" className="mt-8">
          <h3 id="run-review" className="text-xl sm:text-2xl">
            To review
          </h3>
          <ol className="m-0 mt-4 grid list-none gap-4 p-0">
            {missed.map(({ q, picked }) => {
              const answer = q.options.find((o) => o.id === q.correctOptionId)!;
              const yours = q.options.find((o) => o.id === picked);
              return (
                <li key={q.key} className="rounded-card bg-surface p-5 shadow-card">
                  <p className="m-0 text-lg leading-snug font-bold">{q.prompt}</p>
                  <dl className="m-0 mt-3 grid gap-1.5 text-base">
                    {yours && (
                      <div className="flex items-start gap-2 text-ink-muted">
                        <RetryIcon size={16} className="mt-1 shrink-0 text-retry" />
                        <dt className="shrink-0">Your pick:</dt>
                        <dd className="m-0">{yours.text}</dd>
                      </div>
                    )}
                    <div className="flex items-start gap-2">
                      <CheckIcon size={16} className="mt-1 shrink-0 text-correct" />
                      <dt className="shrink-0 font-bold text-correct">Answer:</dt>
                      <dd className="m-0">
                        <span className="font-bold">{answer.text}</span>
                        {q.answerNote && <span className="text-ink-muted">: {q.answerNote}</span>}
                      </dd>
                    </div>
                  </dl>
                  <p className="m-0 mt-3 mb-3 max-w-prose leading-snug text-ink-muted">{q.explanation}</p>
                  <QuizFeedback question={q} picked={picked} />
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {sameAsNext ? (
          <Button size="lg" fullWidth className="sm:w-auto" onClick={onAgain}>
            Try again: {choiceName(run.choice)}
            <ArrowRightIcon />
          </Button>
        ) : (
          <>
            <Button size="lg" fullWidth className="sm:w-auto" onClick={onNext}>
              Next subject: {choiceName(next)}
              <ArrowRightIcon />
            </Button>
            <Button size="lg" variant="secondary" fullWidth className="sm:w-auto" onClick={onAgain}>
              Try again
            </Button>
          </>
        )}
        <Button size="lg" variant="ghost" fullWidth className="sm:w-auto" onClick={onHome}>
          All quizzes
        </Button>
      </div>
      <GuestPrompt text="Your quiz grades are saved in this browser only." className="mt-8 sm:justify-start" />
    </section>
  );
}

/** "Last time 3/5, this time 4/5" and this quiz's last few scores, newest first (kept on this device). */
function RecentTries({ now, earlier }: { now: AttemptResult; earlier: AttemptResult[] }) {
  const line = progressLine(now, earlier[0]);
  if (!line) return null;
  const tries = [now, ...earlier].slice(0, QUIZ_SELECTION.resultsKept);
  return (
    <div className="mt-5">
      <p className="m-0 max-w-prose text-base font-bold">{line}</p>
      <ol className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0" aria-label="Your recent tries, newest first">
        {tries.map((r, i) => (
          <li key={`${r.at}-${i}`} className={`rounded-control px-3 py-1.5 text-sm ${i === 0 ? "bg-accent-tint font-bold text-ink" : "bg-sunken text-ink-muted"}`}>
            <span className="tabular">
              {r.right}/{r.total}
            </span>{" "}
            · {i === 0 ? "now" : timeAgo(new Date(r.at), new Date(now.at))}
          </li>
        ))}
      </ol>
    </div>
  );
}

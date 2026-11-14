"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GuestPrompt } from "@/components/account/GuestPrompt";
import { ArrowRightIcon, CheckIcon, RetryIcon } from "@/components/lesson/icons";
import { LETTER_FILL, MarkerGrade } from "@/components/paper/MarkerGrade";
import { Button } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/PageHeader";
import { QUIZ, QUIZ_SELECTION } from "@/config/quiz";
import { LETTER_LABELS } from "@/content/grading";
import { timeAgo } from "@/lib/format";
import { seededRng } from "@/lib/game/sandbox";
import { advance, attemptScore, makeAttempt, withPick, type QuizAttempt } from "@/lib/quizzes/attempt";
import { choiceSection, offeredKinds, withPart, type RunChoice } from "@/lib/quizzes/bank";
import { allGrades, gradebookChanges, practiseNext, type Gradebook, type SubjectGrade } from "@/lib/quizzes/gradebook";
import { addResult, compareResults, markSeen, type AttemptResult } from "@/lib/quizzes/history";
import { seenWith } from "@/lib/quizzes/select";
import { KIND_SUBJECT, QUIZ_SECTIONS, QUIZ_SUBJECTS, sectionOf, type QuizKit, type QuizQuestion, type QuizSubject } from "@/lib/quizzes/types";
import { QuizFeedback } from "./QuizFeedback";
import { QuizQuestionView } from "./QuizQuestionView";
import { currentAttempt, deviceHistory, saveAttempt, saveDeviceHistory, useSavedAttempt } from "./useAttempt";
import { currentGradebook, recordQuizAnswer, useGradebook } from "./useGradebook";

/** A finished attempt on its results screen, with this quiz's earlier results (most recent first). */
type Finished = { attempt: QuizAttempt; result: AttemptResult; earlier: AttemptResult[] };

/**
 * The quizzes screen. Home: two sections, Fundamentals and Advanced
 * decisions, each a tile per subject (its grade letter and how far it has
 * got, the suggested subject marked) plus one to mix the section, and one
 * Start button. An attempt: up to five questions one at a time, made once
 * when it starts (lib/quizzes/attempt.ts) from questions this device has not
 * seen lately, and saved here, so a refresh or a later visit carries on at
 * the same question; pausing leaves a "carry on" card on the home. Then the
 * results: the score against last time, each missed question with the right
 * answer and its lesson, "Try again" (new questions) and the next subject to
 * practise. Every answer counts toward its subject at once (stored on this
 * device), so leaving early keeps what was answered. Private: nothing is
 * compared with anyone.
 */
export function QuizHome({ kit }: { kit: QuizKit }) {
  const { book } = useGradebook();
  const { attempt: saved } = useSavedAttempt();
  const [choice, setChoice] = useState<RunChoice>("mixed");
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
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

  /** Pick a tile; an advanced one starts fetching its banks, so Start is quick. */
  function pick(next: RunChoice) {
    setChoice(next);
    if (choiceSection(next) === "advanced") void kitFor(next);
  }

  function scrollTop() {
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: "start" }));
  }

  /** Make a new attempt (replacing any unfinished one, whose questions then count as just seen). */
  async function start(next: RunChoice) {
    if (loading) return;
    setLoadFailed(false);
    setLoading(true);
    const source = await kitFor(next);
    setLoading(false);
    if (!source) {
      setLoadFailed(true);
      return;
    }
    const history = deviceHistory();
    const dropped = currentAttempt();
    const seen = dropped ? seenWith(history.seen, dropped.questions) : history.seen;
    const attempt = makeAttempt(source, next, { rng: seededRng(Math.floor(Math.random() * 2 ** 31)), seen, now: Date.now(), before: currentGradebook() });
    if (!attempt) return;
    saveAttempt(attempt);
    setChoice(next);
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
        {loadFailed && <LoadFailed />}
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

  const suggestion = practiseNext(book, { among: subjects });
  const grades = new Map(allGrades(book).map((g) => [g.subject, g]));
  const total = subjects.reduce((sum, id) => sum + (grades.get(id)?.answered ?? 0), 0);

  return (
    <div ref={topRef} className="scroll-mt-4">
      <p className="max-w-prose text-lg">
        Up to {QUIZ.questionsPerRun} questions a run, picked from ones you have not seen lately. After each answer you see why the best one wins and what the others miss.
        {total > 0 && <span className="text-ink-muted"> {total} {total === 1 ? "answer" : "answers"} so far.</span>}
      </p>
      {saved && <ResumeCard attempt={saved} onResume={() => setPaused(false)} onRestart={() => start(saved.choice)} />}
      {QUIZ_SECTIONS.map((section) => {
        const ids = subjects.filter((id) => sectionOf(id) === section.id);
        if (ids.length === 0) return null;
        const mixed: RunChoice = section.id === "fundamentals" ? "mixed" : "mixed-advanced";
        const advanced = section.id === "advanced";
        return (
          <section key={section.id} aria-labelledby={`quiz-${section.id}`} className={advanced ? "mt-12" : "mt-8"}>
            <SectionHeading
              id={`quiz-${section.id}`}
              title={section.name}
              intro={section.blurb}
              aside={
                advanced ? <span className="font-bold text-sky">Best after a few games</span> : <span className="font-bold text-accent">Start here</span>
              }
            />
            <fieldset className="m-0 mt-5 grid min-w-0 gap-3 border-0 p-0 sm:grid-cols-2 lg:grid-cols-3">
              <legend className="sr-only">{section.name}: pick a quiz</legend>
              {ids.length > 1 && (
                <SubjectTile
                  id={mixed}
                  name={advanced ? "All advanced" : "Mixed"}
                  blurb={advanced ? "A bit of each, easiest first." : `A bit of all ${ids.length} subjects.`}
                  on={choice === mixed}
                  onPick={() => pick(mixed)}
                  index={0}
                  advanced={advanced}
                />
              )}
              {ids.map((id) => {
                const s = QUIZ_SUBJECTS.find((x) => x.id === id)!;
                return (
                  <SubjectTile
                    key={id}
                    id={id}
                    name={s.name}
                    blurb={s.blurb}
                    grade={grades.get(id)}
                    suggested={id === suggestion}
                    on={choice === id}
                    onPick={() => pick(id)}
                    index={Math.min(subjects.indexOf(id) + 1, 4)}
                    advanced={advanced}
                  />
                );
              })}
            </fieldset>
          </section>
        );
      })}
      <div className="sticky bottom-0 z-10 -mx-5 mt-8 border-t border-line bg-paper px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:flex sm:flex-wrap sm:items-center sm:gap-5 sm:border-0 sm:bg-transparent sm:p-0">
        <Button size="lg" fullWidth className="sm:w-auto sm:min-w-64" disabled={loading} onClick={() => start(choice)}>
          {loading ? "Loading the questions…" :`Start: ${choiceName(choice)}`}
          <ArrowRightIcon />
        </Button>
        {loadFailed && <LoadFailed />}
        <p className="mt-2 hidden max-w-prose text-base text-ink-muted sm:mt-0 sm:block">
          {choice === suggestion ? "Good pick: this is the subject to practice next." : `Not sure? ${choiceName(suggestion)} is the one to practice next.`}
        </p>
      </div>
      <p className="mt-8 max-w-prose text-base text-ink-muted">
        Your last {QUIZ.windowSize} answers in each subject count, and a letter shows after {QUIZ.minAnswers}. Quiz grades are private and
        separate from the coaching grade on your games.
      </p>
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

function choiceName(choice: RunChoice): string {
  if (choice === "mixed") return "Mixed";
  if (choice === "mixed-advanced") return "All advanced";
  return QUIZ_SUBJECTS.find((s) => s.id === choice)?.name ?? choice;
}

/** One subject (or Mixed) as a radio tile: grade letter, name, one line, and progress toward a letter. */
function SubjectTile({
  id,
  name,
  blurb,
  grade,
  suggested = false,
  on,
  onPick,
  index,
  advanced = false,
}: {
  id: RunChoice;
  name: string;
  blurb: string;
  grade?: SubjectGrade;
  suggested?: boolean;
  on: boolean;
  onPick: () => void;
  index: number;
  /** An advanced subject: the "Mix" badge takes the advanced section's sky. */
  advanced?: boolean;
}) {
  const needed = grade ? QUIZ.minAnswers - grade.answered : 0;
  const share = grade?.share ?? null;
  return (
    <label
      className={`relative flex min-h-18 cursor-pointer items-center gap-3 rounded-card border-2 px-4 py-3 sm:min-h-24 sm:py-4 text-left transition-[translate,background-color,border-color] duration-150 ease-snap has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus ${
        on ? "border-accent bg-raised shadow-lift" : "border-transparent bg-surface shadow-card hover:-translate-y-0.5 hover:bg-raised"
      } ${id === "mixed" || id === "mixed-advanced" ? "ruled" : ""}`}
    >
      <input type="radio" name="quiz-subject" value={id} checked={on} onChange={onPick} className="sr-only" />
      {grade ? (
        <MarkerGrade letter={grade.letter} index={index} label={false} />
      ) : (
        <span
          aria-hidden="true"
          className={`flex size-12 shrink-0 items-center justify-center rounded-full bg-sunken font-display text-lg ${advanced ? "text-sky" : "text-accent"}`}
        >
          Mix
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-lg leading-tight font-extrabold">{name}</span>
          {suggested && <span className="font-hand text-lg leading-tight text-marker">try this next!</span>}
        </span>
        <span className="mt-0.5 hidden text-base leading-snug text-ink-muted sm:block">{blurb}</span>
        {grade && grade.answered > 0 && (
          <span className="mt-1.5 block text-sm text-ink-muted">
            {grade.letter ? (
              <>
                <span className="font-bold text-ink">{LETTER_LABELS[grade.letter]}</span>
                <span className="sr-only"> (quiz grade {grade.letter})</span> · {grade.correct} of {grade.answered} right
              </>
            ) : (
              `${grade.correct} of ${grade.answered} right · ${needed} more for a grade`
            )}
            <span aria-hidden="true" className="mt-1.5 block h-1.5 w-full max-w-40 overflow-hidden rounded-full bg-sunken">
              <span
                className={`block h-full origin-left animate-fill rounded-full ${grade.letter ? LETTER_FILL[grade.letter] : "bg-accent"}`}
                style={{ width: `${Math.max((share ?? 0) * 100, 4)}%` }}
              />
            </span>
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={`flex size-6 shrink-0 items-center justify-center self-start rounded-full border-2 ${on ? "border-accent" : "border-line-strong bg-sunken"}`}
      >
        {on && <span className="size-3 rounded-full bg-accent" />}
      </span>
    </label>
  );
}

/** A paused, unfinished attempt on the home: carry on where it stopped, or start the same quiz over with new questions. */
function ResumeCard({ attempt, onResume, onRestart }: { attempt: QuizAttempt; onResume: () => void; onRestart: () => void }) {
  const { answered, total } = attemptScore(attempt);
  return (
    <section aria-labelledby="quiz-resume" className="ruled mt-6 max-w-3xl animate-rise rounded-card bg-surface p-5 shadow-card sm:p-6">
      <p className="text-sm font-bold text-ink-muted">
        <LevelTag choice={attempt.choice} />
      </p>
      <h2 id="quiz-resume" className="mt-1 text-xl">
        Your {choiceName(attempt.choice)} quiz is waiting
      </h2>
      <p className="mt-1 text-base text-ink-muted">
        {answered} of {total} answered. Starting another quiz drops the rest of this one; the answers you gave still count.
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Button size="lg" fullWidth className="sm:w-auto" onClick={onResume}>
          Carry on
          <ArrowRightIcon />
        </Button>
        <Button size="lg" variant="secondary" fullWidth className="sm:w-auto" onClick={onRestart}>
          Start over
        </Button>
      </div>
    </section>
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

/** Shown when the advanced questions could not be fetched. */
function LoadFailed() {
  return (
    <p role="alert" className="mx-auto mt-3 max-w-3xl text-base font-bold text-retry sm:mt-0">
      We couldn&apos;t load those questions. Check your connection and try again.
    </p>
  );
}

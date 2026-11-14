"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { GuestPrompt } from "@/components/account/GuestPrompt";
import { ArrowRightIcon, CheckIcon, RetryIcon } from "@/components/lesson/icons";
import { LETTER_FILL, MarkerGrade } from "@/components/paper/MarkerGrade";
import { Button } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/PageHeader";
import { QUIZ } from "@/config/quiz";
import { LETTER_LABELS } from "@/content/grading";
import { allGrades, gradebookChanges, practiseNext, type Gradebook, type SubjectGrade } from "@/lib/quizzes/gradebook";
import { availableKinds, makeRun, type RunChoice } from "@/lib/quizzes/makers";
import { KIND_SUBJECT, QUIZ_SECTIONS, QUIZ_SUBJECTS, sectionOf, type QuizKit, type QuizQuestion, type QuizSubject } from "@/lib/quizzes/types";
import { QuizQuestionView } from "./QuizQuestionView";
import { currentGradebook, recordQuizAnswer, useGradebook } from "./useGradebook";

type Run = {
  choice: RunChoice;
  questions: QuizQuestion[];
  index: number;
  /** The option picked for each question answered, in order. */
  picks: string[];
  before: Gradebook;
  done: boolean;
};

/**
 * The quizzes screen. Home: two sections, Fundamentals and Advanced
 * decisions, each a tile per subject (its grade letter and how far it has
 * got, the suggested subject marked) plus one to mix the section, and one
 * Start button. A run: up to five questions one at a time. Then the results: the score, each
 * missed question with the right answer and its lesson, "Try again" and the
 * next subject to practise. Questions are made in the browser from the set's
 * data with a fresh seed per run. Every answer counts toward its subject at
 * once (stored on this device), so leaving early keeps what was answered.
 * Private: nothing is compared with anyone.
 */
export function QuizHome({ kit }: { kit: QuizKit }) {
  const { book } = useGradebook();
  const [choice, setChoice] = useState<RunChoice>("mixed");
  const [run, setRun] = useState<Run | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);
  const subjects = useMemo(() => {
    const kinds = availableKinds(kit);
    return QUIZ_SUBJECTS.filter((s) => kinds.some((k) => KIND_SUBJECT[k] === s.id)).map((s) => s.id);
  }, [kit]);

  function scrollTop() {
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: "start" }));
  }

  function start(next: RunChoice) {
    const questions = makeRun(kit, next, Date.now() % 2147483647);
    if (questions.length === 0) return;
    setChoice(next);
    setRun({ choice: next, questions, index: 0, picks: [], before: currentGradebook(), done: false });
    scrollTop();
  }

  function answer(question: QuizQuestion, correct: boolean, picked: string) {
    recordQuizAnswer(question.subject, correct);
    setRun((r) => (r ? { ...r, picks: [...r.picks, picked] } : r));
  }

  function next() {
    setRun((r) => (r ? (r.index + 1 >= r.questions.length ? { ...r, done: true } : { ...r, index: r.index + 1 }) : r));
    scrollTop();
  }

  function home() {
    setRun(null);
    scrollTop();
  }

  if (run && !run.done) {
    const q = run.questions[run.index];
    return (
      <div ref={topRef} className="mx-auto max-w-3xl scroll-mt-4">
        <div className="mb-5 flex items-center justify-between gap-3">
          <p className="text-base font-bold text-ink-muted">{choiceName(run.choice)} quiz</p>
          <button
            type="button"
            onClick={home}
            className="inline-flex min-h-12 cursor-pointer items-center rounded-control bg-transparent px-3 text-base font-bold text-ink-muted hover:bg-surface hover:text-ink"
          >
            Stop the quiz
          </button>
        </div>
        <QuizQuestionView
          key={q.key}
          question={q}
          number={run.index + 1}
          total={run.questions.length}
          onAnswer={(correct, picked) => answer(q, correct, picked)}
          onNext={next}
        />
      </div>
    );
  }

  if (run?.done) {
    const suggestion = practiseNext(book, { among: subjects, exclude: run.choice === "mixed" || run.choice === "mixed-advanced" ? undefined : run.choice });
    return (
      <div ref={topRef} className="scroll-mt-4">
        <RunResults run={run} after={book} next={suggestion} onAgain={() => start(run.choice)} onNext={() => start(suggestion)} onHome={home} />
      </div>
    );
  }

  const suggestion = practiseNext(book, { among: subjects });
  const grades = new Map(allGrades(book).map((g) => [g.subject, g]));
  const total = subjects.reduce((sum, id) => sum + (grades.get(id)?.answered ?? 0), 0);

  return (
    <div ref={topRef} className="scroll-mt-4">
      <p className="max-w-prose text-lg">
        Up to {QUIZ.questionsPerRun} questions a run, with this set&apos;s units and items. Each answer says why the best one wins, what the others
        miss, and links to the lesson.
        {total > 0 && <span className="text-ink-muted"> {total} {total === 1 ? "answer" : "answers"} so far.</span>}
      </p>
      {QUIZ_SECTIONS.map((section) => {
        const ids = subjects.filter((id) => sectionOf(id) === section.id);
        if (ids.length === 0) return null;
        const mixed: RunChoice = section.id === "fundamentals" ? "mixed" : "mixed-advanced";
        const advanced = section.id === "advanced";
        return (
          <section key={section.id} aria-labelledby={`quiz-${section.id}`} className={advanced ? "mt-12" : "mt-8"}>
            {advanced && (
              <p className="mb-1 inline-flex items-center gap-2 text-sm font-bold tracking-wide text-sky uppercase">
                <span aria-hidden="true" className="h-0.5 w-6 rounded-full bg-sky" />
                After a few games
              </p>
            )}
            <SectionHeading id={`quiz-${section.id}`} title={section.name} intro={section.blurb} />
            <fieldset className="m-0 mt-5 grid min-w-0 gap-3 border-0 p-0 sm:grid-cols-2 lg:grid-cols-3">
              <legend className="sr-only">{section.name}: pick a quiz</legend>
              {ids.length > 1 && (
                <SubjectTile
                  id={mixed}
                  name={advanced ? "All advanced" : "Mixed"}
                  blurb={advanced ? "A bit of each, easiest first." : `A bit of all ${ids.length} subjects.`}
                  on={choice === mixed}
                  onPick={() => setChoice(mixed)}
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
                    onPick={() => setChoice(id)}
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
        <Button size="lg" fullWidth className="sm:w-auto sm:min-w-64" onClick={() => start(choice)}>
          Start: {choiceName(choice)}
          <ArrowRightIcon />
        </Button>
        <p className="mt-2 hidden max-w-prose text-base text-ink-muted sm:mt-0 sm:block">
          {choice === suggestion ? "Good pick: this is the subject to practise next." : `Not sure? ${choiceName(suggestion)} is the one to practise next.`}
        </p>
      </div>
      <p className="mt-8 max-w-prose text-base text-ink-muted">
        Your last {QUIZ.windowSize} answers in each subject count, and a letter shows after {QUIZ.minAnswers}. Quiz grades are private and
        separate from the coaching grade on your games.
      </p>
    </div>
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

/** The end of a run: the score, how the gradebook moved, each missed question to review, then what next. */
function RunResults({
  run,
  after,
  next,
  onAgain,
  onNext,
  onHome,
}: {
  run: Run;
  after: Gradebook;
  next: QuizSubject;
  onAgain: () => void;
  onNext: () => void;
  onHome: () => void;
}) {
  const total = run.questions.length;
  const missed = run.questions.flatMap((q, i) => (run.picks[i] !== undefined && run.picks[i] !== q.correctOptionId ? [{ q, picked: run.picks[i] }] : []));
  const right = run.picks.length - missed.length;
  const changes = gradebookChanges(run.before, after);
  const line =
    right === total
      ? "Every answer right. Lovely work."
      : right === 0
        ? "None this time, and that is how learning starts. Each one below links to its lesson."
        : `${right} right. Have a look at the ${missed.length === 1 ? "one" : missed.length} below, then go again.`;
  const sameAsNext = run.choice === next;

  return (
    <section aria-labelledby="run-score" className="mx-auto max-w-3xl animate-rise">
      <div className="ruled rounded-card bg-surface p-6 shadow-lift sm:p-8">
        <p className="text-sm font-bold tracking-wide text-ink-muted uppercase">{choiceName(run.choice)} quiz</p>
        <h2 id="run-score" className="mt-1 text-2xl sm:text-3xl">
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
                      <dd className="m-0 font-bold">{answer.text}</dd>
                    </div>
                  </dl>
                  <p className="m-0 mt-3 max-w-prose leading-snug text-ink-muted">{q.explanation}</p>
                  {q.lesson && (
                    <Link
                      href={q.lesson.href}
                      className="mt-1 inline-flex min-h-12 items-center font-bold text-ink underline decoration-primary decoration-2 underline-offset-4 hover:text-primary"
                    >
                      Review: {q.lesson.title}
                    </Link>
                  )}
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

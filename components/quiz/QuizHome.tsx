"use client";

import { useRef, useState } from "react";
import { ArrowRightIcon, CheckIcon } from "@/components/lesson/icons";
import { MarkerGrade } from "@/components/paper/MarkerGrade";
import { Button } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/PageHeader";
import { LETTER_LABELS } from "@/content/grading";
import { gradebookChanges, type Gradebook } from "@/lib/quizzes/gradebook";
import { availableKinds, makeRun, type RunChoice } from "@/lib/quizzes/makers";
import { KIND_SUBJECT, QUIZ_SUBJECTS, type QuizKit, type QuizQuestion, type QuizSubject } from "@/lib/quizzes/types";
import { GradebookSheet } from "./GradebookSheet";
import { QuizQuestionView } from "./QuizQuestionView";
import { currentGradebook, recordQuizAnswer, useGradebook } from "./useGradebook";

type Run = { choice: RunChoice; questions: QuizQuestion[]; index: number; right: number; before: Gradebook; done: boolean };

/**
 * The quizzes screen: pick a subject or "Mixed", answer five questions one at
 * a time, then see the run's score and how the gradebook moved. Questions are
 * made in the browser from the set's data with a fresh seed per run, so each
 * run differs. Every answer counts toward its subject at once (stored on this
 * device), so leaving early keeps what was answered.
 */
export function QuizHome({ kit }: { kit: QuizKit }) {
  const { book } = useGradebook();
  const [choice, setChoice] = useState<RunChoice>("mixed");
  const [run, setRun] = useState<Run | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);
  const kinds = availableKinds(kit);
  const subjects = QUIZ_SUBJECTS.filter((s) => kinds.some((k) => KIND_SUBJECT[k] === s.id));

  function scrollTop() {
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: "start" }));
  }

  function start(next: RunChoice) {
    const questions = makeRun(kit, next, Date.now() % 2147483647);
    if (questions.length === 0) return;
    setChoice(next);
    setRun({ choice: next, questions, index: 0, right: 0, before: currentGradebook(), done: false });
    scrollTop();
  }

  function answer(question: QuizQuestion, correct: boolean) {
    recordQuizAnswer(question.subject, correct);
    if (correct) setRun((r) => (r ? { ...r, right: r.right + 1 } : r));
  }

  function next() {
    setRun((r) => (r ? (r.index + 1 >= r.questions.length ? { ...r, done: true } : { ...r, index: r.index + 1 }) : r));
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
            onClick={() => setRun(null)}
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
          onAnswer={(correct) => answer(q, correct)}
          onNext={next}
        />
      </div>
    );
  }

  return (
    <div ref={topRef} className="scroll-mt-4">
      {run?.done && <RunSummary run={run} after={book} onAgain={() => start(run.choice)} onDone={() => setRun(null)} />}

      <div className={`grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12 ${run?.done ? "mt-12" : ""}`}>
        <section aria-labelledby="pick-quiz">
          <SectionHeading
            id="pick-quiz"
            title="Pick a quiz"
            intro={<>Five questions about moments from a real game, with this set&apos;s units and items.</>}
          />
          <fieldset className="m-0 mt-5 grid min-w-0 gap-3 border-0 p-0 sm:grid-cols-2">
            <legend className="sr-only">Quiz subject</legend>
            {[{ id: "mixed" as const, name: "Mixed", blurb: "A bit of everything." }, ...subjects].map((s) => {
              const on = choice === s.id;
              return (
                <label
                  key={s.id}
                  className={`flex min-h-20 cursor-pointer items-start gap-3 rounded-card border-2 p-4 text-left transition-[transform,background-color,border-color] duration-150 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus ${
                    on ? "border-accent bg-raised shadow-lift" : "border-transparent bg-surface shadow-card hover:-translate-y-0.5 hover:bg-raised"
                  }`}
                >
                  <input
                    type="radio"
                    name="quiz-subject"
                    value={s.id}
                    checked={on}
                    onChange={() => setChoice(s.id)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`mt-1 flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-accent" : "border-line-strong bg-sunken"}`}
                  >
                    {on && <span className="size-3 rounded-full bg-accent" />}
                  </span>
                  <span>
                    <span className="block text-lg font-extrabold">{s.name}</span>
                    <span className="block text-base leading-snug text-ink-muted">{s.blurb}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>
          <div className="mt-6">
            <Button size="lg" fullWidth className="sm:w-auto sm:min-w-56" onClick={() => start(choice)}>
              Start: {choiceName(choice)}
              <ArrowRightIcon />
            </Button>
          </div>
        </section>

        <GradebookSheet book={book} onStart={(subject) => start(subject)} />
      </div>
    </div>
  );
}

function choiceName(choice: RunChoice): string {
  return choice === "mixed" ? "Mixed" : (QUIZ_SUBJECTS.find((s) => s.id === choice)?.name ?? choice);
}

function subjectName(subject: QuizSubject): string {
  return QUIZ_SUBJECTS.find((s) => s.id === subject)?.name ?? subject;
}

/** The end of a run: the score, then each subject's grade before and after. */
function RunSummary({ run, after, onAgain, onDone }: { run: Run; after: Gradebook; onAgain: () => void; onDone: () => void }) {
  const changes = gradebookChanges(run.before, after);
  const total = run.questions.length;
  const line =
    run.right === total
      ? "Every answer right. Lovely work."
      : run.right === 0
        ? "None this time, and every explanation is a small lesson. Try another run."
        : `${run.right} right. The explanations cover the rest.`;
  return (
    <section aria-labelledby="run-score" className="mx-auto max-w-3xl animate-rise rounded-card bg-surface p-6 shadow-lift sm:p-8">
      <h2 id="run-score" className="text-2xl">
        Quiz finished
      </h2>
      <p className="mt-3 flex items-baseline gap-3">
        <span className="font-display text-6xl text-accent tabular">
          {run.right}/{total}
        </span>
        <span className="sr-only">
          {run.right} of {total} right.
        </span>
        <span className="text-lg">{line}</span>
      </p>

      {changes.length > 0 && (
        <>
          <h3 className="mt-6 text-lg">Your gradebook</h3>
          <ul className="mt-3 grid list-none gap-3 p-0 sm:grid-cols-2">
            {changes.map(({ before, after: now }, i) => (
              <li key={now.subject} className="flex items-center gap-4 rounded-control bg-sunken p-4">
                <MarkerGrade letter={now.letter} index={i} label={false} />
                <div>
                  <p className="text-lg font-extrabold">{subjectName(now.subject)}</p>
                  <p className="text-base text-ink-muted">
                    {now.letter ? (
                      <>
                        {before.letter && before.letter !== now.letter ? `${before.letter} to ` : ""}
                        {now.letter}, {LETTER_LABELS[now.letter]}
                        <span className="sr-only">, quiz grade</span>
                      </>
                    ) : (
                      "Not graded yet"
                    )}
                    {" · "}
                    {now.answered} {now.answered === 1 ? "answer" : "answers"} counted
                  </p>
                  {before.letter === null && now.letter !== null && (
                    <p className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-correct">
                      <CheckIcon size={14} />
                      First grade earned
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button size="lg" fullWidth className="sm:w-auto" onClick={onAgain}>
          Another {choiceName(run.choice)} quiz
          <ArrowRightIcon />
        </Button>
        <Button size="lg" variant="secondary" fullWidth className="sm:w-auto" onClick={onDone}>
          Pick a different quiz
        </Button>
      </div>
    </section>
  );
}

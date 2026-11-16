"use client";

import { useId, useState } from "react";
import { ChevronDownIcon, CheckIcon, RetryIcon } from "@/components/lesson/icons";
import { SHEET_LABEL } from "@/components/paper/links";
import { Sheet } from "@/components/paper/Sheet";
import { Collapse } from "@/components/ui/Collapse";
import { explanationAfterAnswer, reviewItems, type ReviewItem } from "@/lib/quizzes/review";
import type { ShownQuestion } from "@/lib/quizzes/types";
import { QuizFeedback } from "./QuizFeedback";

/** A question as the review reads it: what the question screen shows, plus a stable key and the scenario's one-line why (authored scenarios). */
export type ReviewQuestion = ShownQuestion & { key: string; answerNote?: string };

/** The two-way filter's buttons: 44px, the pressed one lit. */
const FILTER =
  "inline-flex min-h-11 cursor-pointer items-center rounded-control px-3.5 text-base font-bold transition-colors aria-pressed:bg-raised aria-pressed:text-ink text-ink-muted hover:text-ink";

/**
 * "Review answers" after a practice quiz or a final quiz: every question of
 * the attempt on one ruled sheet, misses first (lib/quizzes/review.ts), each
 * marked "Correct" or "Not quite" in words and an icon (never colour alone),
 * with "Question 3" kept from the order asked. A miss shows the pick, the
 * answer, the why and QuizFeedback (why not the pick, the others, the
 * takeaway, the lesson); a right answer only the answer and the why. The
 * whole review folds (ui/Collapse) under its header, open while there is
 * something to learn from; with misses and right answers both, a two-way
 * filter shows only the misses (the default) or all of them.
 */
export function QuizReview({ questions, picks, className = "" }: { questions: ReviewQuestion[]; picks: string[]; className?: string }) {
  const items = reviewItems(questions, picks);
  const missed = items.filter((i) => !i.correct).length;
  const [open, setOpen] = useState(missed > 0);
  const [onlyMisses, setOnlyMisses] = useState(missed > 0);
  const id = useId();
  const both = missed > 0 && missed < items.length;
  // Misses come first, so the filter folds the right answers away under them (ui/Collapse) instead of cutting the list at once.
  const misses = items.filter((i) => !i.correct);
  const rights = items.filter((i) => i.correct);
  const summary =
    missed === 0
      ? `All ${items.length} correct`
      : `${missed} not quite, ${items.length - missed} correct`;

  return (
    <Sheet aria-labelledby={`${id}-title`} className={`px-5 sm:px-7 ${className}`}>
      <header className="relative flex items-center gap-4 py-4">
        <h2 id={`${id}-title`} className="min-w-0 flex-1 text-xl leading-tight sm:text-2xl">
          Review answers
          <span className="mt-1 block font-sans text-base leading-snug font-bold text-ink-muted tabular">{summary}</span>
        </h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          aria-labelledby={`${id}-title`}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-ink-muted transition-colors after:absolute after:inset-0 after:rounded-card after:content-[''] hover:text-ink focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-focus focus-visible:after:outline-solid"
        >
          <ChevronDownIcon size={22} className={`transition-transform duration-base ease-snap ${open ? "rotate-180" : ""}`} />
        </button>
      </header>
      <Collapse open={open} id={`${id}-body`} className="pb-5 sm:pb-6">
        {both && (
          <div role="group" aria-label="Which answers to show" className="-mt-1 mb-3 inline-flex gap-1 rounded-control bg-sunken p-1">
            <button type="button" aria-pressed={onlyMisses} onClick={() => setOnlyMisses(true)} className={FILTER}>
              Only not quite ({missed})
            </button>
            <button type="button" aria-pressed={!onlyMisses} onClick={() => setOnlyMisses(false)} className={FILTER}>
              All {items.length}
            </button>
          </div>
        )}
        {misses.length > 0 && (
          <ol className="m-0 list-none divide-y divide-line border-t border-line p-0">
            {misses.map((item) => (
              <ReviewRow key={item.question.key} item={item} />
            ))}
          </ol>
        )}
        {rights.length > 0 && (
          <Collapse open={!(both && onlyMisses)}>
            <ol className="m-0 list-none divide-y divide-line border-t border-line p-0">
              {rights.map((item) => (
                <ReviewRow key={item.question.key} item={item} />
              ))}
            </ol>
          </Collapse>
        )}
      </Collapse>
    </Sheet>
  );
}

/** One question of the review: its verdict, the question, the pick and the answer, the why, and for a miss what it teaches. */
function ReviewRow({ item: { question: q, index, picked, correct } }: { item: ReviewItem<ReviewQuestion> }) {
  const answer = q.options.find((o) => o.id === q.correctOptionId);
  const yours = picked ? q.options.find((o) => o.id === picked) : undefined;
  // A moment told in tiles (spend-or-save, advanced scenarios) keeps its facts in the review as one line.
  const tiles = q.picture?.type === "facts" || q.picture?.type === "scenario" ? q.picture.facts : null;
  const facts = tiles ? tiles.map((f) => `${f.label}: ${f.value}`).join(" · ") : null;
  return (
    <li className="py-5">
      <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-1.5 text-sm font-bold ${
            correct ? "bg-correct-tint text-correct" : "bg-retry-tint text-retry"
          }`}
        >
          {correct ? <CheckIcon size={15} /> : <RetryIcon size={15} />}
          {correct ? "Correct" : "Not quite"}
        </span>
        <span className={SHEET_LABEL}>Question {index + 1}</span>
      </p>
      {facts && <p className="m-0 mt-3 max-w-prose text-base leading-snug text-ink-muted">{facts}</p>}
      {q.context && <p className={`m-0 max-w-prose text-base leading-snug text-ink-muted ${facts ? "mt-1" : "mt-3"}`}>{q.context}</p>}
      <p className={`m-0 max-w-prose text-lg leading-snug font-bold ${q.context || facts ? "mt-1" : "mt-3"}`}>{q.prompt}</p>
      <dl className="m-0 mt-3 grid gap-1.5 text-base">
        {!correct && (
          <div className="flex items-start gap-2 text-ink-muted">
            <RetryIcon size={16} className="mt-1 shrink-0 text-retry" />
            <dt className="shrink-0">Your pick:</dt>
            <dd className="m-0">{yours ? yours.text : "No answer"}</dd>
          </div>
        )}
        {answer && (
          <div className="flex items-start gap-2">
            <CheckIcon size={16} className="mt-1 shrink-0 text-correct" />
            <dt className="shrink-0 font-bold text-correct">{correct ? "Your answer:" : "Answer:"}</dt>
            <dd className="m-0">
              <span className="font-bold">{answer.text}</span>
              {q.answerNote && <span className="text-ink-muted">: {q.answerNote}</span>}
            </dd>
          </div>
        )}
      </dl>
      <p className="m-0 mt-3 max-w-prose leading-snug text-ink-muted">{answer ? explanationAfterAnswer(q.explanation, answer.text) : q.explanation}</p>
      {!correct && (
        <div className="mt-3">
          <QuizFeedback question={q} picked={picked} />
        </div>
      )}
    </li>
  );
}

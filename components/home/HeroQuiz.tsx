"use client";

import Link from "next/link";
import { useState } from "react";
import { ItemIcon } from "@/components/game/ItemIcon";
import { CheckIcon, PlusIcon, QuestionIcon, RetryIcon } from "@/components/lesson/icons";
import type { HeroQuestion } from "@/lib/landing";
import { QUIZ_SUBJECTS } from "@/lib/quizzes/types";

/**
 * The hero's preview: one real question from the Items quiz to try on the
 * spot. Pick an answer and the card says whether it was right ("Correct" or
 * "Not quite", always with an icon), why the best answer wins and, for a
 * miss, what the picked item is made from: the same feedback the quizzes
 * give. "Try again" puts it back. Nothing is saved; the gradebook counts
 * answers on the quizzes page only.
 */
export function HeroQuiz({ question }: { question: HeroQuestion }) {
  const [picked, setPicked] = useState<string | null>(null);
  const subject = QUIZ_SUBJECTS.find((s) => s.id === question.subject)?.name ?? "Items";
  const right = picked === question.correctOptionId;
  const note = picked && !right ? question.optionNotes?.[picked] : undefined;
  const [a, b] = question.parts;

  return (
    <section aria-labelledby="hero-quiz-title" className="rounded-card bg-surface p-5 text-left shadow-lift sm:p-6">
      <p className="m-0 text-sm font-bold text-ink-muted">
        Try a question <span aria-hidden="true">·</span> {subject} quiz
      </p>
      <div aria-hidden="true" className="mt-4 flex items-center gap-3">
        <ItemIcon item={a} size={52} />
        <PlusIcon size={18} className="text-ink-muted" />
        <ItemIcon item={b} size={52} />
        <span className="font-display text-2xl leading-none text-accent">=</span>
        <span className="grid size-[52px] place-items-center rounded-control border-2 border-dashed border-line-strong text-ink-muted">
          <QuestionIcon size={24} />
        </span>
      </div>
      <h2 id="hero-quiz-title" className="mt-4 text-xl leading-snug font-extrabold sm:text-2xl">
        {question.prompt}
      </h2>
      <p className="m-0 mt-1.5 text-base text-ink-muted">No experience needed: two components combine into one full item. Take a guess.</p>
      <ul className="m-0 mt-4 grid list-none grid-cols-2 gap-2 p-0">
        {question.options.map((o) => {
          const best = o.id === question.correctOptionId;
          const chosen = o.id === picked;
          const state = !picked ? "idle" : best ? "best" : chosen ? "missed" : "other";
          return (
            <li key={o.id} className="flex min-w-0">
              <button
                type="button"
                disabled={picked !== null}
                aria-pressed={chosen}
                onClick={() => setPicked(o.id)}
                className={`flex min-h-14 w-full min-w-0 items-center gap-2.5 rounded-control px-3 py-2 text-left text-base leading-tight font-bold transition-[background-color,color,translate,box-shadow] duration-fast ease-snap ${
                  state === "idle"
                    ? "cursor-pointer bg-raised/70 text-ink hover:-translate-y-0.5 hover:bg-raised hover:shadow-lift active:translate-y-0"
                    : state === "best"
                      ? "bg-correct-tint text-ink ring-2 ring-correct"
                      : state === "missed"
                        ? "bg-retry-tint text-ink ring-2 ring-retry"
                        : "bg-raised/40 text-ink-muted"
                }`}
              >
                {o.item && <ItemIcon item={o.item} size={32} className="shrink-0" />}
                <span className="min-w-0 flex-1">{o.text}</span>
                {/* The mark's slot is always there, so the label never rewraps when the answer opens. */}
                {state === "best" ? (
                  <CheckIcon size={18} className="shrink-0 text-correct" />
                ) : state === "missed" ? (
                  <RetryIcon size={18} className="shrink-0 text-retry" />
                ) : (
                  <span aria-hidden="true" className="size-[18px] shrink-0" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <div aria-live="polite">
        {picked && (
          <div className="mt-4 animate-rise border-t border-line pt-4">
            <p className={`m-0 inline-flex items-center gap-1.5 text-base font-bold ${right ? "text-correct" : "text-retry"}`}>
              {right ? <CheckIcon size={18} /> : <RetryIcon size={18} />}
              {right ? "Correct" : "Not quite"}
            </p>
            <p className="m-0 mt-1.5 text-base">{question.explanation}</p>
            {note && <p className="m-0 mt-1.5 text-base text-ink-muted">{note}</p>}
            <p className="m-0 mt-3 flex flex-wrap items-center gap-x-5">
              <button
                type="button"
                onClick={() => setPicked(null)}
                className="inline-flex min-h-12 cursor-pointer items-center text-base font-bold text-ink-muted underline underline-offset-4 hover:text-ink"
              >
                Try again
              </button>
              <Link href="/quizzes" className="inline-flex min-h-12 items-center text-base font-bold text-primary underline underline-offset-4 hover:text-ink">
                More quizzes
              </Link>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

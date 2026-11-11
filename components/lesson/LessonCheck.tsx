"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import type { CheckOption } from "@/lib/lessons/types";
import { ArrowRightIcon, CheckIcon, QuestionIcon, RetryIcon } from "./icons";
import { completeLesson } from "./useProgress";

export type LessonCheckProps = {
  lessonId: string;
  question: string;
  options: CheckOption[];
  correctOptionId: string;
  explanation: string;
  nextHref: string;
  /** "Next lesson", or "Finish" on the last lesson. */
  nextLabel: string;
};

type Feedback = "none" | "retry" | "correct";

/**
 * The check question: pick an option, press Check, see kind feedback.
 * A "not quite" pick is marked as tried and the player picks again; the
 * answer is only shown once they find it.
 */
export function LessonCheck({
  lessonId,
  question,
  options,
  correctOptionId,
  explanation,
  nextHref,
  nextLabel,
}: LessonCheckProps) {
  const router = useRouter();
  const baseId = useId();
  const [selected, setSelected] = useState<string | null>(null);
  const [tried, setTried] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<Feedback>("none");
  const [announcement, setAnnouncement] = useState("");
  const optionRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const solved = feedback === "correct";

  useEffect(() => {
    router.prefetch(nextHref);
  }, [router, nextHref]);

  function handleCheck() {
    if (solved) {
      router.push(nextHref);
      return;
    }
    if (!selected) return;

    if (selected === correctOptionId) {
      setFeedback("correct");
      setAnnouncement(`Correct. ${explanation}`);
      completeLesson(lessonId, tried.length === 0);
      // Focus stays on the main button, which now reads "Next lesson".
      return;
    }

    const pickedText = options.find((o) => o.id === selected)?.text ?? "";
    const nextTried = [...tried, selected];
    setTried(nextTried);
    setSelected(null);
    setFeedback("retry");
    setAnnouncement(
      `Not quite. "${pickedText}" is marked as tried. Pick another answer, then press Check again.`,
    );
    // The Check button is disabled again, so move focus back into the options.
    const firstOpen = options.find((o) => !nextTried.includes(o.id));
    if (firstOpen) optionRefs.current[firstOpen.id]?.focus();
  }

  return (
    <section aria-labelledby={`${baseId}-question`} className="mt-10 sm:mt-12">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend id={`${baseId}-question`} className="mb-5 p-0">
          <span className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-control bg-accent text-on-accent"
            >
              <QuestionIcon size={24} />
            </span>
            <span className="block text-2xl leading-tight font-extrabold sm:text-[1.75rem]">
              <span className="sr-only">Quick check: </span>
              {question}
            </span>
          </span>
        </legend>

        <div className="perspective-stage grid gap-3">
          {options.map((option) => {
            const isTried = tried.includes(option.id);
            const isAnswer = solved && option.id === correctOptionId;
            const isPicked = !solved && selected === option.id;
            const locked = solved || isTried;

            let look = "border-transparent bg-surface shadow-card hover:-translate-y-0.5 hover:bg-raised";
            if (isPicked) look = "border-accent bg-raised shadow-lift";
            if (isTried) look = "border-transparent bg-retry-tint";
            if (isAnswer) look = "animate-flip-in border-correct bg-correct-tint";
            if (solved && !isAnswer && !isTried) look = "border-transparent bg-surface opacity-50";

            return (
              <label
                key={option.id}
                className={`flex min-h-16 items-center gap-4 rounded-card border-2 px-4 py-3 text-lg leading-snug font-bold transition-[transform,background-color,border-color] duration-150 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus ${look} ${locked ? "cursor-default" : "cursor-pointer"}`}
              >
                <input
                  ref={(el) => {
                    optionRefs.current[option.id] = el;
                  }}
                  type="radio"
                  name={`${baseId}-option`}
                  value={option.id}
                  checked={isPicked || isAnswer}
                  disabled={locked}
                  onChange={() => {
                    setSelected(option.id);
                  }}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${
                    isAnswer
                      ? "border-correct bg-correct text-correct-tint"
                      : isTried
                        ? "border-retry text-retry"
                        : isPicked
                          ? "border-accent"
                          : "border-line-strong bg-sunken"
                  }`}
                >
                  {isAnswer && <CheckIcon size={16} />}
                  {isTried && <RetryIcon size={14} />}
                  {isPicked && <span className="size-3 rounded-full bg-accent" />}
                </span>
                <span className="flex-1">{option.text}</span>
                {isTried && (
                  <span className="shrink-0 rounded-full bg-paper px-2.5 py-0.5 text-sm font-bold text-retry">
                    Tried
                  </span>
                )}
                {isAnswer && (
                  <span className="shrink-0 rounded-full bg-paper px-2.5 py-0.5 text-sm font-bold text-correct">
                    Answer
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Screen readers hear the result here; the panel below is the visual version. */}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {feedback === "retry" && (
        <div
          key={tried.length}
          className="mt-5 flex animate-rise items-start gap-3 rounded-control bg-retry-tint px-4 py-4 text-ink sm:px-5"
        >
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-paper text-retry">
            <RetryIcon size={20} />
          </span>
          <p className="leading-snug">
            <strong className="block text-lg text-retry">Not quite</strong>
            That one is marked as tried. Have another look and pick a different answer.
          </p>
        </div>
      )}

      {solved && (
        <div className="mt-5 flex animate-rise items-start gap-3 rounded-control bg-correct-tint px-4 py-4 text-ink sm:px-5">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-correct text-correct-tint">
            <CheckIcon size={20} />
          </span>
          <p className="leading-snug">
            <strong className="block text-lg text-correct">Correct</strong>
            {explanation}
          </p>
        </div>
      )}

      <div className="sticky bottom-0 z-10 -mx-5 mt-6 border-t border-line bg-paper px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:mt-8 sm:border-0 sm:bg-transparent sm:p-0">
        <Button
          size="lg"
          fullWidth
          disabled={!solved && !selected}
          onClick={handleCheck}
          className="sm:w-auto sm:min-w-56"
        >
          {solved ? (
            <>
              {nextLabel}
              <ArrowRightIcon />
            </>
          ) : (
            "Check"
          )}
        </Button>
      </div>
    </section>
  );
}

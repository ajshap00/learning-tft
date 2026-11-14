"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { play } from "@/components/game/motion";
import { Button } from "@/components/ui/Button";
import { orderedOptions } from "@/lib/lessons/option-order";
import type { LessonCheck as LessonCheckData } from "@/lib/lessons/types";
import { CHOICE_BASE, CHOICE_LOOK, ChoiceMark, ChoiceTag, playChoice, type ChoiceState } from "./choice";
import { ArrowRightIcon, CheckIcon, QuestionIcon, RetryIcon } from "./icons";
import { finishStoredReplay } from "./replayStorage";
import { completeLesson } from "./useProgress";

export type LessonCheckProps = {
  lessonId: string;
  /** The lesson's questions, asked one at a time. */
  checks: LessonCheckData[];
  nextHref: string;
  /** "Next lesson", or "Finish" on the last lesson. */
  nextLabel: string;
  /** Set when these are a replay's questions: the last right answer counts the replay as practice, not the lesson as done. */
  replayId?: string;
  /** "What you learned" (LessonRecap), shown once the last question is answered, above the way on. */
  recap?: ReactNode;
};

type Feedback = "none" | "retry" | "correct";

/**
 * The quick check: one question at a time ("Question 1 of 3"). Pick an
 * option, press Check, see kind feedback. A "not quite" pick is marked as
 * tried and the player picks again; the answer is only shown once they find
 * it. After the last question the lesson is marked done (first try counts
 * only when every question was right the first time).
 */
export function LessonCheck({ lessonId, checks, nextHref, nextLabel, replayId, recap }: LessonCheckProps) {
  const router = useRouter();
  const baseId = useId();
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [tried, setTried] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<Feedback>("none");
  const [announcement, setAnnouncement] = useState("");
  const [allFirstTry, setAllFirstTry] = useState(true);
  const optionRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const tileRefs = useRef<Record<string, HTMLLabelElement | null>>({});
  const actionRef = useRef<HTMLDivElement | null>(null);
  const questionRef = useRef<HTMLSpanElement | null>(null);

  const check = checks[index];
  const { question, correctOptionId, explanation } = check;
  // Shown in a fixed shuffled order (seeded from the question), so the answer is not always on top.
  const options = orderedOptions(check);
  const total = checks.length;
  const isLast = index === total - 1;
  const solved = feedback === "correct";

  // A right answer turns Check into the way on: the button settles in from a touch smaller (none under reduced motion).
  useEffect(() => {
    if (solved) play(actionRef.current, [{ transform: "scale(0.94)", opacity: 0.6 }, { transform: "none", opacity: 1 }], { speed: "base", id: "check-next" });
  }, [solved]);

  useEffect(() => {
    router.prefetch(nextHref);
  }, [router, nextHref]);

  function handleCheck() {
    if (solved) {
      if (isLast) {
        router.push(nextHref);
        return;
      }
      setIndex(index + 1);
      setSelected(null);
      setTried([]);
      setFeedback("none");
      setAnnouncement(`Question ${index + 2} of ${total}.`);
      requestAnimationFrame(() => questionRef.current?.focus());
      return;
    }
    if (!selected) return;

    if (selected === correctOptionId) {
      playChoice(tileRefs.current[selected], "right");
      setFeedback("correct");
      setAnnouncement(`Correct. ${explanation}`);
      if (isLast && replayId) finishStoredReplay(lessonId, replayId);
      else if (isLast) completeLesson(lessonId, allFirstTry && tried.length === 0);
      // Focus stays on the main button, which now reads "Next question" or "Next lesson".
      return;
    }

    playChoice(tileRefs.current[selected], "wrong");
    const pickedText = options.find((o) => o.id === selected)?.text ?? "";
    const nextTried = [...tried, selected];
    setTried(nextTried);
    setAllFirstTry(false);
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
    <section aria-labelledby={`${baseId}-question`}>
      {total > 1 && (
        <div className="mb-4 flex items-center gap-3">
          <p className="text-base font-bold text-sky">
            Question {index + 1} of {total}
          </p>
          <span aria-hidden="true" className="flex gap-1.5">
            {checks.map((_, i) => (
              <span
                key={i}
                className={`h-2 w-8 rounded-full ${i < index || (i === index && solved) ? "bg-correct" : i === index ? "bg-sky" : "bg-sunken"}`}
              />
            ))}
          </span>
        </div>
      )}
      <fieldset key={`question-${index}`} className="m-0 min-w-0 border-0 p-0">
        <legend id={`${baseId}-question`} className="mb-5 p-0">
          <span className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-control bg-accent text-on-accent"
            >
              <QuestionIcon size={24} />
            </span>
            <span
              ref={questionRef}
              tabIndex={-1}
              className="block text-2xl leading-tight font-extrabold outline-none sm:text-3xl"
            >
              <span className="sr-only">
                Quick check{total > 1 ? `, question ${index + 1} of ${total}` : ""}:{" "}
              </span>
              {question}
            </span>
          </span>
        </legend>

        <div className="grid gap-3">
          {options.map((option) => {
            const isTried = tried.includes(option.id);
            const isAnswer = solved && option.id === correctOptionId;
            const isPicked = !solved && selected === option.id;
            const locked = solved || isTried;

            let state: ChoiceState = "idle";
            if (isPicked) state = "picked";
            if (isTried) state = "wrong";
            if (isAnswer) state = "right";
            if (solved && !isAnswer && !isTried) state = "muted";

            return (
              <label
                key={option.id}
                ref={(el) => {
                  tileRefs.current[option.id] = el;
                }}
                className={`${CHOICE_BASE} min-h-16 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus ${CHOICE_LOOK[state]}`}
              >
                <input
                  ref={(el) => {
                    optionRefs.current[option.id] = el;
                  }}
                  type="radio"
                  name={`${baseId}-option-${index}`}
                  value={option.id}
                  checked={isPicked || isAnswer}
                  disabled={locked}
                  onChange={() => {
                    setSelected(option.id);
                  }}
                  className="sr-only"
                />
                <ChoiceMark state={state} />
                <span className="flex-1">{option.text}</span>
                {isTried && <ChoiceTag tone="retry">Tried</ChoiceTag>}
                {isAnswer && <ChoiceTag tone="correct">Answer</ChoiceTag>}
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
          key={`retry-${tried.length}`}
          className="mt-5 flex animate-rise items-start gap-3 rounded-control bg-retry-tint px-4 py-4 text-ink sm:px-5"
        >
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-paper text-retry">
            <RetryIcon size={20} />
          </span>
          <p className="leading-snug">
            <strong className="block text-lg text-retry">Not quite</strong>
            That one is marked as tried. Have another look and pick a different answer.
            <span className="hidden lg:inline"> The cards beside the question can help.</span>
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
            {isLast && (
              <strong className="mt-2 block text-ink">
                {replayId ? "Replay done: it counts as practice." : "Lesson done."} Press the button below to keep going.
              </strong>
            )}
          </p>
        </div>
      )}

      {solved && isLast && recap}

      <div ref={actionRef} className="sticky bottom-0 z-10 -mx-5 mt-6 border-t border-line bg-paper px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:mt-8 sm:border-0 sm:bg-transparent sm:p-0">
        <Button
          variant="advance"
          size="lg"
          fullWidth
          disabled={!solved && !selected}
          onClick={handleCheck}
          className="sm:w-auto sm:min-w-56"
        >
          {solved ? (
            <>
              {isLast ? nextLabel : "Next question"}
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

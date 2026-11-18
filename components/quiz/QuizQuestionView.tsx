"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { AugmentIcon } from "@/components/game/AugmentCard";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { ArrowRightIcon, CheckIcon, QuestionIcon, RetryIcon } from "@/components/lesson/icons";
import { Button } from "@/components/ui/Button";
import { Collapse } from "@/components/ui/Collapse";
import { explanationAfterAnswer } from "@/lib/quizzes/review";
import type { ShownQuestion } from "@/lib/quizzes/types";
import { QuizFeedback } from "./QuizFeedback";
import { QuizPicture } from "./QuizPicture";
import { Badge } from "@/components/ui/Badge";

/** How many ideas an advanced question combines. */
const DIFFICULTY_WORDS = { 1: "One idea", 2: "Two ideas at once", 3: "Several ideas at once" } as const;

/**
 * One quiz question: the scene, a picture, then the answers as a radio group
 * (as in the lesson check), with a line saying it takes one try (the lesson
 * check says "Keep trying until you get it"). One answer per question: after Check, the answer
 * marked, the verdict ("Correct" or "Not quite", never "wrong") with the
 * explanation, then what it teaches (QuizFeedback: the note on your pick, why
 * not the others, the takeaway, the lesson), then Next. A question answered
 * before a refresh (`answered`) opens already checked.
 */
export function QuizQuestionView({
  question,
  number,
  total,
  answered,
  onAnswer,
  onNext,
}: {
  question: ShownQuestion;
  number: number;
  total: number;
  /** The option already picked (a resumed attempt): shown checked, and onAnswer is not called again. */
  answered?: string;
  /** Called once, when the player checks an answer, with the option picked. */
  onAnswer: (correct: boolean, picked: string) => void;
  onNext: () => void;
}) {
  const baseId = useId();
  const [selected, setSelected] = useState<string | null>(answered ?? null);
  const [checked, setChecked] = useState(answered !== undefined);
  // Feedback motion (pulse, shake, the tick drawing) plays only on a check made now, not on a resumed answer
  // (decided when the question opens: the parent passes the pick back as `answered` right after Check).
  const [opensUnanswered] = useState(answered === undefined);
  const fresh = checked && opensUnanswered;
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const right = checked && selected === question.correctOptionId;
  const answerText = question.options.find((o) => o.id === question.correctOptionId)?.text ?? "";

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  function check() {
    if (!selected || checked) return;
    setChecked(true);
    onAnswer(selected === question.correctOptionId, selected);
    requestAnimationFrame(() => {
      // Bring the verdict into view when it opens below the screen (phones), then focus Next without scrolling away from it.
      const box = feedbackRef.current;
      if (box && box.getBoundingClientRect().top > window.innerHeight * 0.6) box.scrollIntoView({ block: "start" });
      actionsRef.current?.querySelector("button")?.focus({ preventScroll: true });
    });
  }

  const hasPictures = question.options.some((o) => o.unit || o.item);
  const hasCards = question.options.some((o) => o.augment);

  return (
    <section aria-labelledby={`${baseId}-q`} className="animate-rise">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small font-bold text-ink-muted">
        Question {number} of {total}
        {/* Difficulty: ink-muted dots plus the word, never a colour of its own. */}
        {question.difficulty && (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="flex gap-0.5">
              {[1, 2, 3].map((d) => (
                <span key={d} className={`size-1.5 rounded-full ${d <= question.difficulty! ? "bg-ink-muted" : "bg-line-strong"}`} />
              ))}
            </span>
            {DIFFICULTY_WORDS[question.difficulty]}
          </span>
        )}
      </p>
      <h2
        id={`${baseId}-q`}
        ref={headingRef}
        tabIndex={-1}
        className="mt-2 flex items-start gap-3 text-h2 outline-none"
      >
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-control bg-raised text-ink"
        >
          <QuestionIcon size={24} />
        </span>
        <span>{question.prompt}</span>
      </h2>
      {question.context && <p className="mt-3 max-w-prose text-lg text-ink-muted">{question.context}</p>}

      {question.picture && (
        <div className="mt-5">
          <QuizPicture picture={question.picture} />
        </div>
      )}

      <fieldset className="m-0 mt-6 min-w-0 border-0 p-0">
        <legend className="mb-1 p-0 text-small font-bold text-ink-muted">Pick one answer</legend>
        {/* Unlike a lesson's quick check ("Keep trying until you get it"), a quiz question takes one answer. */}
        <p className="mb-3 text-small text-ink-muted">One try: the answer and why show after Check.</p>
        <div className={`grid gap-3 ${hasCards ? "md:grid-cols-3" : hasPictures && question.options.length > 3 ? "sm:grid-cols-2" : ""}`}>
          {question.options.map((option) => {
            const isPicked = selected === option.id;
            const isAnswer = checked && option.id === question.correctOptionId;
            const missed = checked && isPicked && !isAnswer;
            let look = "border-transparent bg-surface shadow-card hover:-translate-y-0.5 hover:bg-raised";
            if (isPicked && !checked) look = "border-accent bg-raised shadow-lift";
            if (isAnswer) look = `border-correct bg-correct-tint ${fresh && right ? "animate-pulse-correct" : ""}`;
            if (missed) look = `border-transparent bg-retry-tint ${fresh ? "animate-shake" : ""}`;
            // Options not picked step back in ink-muted, not faded opacity, so they stay clearly above 4.5:1.
            if (checked && !isAnswer && !missed) look = "border-transparent bg-surface text-ink-muted";
            return (
              <label
                key={option.id}
                className={`relative flex min-h-16 items-center gap-3 rounded-card ${hasCards ? "md:flex-wrap md:content-start" : ""} border-2 px-4 py-3 text-lg leading-snug font-bold transition-[translate,background-color,border-color] duration-fast ease-snap has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus ${look} ${checked ? "cursor-default" : "cursor-pointer"}`}
              >
                <input
                  type="radio"
                  name={`${baseId}-option`}
                  value={option.id}
                  checked={isPicked}
                  disabled={checked}
                  onChange={() => setSelected(option.id)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${
                    isAnswer
                      ? "border-correct bg-correct text-correct-tint"
                      : missed
                        ? "border-retry text-retry"
                        : isPicked
                          ? "border-accent"
                          : "border-line-strong bg-sunken"
                  }`}
                >
                  {isAnswer && <CheckIcon size={16} draw={fresh && right} />}
                  {missed && <RetryIcon size={14} />}
                  {isPicked && !checked && <span className="size-3 rounded-full bg-accent" />}
                </span>
                {option.unit && (
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-control">
                    <UnitPortrait unit={option.unit} sizes="48px" quality={75} edge card={false} className="absolute inset-0" />
                  </span>
                )}
                {option.augment && <AugmentIcon augment={option.augment} size={44} />}
                {option.item?.imageUrl && (
                  <Image src={option.item.imageUrl} alt="" width={48} height={48} quality={90} className="size-12 shrink-0 rounded-md" />
                )}
                <span className={`min-w-0 flex-1 ${hasCards ? "md:basis-full" : ""}`}>
                  <span className="block">{option.text}</span>
                  {option.detail && <span className="mt-0.5 block text-small font-normal text-ink-muted">{option.detail}</span>}
                </span>
                {isAnswer && (
                  <Badge tone="correct" onTint className={hasCards ? "md:absolute md:top-3 md:right-3" : ""}>Answer</Badge>
                )}
                {missed && (
                  <Badge tone="retry" onTint className={hasCards ? "md:absolute md:top-3 md:right-3" : ""}>Your pick</Badge>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div aria-live="polite" ref={feedbackRef} className="scroll-mt-4">
        {/* The verdict grows in quickly (ui/Collapse) and pushes Next down smoothly; Next is ready at once. */}
        <Collapse open={checked}>
          {checked && (
            <div className="mt-5 grid gap-4">
              <div className={`flex items-start gap-3 rounded-control px-4 py-4 text-ink sm:px-5 ${right ? "bg-correct-tint" : "bg-retry-tint"}`}>
                <span
                  className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${right ? "bg-correct text-correct-tint" : "bg-paper text-retry"}`}
                >
                  {right ? <CheckIcon size={20} draw={fresh} /> : <RetryIcon size={20} />}
                </span>
                <div className="leading-snug">
                  <p className="m-0">
                    <strong className={`block text-lg ${right ? "text-correct" : "text-retry"}`}>
                      {right ? "Correct" : `Not quite. The answer: ${answerText}`}
                    </strong>
                    {/* A miss names the answer in the verdict, so an explanation that opens with it starts after the name. */}
                    {right ? question.explanation : explanationAfterAnswer(question.explanation, answerText)}
                  </p>
                </div>
              </div>
              <QuizFeedback question={question} picked={selected} />
            </div>
          )}
        </Collapse>
      </div>

      <div ref={actionsRef} className="mt-6">
        {checked ? (
          <Button size="lg" fullWidth className="sm:w-auto sm:min-w-56" onClick={onNext}>
            {number === total ? "See your score" : "Next question"}
            <ArrowRightIcon />
          </Button>
        ) : (
          <Button size="lg" fullWidth disabled={!selected} className="sm:w-auto sm:min-w-56" onClick={check}>
            Check
          </Button>
        )}
      </div>
    </section>
  );
}

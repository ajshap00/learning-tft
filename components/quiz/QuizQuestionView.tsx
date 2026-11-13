"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { AugmentIcon } from "@/components/game/AugmentCard";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { ArrowRightIcon, CheckIcon, QuestionIcon, RetryIcon } from "@/components/lesson/icons";
import { Button } from "@/components/ui/Button";
import type { QuizQuestion } from "@/lib/quizzes/types";
import { QuizPicture } from "./QuizPicture";

/**
 * One quiz question: the scene, a picture, then the answers as a radio group
 * (as in the lesson check). One answer per question: after Check, a kind
 * explanation ("Correct" or "Not quite", never "wrong"), the answer marked,
 * then Next.
 */
export function QuizQuestionView({
  question,
  number,
  total,
  onAnswer,
  onNext,
}: {
  question: QuizQuestion;
  number: number;
  total: number;
  /** Called once, when the player checks an answer, with the option picked. */
  onAnswer: (correct: boolean, picked: string) => void;
  onNext: () => void;
}) {
  const baseId = useId();
  const [selected, setSelected] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const right = checked && selected === question.correctOptionId;

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  function check() {
    if (!selected || checked) return;
    setChecked(true);
    onAnswer(selected === question.correctOptionId, selected);
    requestAnimationFrame(() => actionsRef.current?.querySelector("button")?.focus());
  }

  const hasPictures = question.options.some((o) => o.unit || o.item);
  const hasCards = question.options.some((o) => o.augment);

  return (
    <section aria-labelledby={`${baseId}-q`} className="animate-rise">
      <p className="text-base font-bold text-sky">
        Question {number} of {total}
      </p>
      <h2
        id={`${baseId}-q`}
        ref={headingRef}
        tabIndex={-1}
        className="mt-2 flex items-start gap-3 text-2xl leading-tight outline-none sm:text-[1.75rem]"
      >
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-control bg-accent text-on-accent"
        >
          <QuestionIcon size={24} />
        </span>
        <span>{question.prompt}</span>
      </h2>
      {question.context && <p className="mt-3 max-w-prose text-lg text-ink-muted">{question.context}</p>}

      <div className="mt-5">
        <QuizPicture picture={question.picture} />
      </div>

      <fieldset className="m-0 mt-6 min-w-0 border-0 p-0">
        <legend className="mb-3 p-0 text-base font-bold text-ink-muted">Pick one answer</legend>
        <div className={`grid gap-3 ${hasCards ? "md:grid-cols-3" : hasPictures && question.options.length > 3 ? "sm:grid-cols-2" : ""}`}>
          {question.options.map((option) => {
            const isPicked = selected === option.id;
            const isAnswer = checked && option.id === question.correctOptionId;
            const missed = checked && isPicked && !isAnswer;
            let look = "border-transparent bg-surface shadow-card hover:-translate-y-0.5 hover:bg-raised";
            if (isPicked && !checked) look = "border-accent bg-raised shadow-lift";
            if (isAnswer) look = "animate-flip-in border-correct bg-correct-tint";
            if (missed) look = "border-transparent bg-retry-tint";
            if (checked && !isAnswer && !missed) look = "border-transparent bg-surface opacity-50";
            return (
              <label
                key={option.id}
                className={`relative flex min-h-16 items-center gap-3 rounded-card ${hasCards ? "md:flex-wrap md:content-start" : ""} border-2 px-4 py-3 text-lg leading-snug font-bold transition-[translate,background-color,border-color] duration-150 ease-snap has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus ${look} ${checked ? "cursor-default" : "cursor-pointer"}`}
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
                  {isAnswer && <CheckIcon size={16} />}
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
                  {option.detail && <span className="mt-0.5 block text-sm leading-snug font-normal text-ink-muted">{option.detail}</span>}
                </span>
                {isAnswer && (
                  <span className={`shrink-0 rounded-full bg-paper px-2.5 py-0.5 text-sm font-bold text-correct ${hasCards ? "md:absolute md:top-3 md:right-3" : ""}`}>Answer</span>
                )}
                {missed && (
                  <span className={`shrink-0 rounded-full bg-paper px-2.5 py-0.5 text-sm font-bold text-retry ${hasCards ? "md:absolute md:top-3 md:right-3" : ""}`}>Your pick</span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div aria-live="polite">
        {checked && (
          <div
            className={`mt-5 flex animate-rise items-start gap-3 rounded-control px-4 py-4 text-ink sm:px-5 ${right ? "bg-correct-tint" : "bg-retry-tint"}`}
          >
            <span
              className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${right ? "bg-correct text-correct-tint" : "bg-paper text-retry"}`}
            >
              {right ? <CheckIcon size={20} /> : <RetryIcon size={20} />}
            </span>
            <div className="leading-snug">
              <p className="m-0">
                <strong className={`block text-lg ${right ? "text-correct" : "text-retry"}`}>{right ? "Correct" : "Not quite"}</strong>
                {question.explanation}
              </p>
              {question.lesson && (
                <p className="m-0 mt-1">
                  <Link href={question.lesson.href} className="inline-flex min-h-12 items-center font-bold text-ink underline decoration-primary decoration-2 underline-offset-4 hover:text-primary">
                    Review: {question.lesson.title}
                  </Link>
                </p>
              )}
            </div>
          </div>
        )}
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

"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { calm, play } from "@/components/game/motion";
import { Button } from "@/components/ui/Button";
import { Collapse } from "@/components/ui/Collapse";
import { QuizFeedback } from "@/components/quiz/QuizFeedback";
import { orderedOptions } from "@/lib/lessons/option-order";
import type { LessonCheck as LessonCheckData } from "@/lib/lessons/types";
import { CHOICE_BASE, CHOICE_LOOK, ChoiceMark, ChoiceTag, playChoice, type ChoiceState } from "./choice";
import { ArrowRightIcon, BookIcon, CheckIcon, ChevronDownIcon, QuestionIcon, RetryIcon } from "./icons";
import { useStepReady } from "./LessonSteps";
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
  /** The lesson-done celebration (LessonDone), shown once the last question is answered (not on a replay), above the recap. */
  done?: ReactNode;
  /**
   * "From the cards": a short recap of the lesson's cards, beside the question on wide screens and a
   * press-to-open list under it on phones. A "not quite" points back at it.
   */
  cards?: ReactNode;
};

type Feedback = "none" | "retry" | "correct";

/**
 * The quick check: one question at a time ("Question 1 of 3"). Pick an
 * option, press Check, see kind feedback. A "not quite" pick is marked as
 * tried, says why it loses when the check has a note for it (optionNotes, in
 * the quiz's "Why not your pick" line), and the player picks again; the answer is only shown once they find
 * it. After the last question the lesson is marked done (first try counts
 * only when every question was right the first time). With `cards`, a recap
 * of the lesson's cards sits beside the question (wide screens) or folds under
 * it (phones), and a "not quite" offers a way back to it, never the answer.
 */
export function LessonCheck({ lessonId, checks, nextHref, nextLabel, replayId, recap, done, cards }: LessonCheckProps) {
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
  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const [cardsOpen, setCardsOpen] = useState(false);
  // Opened from a "not quite" (then scrolled to): at once, so the scroll lands on the whole list.
  const [cardsJump, setCardsJump] = useState(false);
  const asideRef = useRef<HTMLElement | null>(null);
  const foldRef = useRef<HTMLDivElement | null>(null);
  const foldButtonRef = useRef<HTMLButtonElement | null>(null);

  const check = checks[index];
  const { question, correctOptionId, explanation, optionNotes } = check;
  // Shown in a fixed shuffled order (seeded from the question), so the answer is not always on top.
  const options = orderedOptions(check);
  const total = checks.length;
  const isLast = index === total - 1;
  const solved = feedback === "correct";
  // The last wrong pick's "why not" note, if the check has one.
  const lastTried = tried.at(-1);
  const pickNote = lastTried ? optionNotes?.[lastTried] : undefined;

  // The last question answered right finishes the check: its step tab gets a tick.
  const setReady = useStepReady();
  const finished = solved && isLast;
  useEffect(() => {
    if (finished) setReady(true);
  }, [finished, setReady]);

  // A right answer turns Check into the way on: the button settles in from a touch smaller (none under reduced motion).
  useEffect(() => {
    if (solved) play(actionRef.current, [{ transform: "scale(0.94)", opacity: 0.6 }, { transform: "none", opacity: 1 }], { speed: "base", id: "check-next" });
  }, [solved]);

  // Phones: the result panel sits under the options, often below the fold or behind the sticky button, so bring it into view.
  useEffect(() => {
    if (feedback !== "none") feedbackRef.current?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
  }, [feedback, tried.length]);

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
    const note = optionNotes?.[selected];
    setAnnouncement(
      note
        ? `Not quite. "${pickedText}" is marked as tried. Why not your pick: ${note} Pick another answer, then press Check again.`
        : `Not quite. "${pickedText}" is marked as tried.${cards ? " Look back at the cards for help." : ""} Pick another answer, then press Check again.`,
    );
    // The Check button is disabled again, so move focus back into the options.
    const firstOpen = options.find((o) => !nextTried.includes(o.id));
    if (firstOpen) optionRefs.current[firstOpen.id]?.focus({ preventScroll: true });
  }

  /** From a "not quite": bring the cards recap into view (the aside beside the question, or the list under it, opened) and move focus to it. */
  function showCards() {
    const aside = asideRef.current;
    const wide = aside !== null && aside.getClientRects().length > 0;
    if (!wide) {
      setCardsJump(true);
      setCardsOpen(true);
    }
    requestAnimationFrame(() => {
      (wide ? aside : foldRef.current)?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
      // Focus lands on the aside (named "From this lesson's cards") or on the opened list's own button.
      (wide ? aside : foldButtonRef.current)?.focus({ preventScroll: true });
    });
  }

  const section = (
    <section aria-labelledby={`${baseId}-question`} className="min-w-0">
      {total > 1 && (
        <div className="mb-4 flex items-center gap-3">
          <p className="text-small font-bold text-ink-muted">
            Question {index + 1} of {total}
          </p>
          <span aria-hidden="true" className="flex gap-1.5">
            {checks.map((_, i) => (
              <span
                key={i}
                className={`h-2 w-8 rounded-full ${i < index || (i === index && solved) ? "bg-correct" : i === index ? "bg-accent" : "bg-sunken"}`}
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
              className="flex size-11 shrink-0 items-center justify-center rounded-control bg-raised text-ink"
            >
              <QuestionIcon size={24} />
            </span>
            <span
              ref={questionRef}
              tabIndex={-1}
              className="block text-h2 outline-none"
            >
              <span className="sr-only">
                Quick check{total > 1 ? `, question ${index + 1} of ${total}` : ""}:{" "}
              </span>
              {question}
            </span>
          </span>
        </legend>
        {/* Unlike the practice quiz (one try), a lesson check lets the learner pick again until they find it. */}
        <p className="-mt-2 mb-4 text-small text-ink-muted">Keep trying until you get it.</p>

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

      {cards && (
        // Phones: the cards recap folds under the question (wide screens have it beside the question instead).
        <div ref={foldRef} className="mt-4 scroll-mt-6 scroll-mb-28 rounded-control bg-surface lg:hidden">
          <button
            ref={foldButtonRef}
            type="button"
            aria-expanded={cardsOpen}
            aria-controls={`${baseId}-cards`}
            onClick={() => {
              setCardsJump(false);
              setCardsOpen((o) => !o);
            }}
            className="flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-control bg-transparent px-4 text-left text-body font-bold text-ink-muted hover:text-ink"
          >
            <BookIcon size={18} />
            <span className="flex-1">From the cards</span>
            <ChevronDownIcon size={18} className={`transition-transform duration-base ease-snap ${cardsOpen ? "rotate-180" : ""}`} />
          </button>
          <Collapse open={cardsOpen} instant={cardsJump} id={`${baseId}-cards`} className="px-4 pb-4">
            {cards}
          </Collapse>
        </div>
      )}

      {/* Screen readers hear the result here; the panel below is the visual version. */}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {feedback === "retry" && (
        <div
          key={`retry-${tried.length}`}
          ref={feedbackRef}
          className="mt-5 flex scroll-mb-28 animate-rise items-start gap-3 rounded-control bg-retry-tint px-4 py-4 text-ink sm:px-5"
        >
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-paper text-retry">
            <RetryIcon size={20} />
          </span>
          <div className="min-w-0 leading-snug">
            {pickNote && lastTried ? (
              <>
                <strong className="block text-lg text-retry">Not quite</strong>
                {/* The quiz's "Why not your pick" line, with only the picked option's note (the other notes would give the answer away). */}
                <QuizFeedback
                  question={{ prompt: question, options, correctOptionId, explanation, optionNotes: { [lastTried]: pickNote } }}
                  picked={lastTried}
                />
                <p className="m-0 mt-1">Pick a different answer.</p>
              </>
            ) : (
              <p className="m-0">
                <strong className="block text-lg text-retry">Not quite</strong>
                That one is marked as tried. {cards ? "Look back at the cards, then pick a different answer." : "Have another look and pick a different answer."}
              </p>
            )}
            {cards && (
              <button
                type="button"
                onClick={showCards}
                className="-mx-3 mt-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-control bg-transparent px-3 text-body font-bold text-ink underline decoration-retry underline-offset-4 hover:bg-paper/60"
              >
                <BookIcon size={16} />
                <span className="lg:hidden">Open the cards</span>
                <span className="hidden lg:inline">See the cards beside the question</span>
              </button>
            )}
          </div>
        </div>
      )}

      {solved && (
        <div ref={feedbackRef} className="mt-5 flex scroll-mb-28 animate-rise items-start gap-3 rounded-control bg-correct-tint px-4 py-4 text-ink sm:px-5">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-correct text-correct-tint">
            <CheckIcon size={20} draw />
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

      {solved && isLast && !replayId && done}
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

  if (!cards) return section;
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,42rem)_minmax(0,1fr)] lg:gap-14">
      {section}
      <aside
        ref={asideRef}
        tabIndex={-1}
        aria-label="From this lesson's cards"
        className="hidden scroll-mt-6 rounded-control outline-none focus:outline-3 focus:outline-offset-4 focus:outline-focus lg:sticky lg:top-6 lg:block"
      >
        <h2 className="text-small font-bold tracking-wide text-ink-muted uppercase">From the cards</h2>
        {cards}
      </aside>
    </div>
  );
}

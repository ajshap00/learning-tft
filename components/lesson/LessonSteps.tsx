"use client";

import { createContext, useContext, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "./icons";

export type LessonStep = {
  id: string;
  /** Full name: "In a real game". */
  label: string;
  /** Short name for the tab on a phone: "In game". */
  shortLabel: string;
  content: ReactNode;
  /** Left out of the Next and Back walk; reached from its tab or the quiet link under the other steps. */
  optional?: boolean;
  /** The step reports when its work is done (see useStepReady); until then Next is quieter. */
  waitsForReady?: boolean;
  /** The step's content shows the Next button itself (see useStepNext), so the step adds none below it. */
  nextInContent?: boolean;
};

/** The step after this one in the Next walk: its name, and how to open it. */
export type StepNext = { label: string; go: () => void };

const StepNextContext = createContext<StepNext | null>(null);

const StepReadyContext = createContext<(ready: boolean) => void>(() => {});

/** For content inside a step: report that the step's work is done, which lights up its Next button. */
export function useStepReady() {
  return useContext(StepReadyContext);
}

/** For content inside a step that places its own Next button (nextInContent): the step it leads to, or null. */
export function useStepNext() {
  return useContext(StepNextContext);
}

/**
 * A lesson in short steps instead of one long page: the idea (with its
 * visual to play with), a guided try on the practice round, then the quick
 * check, plus an optional "Read more". The steps are tabs, so the player can
 * jump around; Next and Back buttons walk the steps that are not optional,
 * and a quiet link under them opens the optional one. Every step stays
 * mounted, so a visual or a practice round keeps its state while the player
 * reads another step. The tabs read as a stepper: steps already passed carry
 * a green tick, the open one a yellow dot, the ones ahead an empty ring.
 */
export function LessonSteps({ steps }: { steps: LessonStep[] }) {
  const baseId = useId();
  const [active, setActive] = useState(0);
  /** The furthest step opened so far (index into steps); the walk steps before it count as done. */
  const [furthest, setFurthest] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const topRef = useRef<HTMLDivElement | null>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [ready, setReady] = useState<Record<string, boolean>>({});
  const stepIds = steps.map((step) => step.id).join("|");
  const readySetters = useMemo(
    () =>
      Object.fromEntries(
        stepIds.split("|").map((id) => [
          id,
          (value: boolean) => setReady((prev) => (prev[id] === value ? prev : { ...prev, [id]: value })),
        ]),
      ) as Record<string, (value: boolean) => void>,
    [stepIds],
  );
  const walk = steps.map((step, i) => ({ step, i })).filter(({ step }) => !step.optional);
  const extra = steps.findIndex((step) => step.optional);

  function show(index: number) {
    setActive(index);
    if (!steps[index]?.optional) setFurthest((f) => Math.max(f, index));
  }

  /** Opens a step from a Next or Back button: bring its top into view and move focus to it. */
  function walkTo(index: number) {
    show(index);
    requestAnimationFrame(() => {
      const top = topRef.current;
      if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
      panelRefs.current[index]?.focus({ preventScroll: true });
    });
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = steps.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
    if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = last;
    if (next === null) return;
    event.preventDefault();
    show(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div ref={topRef} className="scroll-mt-4">
      <div
        role="tablist"
        aria-label="Steps in this lesson"
        className="grid gap-1 rounded-card bg-sunken p-1.5"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
      >
        {steps.map((step, i) => {
          const selected = i === active;
          const done = !step.optional && !selected && i < furthest;
          let marker = "border-2 border-line-strong";
          if (selected) marker = "border-[5px] border-accent bg-on-accent";
          if (done) marker = "bg-correct text-correct-tint";
          return (
            <button
              key={step.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${step.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${step.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => show(i)}
              onKeyDown={(event) => onTabKey(event, i)}
              className={`flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-control px-1 text-sm leading-tight font-bold transition-colors duration-150 sm:gap-2.5 sm:px-2 sm:text-base ${
                selected ? "bg-raised text-ink shadow-lift" : "bg-transparent text-ink-muted hover:bg-surface hover:text-ink"
              } ${step.optional && !selected ? "font-semibold" : ""}`}
            >
              {!step.optional && (
                <span aria-hidden="true" className={`flex size-4 shrink-0 items-center justify-center rounded-full sm:size-5 ${marker}`}>
                  {done && <CheckIcon size={11} />}
                </span>
              )}
              <span className="whitespace-nowrap sm:hidden">{step.shortLabel}</span>
              <span className="hidden sm:inline">{step.label}</span>
              {done && <span className="sr-only">, done</span>}
              {step.optional && <span className="sr-only">, optional</span>}
            </button>
          );
        })}
      </div>

      {steps.map((step, i) => {
        const at = walk.findIndex((w) => w.i === i);
        const previous = step.optional ? walk[walk.length - 1] : at > 0 ? walk[at - 1] : undefined;
        const next = step.optional || at < 0 ? undefined : walk[at + 1];
        const lit = !step.waitsForReady || ready[step.id];
        const showNext = Boolean(next) && !step.nextInContent;
        const stepNext = next ? { label: next.step.label, go: () => walkTo(next.i) } : null;
        return (
          <div
            key={step.id}
            ref={(el) => {
              panelRefs.current[i] = el;
            }}
            role="tabpanel"
            id={`${baseId}-panel-${step.id}`}
            aria-labelledby={`${baseId}-tab-${step.id}`}
            tabIndex={-1}
            hidden={i !== active}
            className="pt-5 outline-none sm:pt-6"
          >
            <StepReadyContext.Provider value={readySetters[step.id]}>
              <StepNextContext.Provider value={stepNext}>
                <div className={i === active ? "animate-rise" : undefined}>{step.content}</div>
              </StepNextContext.Provider>
            </StepReadyContext.Provider>

            {(previous || showNext) && (
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                {previous ? (
                  <button
                    type="button"
                    onClick={() => walkTo(previous.i)}
                    className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-control bg-transparent px-3 text-base font-bold text-ink-muted hover:bg-surface hover:text-ink sm:justify-start"
                  >
                    <ArrowLeftIcon size={18} />
                    Back: {previous.step.label}
                  </button>
                ) : (
                  <span />
                )}
                {next && !step.nextInContent && (
                  <Button
                    key={lit ? "lit" : "quiet"}
                    size="lg"
                    variant={lit ? "primary" : "secondary"}
                    fullWidth
                    className={`sm:w-auto ${lit && step.waitsForReady ? "animate-pop" : ""}`}
                    onClick={() => walkTo(next.i)}
                  >
                    Next: {next.step.label}
                    <ArrowRightIcon />
                  </Button>
                )}
              </div>
            )}
            {extra >= 0 && !step.optional && i > 0 && (
              <p className="mt-4 text-center sm:text-right">
                <button
                  type="button"
                  onClick={() => walkTo(extra)}
                  className="inline-flex min-h-12 cursor-pointer items-center rounded-control bg-transparent px-3 text-base text-ink-muted underline underline-offset-4 hover:text-ink"
                >
                  {steps[extra].label}: tips from real games
                </button>
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

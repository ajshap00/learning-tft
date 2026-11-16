"use client";

import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type Dispatch, type KeyboardEvent, type ReactNode, type SetStateAction } from "react";
import { play } from "@/components/game/motion";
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
  /**
   * The step reports when its work is done (see useStepReady); until then Next is quieter. It also reports when some of
   * its work is done (useStepStarted): left with Next before any of it, it reads "skipped" rather than ticked.
   */
  waitsForReady?: boolean;
  /** The step's content shows the Next button itself (see useStepNext), so the step adds none below it. */
  nextInContent?: boolean;
};

/** One setter per step id, each writing that step's flag into `set` (a no-op when the value is unchanged). */
function settersFor(stepIds: string, set: Dispatch<SetStateAction<Record<string, boolean>>>): Record<string, (value: boolean) => void> {
  return Object.fromEntries(
    stepIds.split("|").map((id) => [id, (value: boolean) => set((prev) => (prev[id] === value ? prev : { ...prev, [id]: value }))]),
  );
}

/** The step after this one in the Next walk: its name, and how to open it. */
export type StepNext = { label: string; go: () => void };

const StepNextContext = createContext<StepNext | null>(null);

const StepReadyContext = createContext<(ready: boolean) => void>(() => {});

const StepStartedContext = createContext<(started: boolean) => void>(() => {});

/** For content inside a step: report that the step's work is done, which lights up its Next button and ticks its tab. */
export function useStepReady() {
  return useContext(StepReadyContext);
}

/** For content inside a step: report that some of its work is done (one task, one situation), so leaving it is not a skip. */
export function useStepStarted() {
  return useContext(StepStartedContext);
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
 * reads another step. The tabs read as a stepper: steps already passed (or
 * finished, like a quick check answered) carry a green tick, the open one a
 * yellow dot, the ones ahead an empty ring; a step with work to do (Try it)
 * left with Next before any of it reads "skipped" with a dash.
 */
export function LessonSteps({ steps, initialStepId }: { steps: LessonStep[]; /** The step open first (the first step when left out). */ initialStepId?: string }) {
  const baseId = useId();
  const [active, setActive] = useState(() => Math.max(0, steps.findIndex((step) => step.id === initialStepId)));
  /** Walk steps left with their Next button: these count as done (opening a later tab does not finish earlier ones). */
  const [passed, setPassed] = useState<ReadonlySet<number>>(() => new Set());
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const topRef = useRef<HTMLDivElement | null>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const contentRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [ready, setReady] = useState<Record<string, boolean>>({});
  const [started, setStarted] = useState<Record<string, boolean>>({});
  const stepIds = steps.map((step) => step.id).join("|");
  const readySetters = useMemo(() => settersFor(stepIds, setReady), [stepIds]);
  const startedSetters = useMemo(() => settersFor(stepIds, setStarted), [stepIds]);
  const walk = steps.map((step, i) => ({ step, i })).filter(({ step }) => !step.optional);
  const extra = steps.findIndex((step) => step.optional);

  function show(index: number) {
    setActive(index);
  }

  /** Opens a step from a Next or Back button: bring its top into view and move focus to it. */
  function walkTo(index: number) {
    // Leaving a step forward with Next finishes it.
    if (index > active && !steps[active]?.optional) setPassed((prev) => (prev.has(active) ? prev : new Set(prev).add(active)));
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

  // The step that opens fades up a little (fast, transform and opacity only; none under reduced motion).
  const shown = useRef(active);
  useEffect(() => {
    if (shown.current === active) return;
    const direction = active > shown.current ? 1 : -1;
    shown.current = active;
    play(contentRefs.current[active], [
      { opacity: 0, transform: `translateX(${direction * 12}px)` },
      { opacity: 1, transform: "none" },
    ], { speed: "base", id: "lesson-step" });
  }, [active]);

  return (
    <div ref={topRef} className="scroll-mt-4">
      {/*
        The lesson's main navigation: one tab per step, read as a stepper. Each walk step has a bar along its top
        (green once passed, yellow while open, grey ahead) with a marker and the step's name under it; the optional
        "Read more" sits apart at the end, quieter, with no bar.
      */}
      <div role="tablist" aria-label="Steps in this lesson" className="flex items-stretch gap-2 sm:gap-3">
        {steps.map((step, i) => {
          const selected = i === active;
          // Finished work ticks a step, even while it is open (a finished quick check). A step with work to do that was
          // left with Next before any of it is "skipped"; one passed with some of its work done is ticked.
          const worked = Boolean(ready[step.id] || started[step.id]);
          const finished = Boolean(step.waitsForReady && ready[step.id]);
          const done = !step.optional && (finished || (!selected && passed.has(i) && (!step.waitsForReady || worked)));
          const skipped = !step.optional && !selected && !done && passed.has(i);
          let marker = "border-2 border-line-strong";
          if (selected) marker = "border-[5px] border-accent";
          if (skipped) marker = "border-2 border-line-strong text-ink-muted";
          if (done) marker = "bg-correct text-correct-tint";
          let bar = "bg-line";
          if (skipped) bar = "bg-line-strong";
          if (done) bar = "bg-correct";
          if (selected) bar = "bg-accent";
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
              className={`group relative flex min-h-14 min-w-0 cursor-pointer items-center gap-2 rounded-control bg-transparent pt-3 pb-1.5 text-left leading-tight font-bold transition-colors duration-150 ${
                step.optional ? "shrink-0 justify-end px-2 text-sm sm:px-3 sm:text-base" : "flex-1 px-0.5 text-sm sm:gap-2.5 sm:text-lg"
              } ${selected || done ? "text-ink" : "text-ink-muted hover:text-ink"}`}
            >
              {!step.optional && (
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-1 rounded-full transition-[background-color] duration-200 ${bar} ${selected || done ? "" : "group-hover:bg-line-strong"}`}
                />
              )}
              {!step.optional && (
                <span aria-hidden="true" className={`hidden size-5 shrink-0 items-center justify-center rounded-full transition-colors duration-200 sm:flex ${marker}`}>
                  {done && <CheckIcon size={12} />}
                  {skipped && <span className="h-0.5 w-2 rounded-full bg-current" />}
                </span>
              )}
              <span className={`truncate sm:hidden ${step.optional && !selected ? "underline underline-offset-4" : ""}`}>{step.shortLabel}</span>
              <span className={`hidden truncate sm:inline ${step.optional && !selected ? "font-semibold underline underline-offset-4" : ""}`}>{step.label}</span>
              {skipped && (
                <span className="hidden shrink-0 text-sm font-semibold text-ink-muted sm:inline">
                  <span aria-hidden="true">· </span>skipped
                </span>
              )}
              {skipped && <span className="sr-only sm:hidden">, skipped</span>}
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
              <StepStartedContext.Provider value={startedSetters[step.id]}>
                <StepNextContext.Provider value={stepNext}>
                  <div
                    ref={(el) => {
                      contentRefs.current[i] = el;
                    }}
                  >
                    {step.content}
                  </div>
                </StepNextContext.Provider>
              </StepStartedContext.Provider>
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
                    variant={lit ? "advance" : "secondary"}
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

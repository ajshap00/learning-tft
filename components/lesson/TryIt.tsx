"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { practicePlan, showsPartRow, startPart, type PracticePlan } from "@/content/lessons/practice";
import { GameScreen } from "@/components/game/GameScreen";
import { Button } from "@/components/ui/Button";
import { Collapse } from "@/components/ui/Collapse";
import { SCREEN_AREAS, type ScreenAreaId } from "@/components/guide/screen-areas";
import type { ExampleBoard } from "@/lib/boards/example-steps";
import type { SandboxKit, SandboxState } from "@/lib/game/sandbox";
import type { DemoScreen } from "@/lib/sets/demo-screen";
import { ArrowRightIcon, CheckIcon, QuestionIcon, RetryIcon } from "./icons";
import { useStepNext, useStepReady } from "./LessonSteps";
import { usePressVerb } from "./usePressVerb";

/**
 * The lesson's "Try it" step: the practice round (or the look-around picture)
 * beside a coach that gives one task at a time, a "Show me how" hint, a kind
 * confirmation when a task is done, and "You did it" at the end, which lights
 * up the Next button and shows one in the coach. Tasks never block: Next
 * always works. One instruction at a time: while a task waits, the picture's
 * row of part buttons stays hidden (unless the task needs it, see
 * content/lessons/practice `showsPartRow`) and no part is picked; the row comes
 * back for free exploring once the tasks are done. A made-up moment: it never
 * reads a live game.
 */
export function TryIt({
  lessonId,
  kit,
  screen,
  example,
  fallbackArea,
}: {
  lessonId: string;
  kit: SandboxKit;
  screen: DemoScreen;
  /** The recommended board the plans take their units and parts from (content/lessons/practice.ts). */
  example: ExampleBoard | null;
  /** Part outlined when the lesson has no practice plan. */
  fallbackArea?: ScreenAreaId;
}) {
  const press = usePressVerb();
  const plan = useMemo(() => practicePlan(lessonId, { kit, screen, example, press }), [lessonId, kit, screen, example, press]);
  const [game, setGame] = useState<SandboxState | null>(null);
  const [first, setFirst] = useState<SandboxState | null>(null);
  const [picked, setPicked] = useState<ScreenAreaId | null>(null);
  // Counts presses on the picture's parts, so pressing the same wrong part again still answers.
  const [presses, setPresses] = useState(0);
  const [cues, setCues] = useState<Cues>({ asking: false, explore: false, done: false, hint: null });
  const onCues = useCallback(
    (next: Cues) => setCues((c) => (c.asking === next.asking && c.explore === next.explore && c.done === next.done && c.hint === next.hint ? c : next)),
    [],
  );

  function onState(state: SandboxState) {
    setGame(state);
    // A fresh round (first render or Start over) has no event and zero counts.
    if (!state.event || state.event.text.startsWith("Started over")) setFirst(state);
    else setFirst((f) => f ?? state);
  }

  if (!plan) {
    return <GameScreen key={lessonId} screen={screen} highlight={fallbackArea} />;
  }

  return (
    // The coach sits above the picture (the picture needs the full width) and stays in view while you play.
    <div className="space-y-5">
      <Coach plan={plan} game={game} picked={picked} presses={presses} first={first} onCues={onCues} />
      {/* While a "press the part" task waits, every part of the picture shows its own outline (GameScreen `asking`), the same for all, so none gives the answer away. */}
      <div className="min-w-0">
        {cues.explore && (
          <p className="m-0 mb-3 text-sm font-bold text-sky">
            Every part of the picture can be pressed, and so can the buttons above it.
          </p>
        )}
        <GameScreen
          key={lessonId}
          screen={screen}
          mode={plan.mode}
          kit={kit}
          setup={plan.setup}
          seed={plan.seed}
          // An open hint on a "press this part" task brings that part into view (a phone shows only part of the picture).
          highlight={cues.hint ?? plan.highlight}
          startPicked={startPart(plan)}
          parts={cues.explore}
          onPick={(area) => {
            setPicked(area);
            setPresses((n) => n + 1);
          }}
          onState={onState}
          asking={cues.asking}
        />
      </div>
      {/* Quiet, just above the step's own Next button. */}
      {!cues.done && <p className="m-0 text-right text-sm text-ink-muted">You can press Next at any time.</p>}
    </div>
  );
}

/** What the coach tells the picture: a "press this part" task waits, the part buttons show, every task is done, the part an open hint is about. */
type Cues = { asking: boolean; explore: boolean; done: boolean; hint: ScreenAreaId | null };

/** The ticks after this change: the same array when nothing changed. */
function advance(
  plan: PracticePlan,
  prev: boolean[],
  game: SandboxState | null,
  picked: ScreenAreaId | null,
  first: SandboxState | null,
): boolean[] {
  const next = [...prev];
  if (plan.checklist) {
    plan.tasks.forEach((task, i) => {
      const now = task.done(game, picked, first);
      next[i] = task.live ? now : prev[i] || now;
    });
  } else {
    let i = next.findIndex((t) => !t);
    while (i >= 0 && i < plan.tasks.length && plan.tasks[i].done(game, picked, first)) {
      next[i] = true;
      i++;
    }
  }
  return next.every((t, i) => t === prev[i]) ? prev : next;
}

function Coach({
  plan,
  game,
  picked,
  presses,
  first,
  onCues,
}: {
  plan: PracticePlan;
  game: SandboxState | null;
  picked: ScreenAreaId | null;
  presses: number;
  first: SandboxState | null;
  /** Tells the picture whether a "press this part" task is waiting (so it can look pressable), and whether its part buttons show. */
  onCues: (cues: Cues) => void;
}) {
  const setReady = useStepReady();
  const stepNext = useStepNext();
  const total = plan.tasks.length;
  // Tasks once done stay done (except checklist items marked live).
  const [ticked, setTicked] = useState<boolean[]>(() => plan.tasks.map(() => false));
  const [hintFor, setHintFor] = useState<number | null>(null);

  // Worked out while rendering (React's "adjust state on change" pattern), so no extra pass.
  const advanced = advance(plan, ticked, game, picked, first);
  if (advanced !== ticked) setTicked(advanced);

  const doneCount = ticked.filter(Boolean).length;
  const allDone = doneCount === total;
  const current = plan.checklist ? ticked.findIndex((t) => !t) : doneCount;
  const lastDone = plan.checklist ? -1 : doneCount - 1;

  useEffect(() => {
    setReady(allDone);
  }, [allDone, setReady]);

  const task = current >= 0 && current < total ? plan.tasks[current] : null;
  const asking = Boolean(task?.target);
  const explore = showsPartRow(plan, task, hintFor === current);
  const hint = hintFor === current && task?.target ? task.target : null;
  useEffect(() => {
    onCues({ asking, explore, done: allDone, hint });
  }, [asking, explore, allDone, hint, onCues]);
  // A press on another part while a "press this part" task waits.
  const missed = task?.target && picked && picked !== task.target ? SCREEN_AREAS[picked].name : null;

  return (
    <aside
      aria-label="Coach"
      className="rounded-card bg-surface p-5 shadow-card lg:sticky lg:top-2 lg:z-30 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-x-8 lg:shadow-lift"
    >
      <div className="min-w-0">
      {/* The step's tab already says "Try it"; free play is a different way of working, so it says so. */}
      {plan.checklist && <p className="mb-3 text-sm font-bold tracking-wide text-ink-muted uppercase">Free play</p>}

      {/* Spoken when a task is done or the next one appears. */}
      <div aria-live="polite">
        {allDone ? (
          <div className="animate-pop">
            <p className="flex items-center gap-2 text-2xl font-extrabold text-correct">
              <CheckIcon size={26} />
              You did it
            </p>
            <p className="mt-2 text-base text-ink">
              {plan.checklist ? "Every item on the list is done." : plan.tasks[total - 1].praise} Press Next for a quick
              check, or keep playing.
            </p>
            {stepNext && (
              <Button variant="advance" size="lg" fullWidth className="mt-4 sm:w-auto" onClick={stepNext.go}>
                Next: {stepNext.label}
                <ArrowRightIcon />
              </Button>
            )}
          </div>
        ) : (
          <>
            {lastDone >= 0 && (
              <p key={lastDone} className="mb-4 flex animate-rise gap-2 rounded-control bg-correct-tint px-3 py-2.5 text-base">
                <CheckIcon size={20} className="mt-0.5 shrink-0 text-correct" />
                <span>
                  <strong className="font-bold text-correct">Done. </strong>
                  {plan.tasks[lastDone].praise}
                </span>
              </p>
            )}
            {task && !plan.checklist && (
              <div key={current} className="animate-rise">
                {total > 1 && (
                  <p className="mb-1 text-sm font-bold text-sky">
                    Task {current + 1} of {total}
                  </p>
                )}
                <p className="text-xl leading-snug font-extrabold">{task.instruction}</p>
                {task.why && <p className="mt-2 text-base text-ink-muted">{task.why}</p>}
                {missed && (
                  <p key={presses} className="mt-3 flex animate-pop gap-2 rounded-control bg-retry-tint px-3 py-2.5 text-base">
                    <RetryIcon size={20} className="mt-0.5 shrink-0 text-retry" />
                    <span>
                      <strong className="font-bold text-retry">Not that one: </strong>
                      that&apos;s {/^(your|the) /i.test(missed) ? missed.toLowerCase() : `the ${missed.toLowerCase()}`}. Try again.
                    </span>
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {plan.checklist && (
        <ul className={`m-0 list-none space-y-2 p-0 ${allDone ? "mt-4" : ""}`}>
          {plan.tasks.map((t, i) => (
            <li key={t.instruction} className="flex items-start gap-2.5 text-base">
              <span
                className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  ticked[i] ? "bg-correct text-on-accent" : "bg-sunken text-ink-muted ring-1 ring-line-strong"
                }`}
              >
                {ticked[i] ? <CheckIcon size={14} /> : i + 1}
              </span>
              <span className={ticked[i] ? "text-ink-muted" : "font-bold"}>
                {t.instruction}
                <span className="sr-only">{ticked[i] ? " (done)" : " (to do)"}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      </div>
      <div>
      {task && (
        <div className="mt-4 lg:mt-0">
          <button
            type="button"
            aria-expanded={hintFor === current}
            onClick={() => setHintFor(hintFor === current ? null : current)}
            className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-control bg-transparent px-3 text-base font-bold text-primary hover:bg-raised"
          >
            <QuestionIcon size={18} />
            {hintFor === current ? "Hide the hint" : "Show me how"}
          </button>
          <Collapse open={hintFor === current} className="pt-1">
            <p className="m-0 rounded-control bg-sunken px-3 py-2.5 text-base">{task.hint}</p>
          </Collapse>
        </div>
      )}

      {!plan.checklist && total > 1 && (
        <ol aria-label="Tasks" className="m-0 mt-4 flex list-none gap-1.5 p-0">
          {plan.tasks.map((t, i) => (
            <li
              key={t.instruction}
              className={`h-1.5 flex-1 rounded-full ${ticked[i] ? "bg-correct" : i === current ? "bg-sky" : "bg-sunken"}`}
            >
              <span className="sr-only">
                Task {i + 1}: {ticked[i] ? "done" : i === current ? "now" : "to do"}
              </span>
            </li>
          ))}
        </ol>
      )}

      </div>
    </aside>
  );
}

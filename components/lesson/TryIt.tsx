"use client";

import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  endRoundReply,
  practicePlan,
  showsPartRow,
  startPart,
  type Moment,
  type PicturePress,
  type PracticePlan,
  type PracticeTask,
  type Reply,
} from "@/content/lessons/practice";
import { GameScreen } from "@/components/game/GameScreen";
import { calm } from "@/components/game/motion";
import { Button } from "@/components/ui/Button";
import { Collapse } from "@/components/ui/Collapse";
import { SCREEN_AREAS, type ScreenAreaId } from "@/components/guide/screen-areas";
import type { ExampleBoard } from "@/lib/boards/example-steps";
import { framePractice } from "@/lib/game/practice-frame";
import type { StageRound } from "@/lib/game/stage-rounds";
import type { SandboxKit, SandboxState } from "@/lib/game/sandbox";
import type { DemoScreen } from "@/lib/sets/demo-screen";
import { ArrowRightIcon, CheckIcon, QuestionIcon, RetryIcon } from "./icons";
import { useStepNext, useStepReady, useStepStarted } from "./LessonSteps";
import { PracticeRoundContext } from "./practice-round";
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
 * reads a live game. Every practice round's frame (stage bar, your health, the
 * player list) comes from its own moment (lib/game/practice-frame).
 *
 * Lesson 9's plan is a walk through one made-up game (`MomentWalk`): a moment
 * stepper in the coach, each moment its own round with its own frame, a task
 * or a choice judged by the coach's End the round button, replies that start
 * with what went well, Try this moment again, a twist where the moment has one,
 * and the lesson's "After each game" checklist (`closing`) at the end.
 */
export function TryIt({
  lessonId,
  kit,
  screen,
  example,
  fallbackArea,
  closing,
}: {
  lessonId: string;
  kit: SandboxKit;
  screen: DemoScreen;
  /** The recommended board the plans take their units and parts from (content/lessons/practice.ts). */
  example: ExampleBoard | null;
  /** Part outlined when the lesson has no practice plan. */
  fallbackArea?: ScreenAreaId;
  /** Shown when a walk through moments ends: the lesson's own checklist figure. */
  closing?: ReactNode;
}) {
  const press = usePressVerb();
  const round = useContext(PracticeRoundContext);
  const plan = useMemo(() => practicePlan(lessonId, { kit, screen, example, press }), [lessonId, kit, screen, example, press]);
  if (!plan) {
    return <GameScreen key={lessonId} screen={screen} highlight={fallbackArea} />;
  }
  if (plan.moments && plan.moments.length > 0) {
    return <MomentWalk key={`${lessonId}-${round}`} moments={plan.moments} kit={kit} screen={screen} round={round} closing={closing} />;
  }
  return <Practice key={lessonId} plan={plan} kit={kit} screen={screen} />;
}

/** What a moment of the walk hands its round: where it stands and the buttons that move between moments. */
type Walk = {
  moments: Moment[];
  index: number;
  /** Moments answered (a task done or a reply given), for the stepper. */
  answered: boolean[];
  go: (index: number) => void;
  retry: () => void;
  /** The twist button's words for this variant, or null. */
  twist: string | null;
  onTwist: () => void;
  onAnswered: () => void;
};

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/**
 * Lesson 9's practice game: one moment at a time, each a fresh round (keyed by moment, variant and attempt). A
 * replay (`round` above 0) starts a seeded moment on another version and rolls its shops from another seed.
 * Nothing blocks: Next moment always works, and the step's own Next lights up once the walk is over.
 */
function MomentWalk({ moments, kit, screen, round, closing }: { moments: Moment[]; kit: SandboxKit; screen: DemoScreen; round: number; closing?: ReactNode }) {
  const setReady = useStepReady();
  const startVariant = useCallback((m: Moment | undefined) => (m?.seeded ? round % m.variants.length : 0), [round]);
  const [at, setAt] = useState({ index: 0, variant: startVariant(moments[0]), attempt: 0 });
  const [answered, setAnswered] = useState<boolean[]>(() => moments.map(() => false));
  const finished = at.index >= moments.length;
  const setStarted = useStepStarted();
  const anyAnswered = answered.some(Boolean);
  useEffect(() => {
    if (finished) setReady(true);
  }, [finished, setReady]);
  useEffect(() => {
    if (anyAnswered) setStarted(true);
  }, [anyAnswered, setStarted]);
  const go = (index: number) => setAt((a) => ({ index, variant: startVariant(moments[index]), attempt: a.attempt + 1 }));

  if (finished) return <WalkEnd moments={moments} answered={answered} go={go} closing={closing} />;
  const moment = moments[at.index];
  const base = moment.variants[at.variant];
  const plan = { ...base, seed: (base.seed ?? 1) + round * 101 };
  const walk: Walk = {
    moments,
    index: at.index,
    answered,
    go,
    retry: () => setAt((a) => ({ ...a, attempt: a.attempt + 1 })),
    twist: moment.variants.length > 1 ? (moment.twist?.[at.variant] ?? null) : null,
    onTwist: () => setAt((a) => ({ ...a, variant: (a.variant + 1) % moment.variants.length, attempt: a.attempt + 1 })),
    onAnswered: () => setAnswered((d) => (d[at.index] ? d : d.map((x, i) => x || i === at.index))),
  };
  return <Practice key={`${at.index}-${at.variant}-${at.attempt}`} plan={plan} kit={kit} screen={screen} walk={walk} />;
}

/** The end of the walk: what was played, Next to the quick check, and the lesson's "After each game" checklist. */
function WalkEnd({ moments, answered, go, closing }: { moments: Moment[]; answered: boolean[]; go: (index: number) => void; closing?: ReactNode }) {
  const stepNext = useStepNext();
  return (
    <div className="space-y-5">
      <aside aria-label="Coach" className="animate-rise rounded-card bg-surface p-5 shadow-card">
        <p className="mb-2 text-small font-bold tracking-wide text-ink-muted uppercase">Practice round on made-up moments</p>
        <div aria-live="polite">
          <p className="flex items-center gap-2 text-h2 text-correct">
            <CheckIcon size={26} />
            You played one game in {WORDS[moments.length] ?? moments.length} moments
          </p>
          <p className="mt-2 max-w-prose text-body text-ink">
            From your opening to the last spend, each moment used a lesson you&apos;ve done. After a real game, look back with the
            checklist below, and pick one thing to try next game.
          </p>
        </div>
        <MomentStepper moments={moments} index={moments.length} answered={answered} go={go} />
        <div className="mt-4 flex flex-wrap gap-3">
          {stepNext && (
            <Button variant="advance" size="lg" onClick={stepNext.go} className="max-sm:w-full">
              Next: {stepNext.label}
              <ArrowRightIcon />
            </Button>
          )}
          <Button variant="secondary" onClick={() => go(0)} className="max-sm:w-full">
            <RetryIcon size={18} />
            Play the game again
          </Button>
        </div>
      </aside>
      {closing && <div className="max-w-md">{closing}</div>}
    </div>
  );
}

/** One segment per moment (green answered, sky now), each a button to that moment. */
function MomentStepper({ moments, index, answered, go }: { moments: Moment[]; index: number; answered: boolean[]; go: (index: number) => void }) {
  return (
    <ol aria-label="Moments" className="m-0 mt-3 flex list-none gap-1.5 p-0">
      {moments.map((m, i) => (
        <li key={m.id} className="flex-1">
          <button
            type="button"
            onClick={() => go(i)}
            aria-current={i === index ? "step" : undefined}
            title={m.title}
            className="group flex h-11 w-full cursor-pointer items-center rounded-control bg-transparent"
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-full rounded-full transition-colors duration-fast group-hover:h-2 ${
                i === index ? "bg-accent" : answered[i] ? "bg-correct" : "bg-sunken ring-1 ring-line"
              }`}
            />
            <span className="sr-only">
              Moment {i + 1}: {m.title} ({i === index ? "now" : answered[i] ? "played" : "to play"})
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function Practice({ plan, kit, screen, walk }: { plan: PracticePlan; kit: SandboxKit; screen: DemoScreen; walk?: Walk }) {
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
  // The last press inside the picture (a player row, a round icon), with the task that waited then: a press only counts
  // for that task, so the press that finishes one task never also finishes the next.
  const [press, setPress] = useState<Press>(null);
  const progress = useProgress(plan, game, picked, first, press, !walk);
  // The frame from this round's own moment: its stage, your health and level, the other players at the same point.
  const framed = useMemo(() => (plan.mode === "play" && plan.setup ? framePractice(screen, plan.setup.level, plan.frame) : screen), [plan, screen]);
  // End the round: the coach's reply for the state then. Any change after it (or Start over) puts the button back.
  const [ended, setEnded] = useState<{ at: SandboxState; reply: Reply } | null>(null);
  const reply = ended && ended.at === game ? ended.reply : null;
  const endRound = plan.judge
    ? () => {
        if (!game || !first) return;
        setEnded({ at: game, reply: endRoundReply(plan, game, first) });
        walk?.onAnswered();
      }
    : null;
  const taskDone = progress.allDone;
  const onAnswered = walk?.onAnswered;
  useEffect(() => {
    if (taskDone) onAnswered?.();
  }, [taskDone, onAnswered]);
  const moment = walk ? { walk, reply, endRound, framed, game } : null;

  function onState(state: SandboxState) {
    setGame(state);
    // A fresh round (first render or Start over) has no event and zero counts.
    if (!state.event || state.event.text.startsWith("Started over")) setFirst(state);
    else setFirst((f) => f ?? state);
  }

  return (
    // The coach sits above the picture (the picture needs the full width) and stays in view while you play on wide
    // screens; on narrower ones, where it scrolls away, a short copy rides under the picture (CoachStrip).
    <div className="space-y-5">
      <Coach plan={plan} progress={progress} presses={presses} onCues={onCues} moment={moment} />
      {/* While a "press the part" task waits, every part of the picture shows its own outline (GameScreen `asking`), the same for all, so none gives the answer away. */}
      <div className="min-w-0" onClick={plan.mode === "look" ? (event) => setPress({ task: progress.current, at: picturePress(event.target, event.clientX, framed.rounds) }) : undefined}>
        {cues.explore && (
          <p className="m-0 mb-3 text-small font-bold text-ink-muted">
            Every part of the picture can be pressed, and so can the buttons above it.
          </p>
        )}
        <GameScreen
          screen={framed}
          enemySide={plan.enemySide}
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
          coach={<CoachStrip plan={plan} progress={progress} presses={presses} moment={moment} />}
        />
      </div>
      {/* Quiet, just above the step's own Next button. */}
      {!cues.done && !walk && <p className="m-0 text-right text-small text-ink-muted">You can press Next at any time.</p>}
    </div>
  );
}

/**
 * Which player row, or which round icon of the stage tracker, a press in the look-around picture landed on. The
 * rows carry their player's name (`data-player`, components/game/PlayerList); the round icons are small, so a press
 * anywhere across their row counts for the icon nearest it.
 */
function picturePress(target: EventTarget, x: number, rounds: StageRound[]): PicturePress {
  const el = target instanceof Element ? target : null;
  const part = el?.closest<HTMLElement>("[data-part]");
  const at: PicturePress = { part: (part?.dataset.part as ScreenAreaId | undefined) ?? null };
  const row = el?.closest<HTMLElement>("[data-player]");
  if (row?.dataset.player) at.player = row.dataset.player;
  if (part && at.part === "stage") {
    const icons = [...part.querySelectorAll<HTMLElement>('[aria-hidden="true"]')].find(
      (box) => box.children.length === rounds.length && [...box.children].every((c) => c instanceof SVGElement),
    );
    // Only a press across the row of icons (with a little room at its ends) names a round, not one on the label or the clock.
    const row = icons?.getBoundingClientRect();
    if (icons && row && x >= row.left - 6 && x <= row.right + 6) {
      const centers = [...icons.children].map((c) => {
        const r = c.getBoundingClientRect();
        return Math.abs(r.left + r.width / 2 - x);
      });
      at.round = rounds[centers.indexOf(Math.min(...centers))]?.name;
    }
  }
  return at;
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
  press: Press,
): boolean[] {
  const next = [...prev];
  if (plan.checklist) {
    plan.tasks.forEach((task, i) => {
      const now = task.done(game, picked, first, pressFor(press, i));
      next[i] = task.live ? now : prev[i] || now;
    });
  } else {
    let i = next.findIndex((t) => !t);
    while (i >= 0 && i < plan.tasks.length && plan.tasks[i].done(game, picked, first, pressFor(press, i))) {
      next[i] = true;
      i++;
    }
  }
  return next.every((t, i) => t === prev[i]) ? prev : next;
}

/** A press inside the picture and the task that waited when it was made. */
type Press = { task: number; at: PicturePress } | null;
/** The press for task `i`: only one made while that task waited. */
const pressFor = (press: Press, i: number) => (press && press.task === i ? press.at : null);

/** Where the tasks stand: worked out once, read by the coach and by its short copy under the picture. */
type Progress = {
  ticked: boolean[];
  total: number;
  allDone: boolean;
  /** The task waiting now (the first unticked one), or -1. */
  current: number;
  task: PracticeTask | null;
  /** The task just done, whose praise shows (one at a time only), or -1. */
  lastDone: number;
  /** Each task's confirmation for the round as it stands (`praiseFor`, else `praise`). */
  praises: string[];
  /** A press on another part while a "press this part" task waits: that part's name. */
  missed: string | null;
  /** Why the moment does not count yet (the task's `notQuite`), or null. */
  notQuite: string | null;
};

/** A walk's moment as the coach and its strip need it (null outside a walk). */
type MomentView = { walk: Walk; reply: Reply | null; endRound: (() => void) | null; framed: DemoScreen; game: SandboxState | null } | null;

function useProgress(
  plan: PracticePlan,
  game: SandboxState | null,
  picked: ScreenAreaId | null,
  first: SandboxState | null,
  press: Press,
  /** False inside a walk: the walk lights the step's Next once it is over, not each moment. */
  readies = true,
): Progress {
  const setReady = useStepReady();
  const total = plan.tasks.length;
  // Tasks once done stay done (except checklist items marked live).
  const [ticked, setTicked] = useState<boolean[]>(() => plan.tasks.map(() => false));
  // Worked out while rendering (React's "adjust state on change" pattern), so no extra pass.
  const advanced = advance(plan, ticked, game, picked, first, press);
  if (advanced !== ticked) setTicked(advanced);

  const setStarted = useStepStarted();
  const doneCount = advanced.filter(Boolean).length;
  const allDone = doneCount === total;
  const anyDone = doneCount > 0;
  useEffect(() => {
    if (readies) setReady(allDone);
  }, [allDone, setReady, readies]);
  useEffect(() => {
    if (readies && anyDone) setStarted(true);
  }, [anyDone, setStarted, readies]);

  const current = plan.checklist ? advanced.findIndex((t) => !t) : doneCount;
  const task = current >= 0 && current < total ? plan.tasks[current] : null;
  const missed = task?.target && picked && picked !== task.target ? SCREEN_AREAS[picked].name : null;
  const notQuite = task && !plan.checklist ? (task.notQuite?.(game, picked, first, pressFor(press, current)) ?? null) : null;
  const praises = plan.tasks.map((t) => t.praiseFor?.(game) ?? t.praise);
  return { ticked: advanced, total, allDone, current, task, lastDone: plan.checklist ? -1 : doneCount - 1, praises, missed, notQuite };
}

/** "Not that one: that's the shop." for a press on the wrong part. */
function missedLine(missed: string) {
  return `that's ${/^(your|the) /i.test(missed) ? missed.toLowerCase() : `the ${missed.toLowerCase()}`}. Try again.`;
}

function Coach({
  plan,
  progress,
  presses,
  onCues,
  moment,
}: {
  plan: PracticePlan;
  progress: Progress;
  presses: number;
  /** Tells the picture whether a "press this part" task is waiting (so it can look pressable), and whether its part buttons show. */
  onCues: (cues: Cues) => void;
  moment: MomentView;
}) {
  const stepNext = useStepNext();
  const { ticked, total, allDone, current, task, lastDone, praises, missed, notQuite } = progress;
  const [hintFor, setHintFor] = useState<number | null>(null);

  const asking = Boolean(task?.target);
  const explore = showsPartRow(plan, task, hintFor === current);
  const hint = hintFor === current && task?.target ? task.target : null;
  useEffect(() => {
    onCues({ asking, explore, done: allDone, hint });
  }, [asking, explore, allDone, hint, onCues]);

  if (moment) {
    const { walk, reply } = moment;
    const waiting = !reply && !allDone;
    return (
      <aside
        aria-label="Coach"
        className="rounded-card bg-surface p-5 shadow-card lg:sticky lg:top-2 lg:z-30 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-x-8 lg:shadow-lift"
      >
        <div className="min-w-0">
          <MomentHead moment={moment} plan={plan} />
          <div aria-live="polite" className="mt-3">
            {reply ? (
              <ReplyLines key={`${reply.well}|${reply.notQuite}`} reply={reply} />
            ) : allDone ? (
              <DoneLine key="done" text={praises[total - 1]} />
            ) : (
              <>
                {lastDone >= 0 && <DoneLine key={lastDone} text={praises[lastDone]} />}
                {task && (
                  <div key={current} className={`animate-rise ${lastDone >= 0 ? "mt-3" : ""}`}>
                    {total > 1 && (
                      <p className="mb-1 text-small font-bold text-ink-muted">
                        Task {current + 1} of {total}
                      </p>
                    )}
                    <p className="text-xl leading-snug font-extrabold">{task.instruction}</p>
                    {task.why && <p className="mt-2 text-body text-ink-muted">{task.why}</p>}
                    {missed ? <MissLine key={presses} lead="Not that one: " text={missedLine(missed)} /> : notQuite && <MissLine key={notQuite} lead="Not quite. " text={notQuite} />}
                  </div>
                )}
              </>
            )}
          </div>
          <MomentActions moment={moment} waiting={waiting} />
        </div>
        <div>
          {task && waiting && (
            <div className="mt-4 lg:mt-0">
              <button
                type="button"
                aria-expanded={hintFor === current}
                onClick={() => setHintFor(hintFor === current ? null : current)}
                className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-control bg-transparent px-3 text-body font-bold text-primary hover:bg-raised"
              >
                <QuestionIcon size={18} />
                {hintFor === current ? "Hide the hint" : "Show me how"}
              </button>
              <Collapse open={hintFor === current} className="pt-1">
                <p className="m-0 rounded-control bg-sunken px-3 py-2.5 text-body">{task.hint}</p>
              </Collapse>
            </div>
          )}
          <MomentStepper moments={walk.moments} index={walk.index} answered={walk.answered} go={walk.go} />
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Coach"
      className="rounded-card bg-surface p-5 shadow-card lg:sticky lg:top-2 lg:z-30 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-x-8 lg:shadow-lift"
    >
      <div className="min-w-0">
      {/* The step's tab already says "Try it"; free play is a different way of working, so it says so. */}
      {plan.checklist && <p className="mb-3 text-small font-bold tracking-wide text-ink-muted uppercase">Free play</p>}

      {/* Spoken when a task is done or the next one appears. */}
      <div aria-live="polite">
        {allDone ? (
          <div className="animate-pop">
            <p className="flex items-center gap-2 text-h2 text-correct">
              <CheckIcon size={26} />
              You did it
            </p>
            <p className="mt-2 text-body text-ink">
              {plan.checklist ? "Every item on the list is done." : praises[total - 1]} Press Next for a quick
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
              <p key={lastDone} className="mb-4 flex animate-rise gap-2 rounded-control bg-correct-tint px-3 py-2.5 text-body">
                <CheckIcon size={20} className="mt-0.5 shrink-0 text-correct" />
                <span>
                  <strong className="font-bold text-correct">Done. </strong>
                  {praises[lastDone]}
                </span>
              </p>
            )}
            {task && !plan.checklist && (
              <div key={current} className="animate-rise">
                {total > 1 && (
                  <p className="mb-1 text-small font-bold text-ink-muted">
                    Task {current + 1} of {total}
                  </p>
                )}
                <p className="text-xl leading-snug font-extrabold">{task.instruction}</p>
                {task.why && <p className="mt-2 text-body text-ink-muted">{task.why}</p>}
                {missed ? (
                  <p key={presses} className="mt-3 flex animate-pop gap-2 rounded-control bg-retry-tint px-3 py-2.5 text-body">
                    <RetryIcon size={20} className="mt-0.5 shrink-0 text-retry" />
                    <span>
                      <strong className="font-bold text-retry">Not that one: </strong>
                      {missedLine(missed)}
                    </span>
                  </p>
                ) : (
                  notQuite && (
                    <p key={notQuite} className="mt-3 flex animate-pop gap-2 rounded-control bg-retry-tint px-3 py-2.5 text-body">
                      <RetryIcon size={20} className="mt-0.5 shrink-0 text-retry" />
                      <span>
                        <strong className="font-bold text-retry">Not quite. </strong>
                        {notQuite}
                      </span>
                    </p>
                  )
                )}
              </div>
            )}
          </>
        )}
      </div>

      {plan.checklist && (
        <ul className={`m-0 list-none space-y-2 p-0 ${allDone ? "mt-4" : ""}`}>
          {plan.tasks.map((t, i) => (
            <li key={t.instruction} className="flex items-start gap-2.5 text-body">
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
            className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-control bg-transparent px-3 text-body font-bold text-primary hover:bg-raised"
          >
            <QuestionIcon size={18} />
            {hintFor === current ? "Hide the hint" : "Show me how"}
          </button>
          <Collapse open={hintFor === current} className="pt-1">
            <p className="m-0 rounded-control bg-sunken px-3 py-2.5 text-body">{task.hint}</p>
          </Collapse>
        </div>
      )}

      {!plan.checklist && total > 1 && (
        <ol aria-label="Tasks" className="m-0 mt-4 flex list-none gap-1.5 p-0">
          {plan.tasks.map((t, i) => (
            <li
              key={t.instruction}
              className={`h-1.5 flex-1 rounded-full ${ticked[i] ? "bg-correct" : i === current ? "bg-accent" : "bg-sunken"}`}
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

/**
 * The coach in short, in the frame under the picture, below `lg`: there the coach sits above a tall stacked
 * picture and scrolls away while you play, so this keeps the latest reply and the task now beside the shop, and
 * "You did it" with Next at the end. Only a copy: the coach's own live region speaks every change once, so this
 * text is hidden from screen readers (its Next button is not). Wide screens keep the coach in view and skip it.
 * When a new reply comes while the strip is partly off screen, the page scrolls just enough to show it.
 */
function CoachStrip({ plan, progress, presses, moment }: { plan: PracticePlan; progress: Progress; presses: number; moment: MomentView }) {
  const stepNext = useStepNext();
  const { ticked, total, allDone, current, task, lastDone, praises, missed, notQuite } = progress;
  const box = useRef<HTMLDivElement>(null);
  const answer = moment?.reply ? `|${moment.reply.well}|${moment.reply.notQuite}` : "";
  const said = (allDone ? "done" : `${current}|${lastDone}|${missed ? presses : ""}|${notQuite ?? ""}`) + answer;
  const lastSaid = useRef(said);
  useEffect(() => {
    if (lastSaid.current === said) return;
    lastSaid.current = said;
    // Measured two frames on, once the coach above has grown or shrunk with the same change.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        // The frame's band around the strip: the strip itself may still be mid pop (scaled).
        const el = box.current?.parentElement;
        // Hidden (wide screens): nothing to do.
        if (!el || el.offsetParent === null) return;
        const { top, bottom } = el.getBoundingClientRect();
        if (top < 0 || bottom > window.innerHeight) el.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [said]);

  if (moment) {
    const { walk, reply } = moment;
    const waiting = !reply && !allDone;
    const line = missed
      ? { lead: "Not that one: ", text: missedLine(missed), key: `m-${presses}` }
      : notQuite
        ? { lead: "Not quite. ", text: notQuite, key: `n-${notQuite}` }
        : null;
    return (
      <div ref={box} className="space-y-2">
        {/* A copy of the coach above (which speaks every change once); the buttons below are real. */}
        <div aria-hidden="true" className="space-y-2">
          <p className="m-0 px-1 text-small font-bold text-ink-muted">
            Moment {walk.index + 1} of {walk.moments.length}: {walk.moments[walk.index].title}
          </p>
          {reply ? (
            <ReplyLines key={`${reply.well}|${reply.notQuite}`} reply={reply} compact />
          ) : allDone ? (
            <DoneLine key="done" text={praises[total - 1]} compact />
          ) : (
            <>
              {line ? <MissLine key={line.key} lead={line.lead} text={line.text} compact /> : lastDone >= 0 && <DoneLine key={lastDone} text={praises[lastDone]} compact />}
              {task && (
                <p key={current} className="m-0 animate-rise px-1 text-body leading-snug">
                  {total > 1 && <span className="mr-1.5 text-small font-bold text-ink-muted">Task {current + 1} of {total}:</span>}
                  <strong className="font-extrabold">{task.instruction}</strong>
                </p>
              )}
            </>
          )}
        </div>
        <MomentActions moment={moment} waiting={waiting} compact />
        <MomentStepper moments={walk.moments} index={walk.index} answered={walk.answered} go={walk.go} />
      </div>
    );
  }

  if (allDone) {
    return (
      <div ref={box} className="flex animate-pop flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p aria-hidden="true" className="m-0 flex items-center gap-2 text-xl font-extrabold text-correct">
          <CheckIcon size={22} />
          You did it
        </p>
        {stepNext && (
          <Button variant="advance" onClick={stepNext.go} className="max-sm:w-full">
            Next: {stepNext.label}
            <ArrowRightIcon />
          </Button>
        )}
      </div>
    );
  }

  // The newest reply: a miss or a "not quite" for the task waiting, else the praise for the one just done.
  const reply = missed
    ? { key: `missed-${presses}`, tone: "no" as const, lead: "Not that one: ", text: missedLine(missed) }
    : notQuite
      ? { key: `nq-${notQuite}`, tone: "no" as const, lead: "Not quite. ", text: notQuite }
      : lastDone >= 0
        ? { key: `done-${lastDone}`, tone: "ok" as const, lead: "Done. ", text: praises[lastDone] }
        : null;
  const left = ticked.filter((t) => !t).length;

  return (
    <div ref={box} aria-hidden="true" className="space-y-2">
      {reply && (
        <p
          key={reply.key}
          className={`m-0 flex animate-rise gap-2 rounded-control px-2.5 py-2 text-small leading-snug ${reply.tone === "ok" ? "bg-correct-tint" : "bg-retry-tint"}`}
        >
          {reply.tone === "ok" ? (
            <CheckIcon size={18} className="shrink-0 text-correct" />
          ) : (
            <RetryIcon size={18} className="shrink-0 text-retry" />
          )}
          <span>
            <strong className={`font-bold ${reply.tone === "ok" ? "text-correct" : "text-retry"}`}>{reply.lead}</strong>
            {reply.text}
          </span>
        </p>
      )}
      {task && (
        <p key={current} className="m-0 animate-rise px-1 text-body leading-snug">
          <span className="mr-1.5 text-small font-bold text-ink-muted">
            {plan.checklist ? `To do (${left} left):` : total > 1 ? `Task ${current + 1} of ${total}:` : "Your task:"}
          </span>
          <strong className="font-extrabold">{task.instruction}</strong>
        </p>
      )}
    </div>
  );
}

/** The moment's heading in the coach: the practice-round label, where it is in the walk, its title and its facts (stage, health, gold, level). */
function MomentHead({ moment, plan }: { moment: NonNullable<MomentView>; plan: PracticePlan }) {
  const { walk, framed, game } = moment;
  const m = walk.moments[walk.index];
  const health = framed.players.find((p) => p.you)?.health;
  const gold = game?.gold ?? plan.setup?.gold ?? 0;
  const level = game?.level ?? plan.setup?.level ?? 0;
  return (
    <div>
      <p className="m-0 text-small font-bold tracking-wide text-ink-muted uppercase">Practice round on made-up moments</p>
      <p className="mt-1 mb-0 text-small font-bold text-ink-muted">
        Moment {walk.index + 1} of {walk.moments.length} · {m.recalls}
      </p>
      <h3 className="mt-0.5 text-h2">{m.title}</h3>
      <p className="m-0 mt-1 text-body text-ink-muted tabular">
        Round {framed.stage} · {health} health · {gold} gold · level {level}
      </p>
    </div>
  );
}

/** The reply to End the round: what went well first, then "Not quite" with the reason. */
function ReplyLines({ reply, compact = false }: { reply: Reply; compact?: boolean }) {
  const box = compact ? "px-2.5 py-2 text-small leading-snug" : "px-3 py-2.5 text-body";
  const size = compact ? 18 : 20;
  return (
    <div className="animate-rise space-y-2">
      <p className={`m-0 flex gap-2 rounded-control bg-correct-tint ${box}`}>
        <CheckIcon size={size} className="mt-0.5 shrink-0 text-correct" />
        <span>{reply.well}</span>
      </p>
      {reply.notQuite && (
        <p className={`m-0 flex gap-2 rounded-control bg-retry-tint ${box}`}>
          <RetryIcon size={size} className="mt-0.5 shrink-0 text-retry" />
          <span>
            <strong className="font-bold text-retry">Not quite. </strong>
            {reply.notQuite}
          </span>
        </p>
      )}
    </div>
  );
}

function DoneLine({ text, compact = false }: { text: string; compact?: boolean }) {
  return (
    <p className={`m-0 flex animate-rise gap-2 rounded-control bg-correct-tint ${compact ? "px-2.5 py-2 text-small leading-snug" : "px-3 py-2.5 text-body"}`}>
      <CheckIcon size={compact ? 18 : 20} className="mt-0.5 shrink-0 text-correct" />
      <span>
        <strong className="font-bold text-correct">Done. </strong>
        {text}
      </span>
    </p>
  );
}

function MissLine({ lead, text, compact = false }: { lead: string; text: string; compact?: boolean }) {
  return (
    <p className={`m-0 flex animate-pop gap-2 rounded-control bg-retry-tint ${compact ? "px-2.5 py-2 text-small leading-snug" : "mt-3 px-3 py-2.5 text-body"}`}>
      <RetryIcon size={compact ? 18 : 20} className="mt-0.5 shrink-0 text-retry" />
      <span>
        <strong className="font-bold text-retry">{lead}</strong>
        {text}
      </span>
    </p>
  );
}

/**
 * The moment's buttons, the site's own, outside the picture: End the round while a choice waits, then Try this
 * moment again, the twist when the moment has one, and Next moment (always there: nothing blocks).
 */
function MomentActions({ moment, waiting, compact = false }: { moment: NonNullable<MomentView>; waiting: boolean; compact?: boolean }) {
  const { walk, endRound } = moment;
  const last = walk.index === walk.moments.length - 1;
  const grow = compact ? "max-sm:grow" : "";
  return (
    <div className={`flex flex-wrap gap-2 ${compact ? "" : "mt-4"}`}>
      {waiting && endRound && (
        <Button variant="primary" onClick={endRound} className={grow}>
          End the round
        </Button>
      )}
      {!waiting && (
        <Button variant="secondary" onClick={walk.retry} className={grow}>
          <RetryIcon size={18} />
          Try this moment again
        </Button>
      )}
      {!waiting && walk.twist && (
        <Button variant="secondary" onClick={walk.onTwist} className={grow}>
          {walk.twist}
        </Button>
      )}
      <Button variant={waiting ? "quiet" : "advance"} onClick={() => walk.go(walk.index + 1)} className={grow}>
        {last ? "Finish the game" : "Next moment"}
        <ArrowRightIcon />
      </Button>
    </div>
  );
}

"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import type { SceneFacts, SceneView } from "@/lib/lessons/scenario-scene";
import { orderedOptions } from "@/lib/lessons/option-order";
import type { LessonScenario } from "@/lib/lessons/scenarios";
import { ArrowRightIcon, CheckIcon, CoinIcon, RetryIcon } from "./icons";
import { ScenarioScene } from "./ScenarioScene";

type ScenarioWalkProps = {
  scenarios: LessonScenario[];
  /** Each situation's picture and facts, worked out on the server (lib/lessons/scenario-scene). */
  views: { scene: SceneView | null; facts: SceneFacts }[];
  /** Each situation's walkthrough figure (components/lesson/figures/CardFigure), or null. */
  figures: (ReactNode | null)[];
};

/** Per situation: the option picked (locked once picked) and whether the walkthrough is open. */
type Progress = { picked: string | null; open: boolean };

const BAND_WORDS = { high: "high", medium: "medium", low: "low" } as const;

/**
 * The Advanced lessons' worked situations (lib/lessons/scenarios), one at a
 * time from a row of tabs. Each shows the moment's numbers in the site's own
 * fact tiles, the board as a picture of the game, the moment in words and a
 * question. The player may pick a move first, which locks in and opens the
 * walkthrough with a verdict ("Not quite" for a weaker move); the walkthrough
 * is never gated, so "Show the walkthrough" opens it without a pick. The
 * walkthrough says what matters, every option with its risk, why the best one
 * wins here, how the answer changes when the moment does, and when the usual
 * rule bends. Tabs follow the arrow-key pattern; nothing moves under reduced
 * motion (the rise animation is switched off there globally).
 */
export function ScenarioWalk({ scenarios, views, figures }: ScenarioWalkProps) {
  const baseId = useId();
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState<Progress[]>(() => scenarios.map(() => ({ picked: null, open: false })));
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const walkRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const topRef = useRef<HTMLDivElement | null>(null);

  const update = (i: number, patch: Partial<Progress>) => setProgress((prev) => prev.map((p, n) => (n === i ? { ...p, ...patch } : p)));

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    const last = scenarios.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowRight") next = i === last ? 0 : i + 1;
    if (event.key === "ArrowLeft") next = i === 0 ? last : i - 1;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = last;
    if (next === null) return;
    event.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  }

  function openWalk(i: number) {
    update(i, { open: true });
    requestAnimationFrame(() => walkRefs.current[i]?.focus());
  }

  function goTo(i: number) {
    setActive(i);
    requestAnimationFrame(() => {
      const top = topRef.current;
      if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
      tabRefs.current[i]?.focus({ preventScroll: true });
    });
  }

  return (
    <div ref={topRef} className="scroll-mt-4">
      <div role="tablist" aria-label="Situations in this lesson" className="flex flex-col gap-1 rounded-card bg-sunken p-1.5 sm:flex-row">
        {scenarios.map((s, i) => {
          const selected = i === active;
          const done = progress[i].open;
          return (
            <button
              key={s.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${i}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${i}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(i)}
              onKeyDown={(event) => onTabKey(event, i)}
              className={`flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-left text-base leading-tight font-bold transition-colors duration-150 ${
                selected ? "bg-raised text-ink shadow-lift" : "bg-transparent text-ink-muted hover:bg-surface hover:text-ink"
              }`}
            >
              <span aria-hidden="true" className={`font-display text-xl leading-none ${selected ? "text-accent" : ""}`}>
                {i + 1}
              </span>
              <span className="min-w-0">{s.title}</span>
              {done && (
                <span aria-hidden="true" className="ml-auto flex size-5 shrink-0 items-center justify-center rounded-full bg-correct text-correct-tint">
                  <CheckIcon size={12} />
                </span>
              )}
              {done && <span className="sr-only">, walked through</span>}
            </button>
          );
        })}
      </div>

      {scenarios.map((s, i) => (
        <div
          key={s.id}
          role="tabpanel"
          id={`${baseId}-panel-${i}`}
          aria-labelledby={`${baseId}-tab-${i}`}
          hidden={i !== active}
          className="pt-5"
        >
          {i === active && (
            <Situation
              scenario={s}
              view={views[i]}
              figure={figures[i] ?? null}
              progress={progress[i]}
              onPick={(id) => update(i, { picked: id, open: true })}
              onOpen={() => openWalk(i)}
              walkRef={(el) => {
                walkRefs.current[i] = el;
              }}
              number={i + 1}
              total={scenarios.length}
              next={i < scenarios.length - 1 ? { title: scenarios[i + 1].title, go: () => goTo(i + 1) } : null}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function Situation({
  scenario: s,
  view,
  figure,
  progress,
  onPick,
  onOpen,
  walkRef,
  number,
  total,
  next,
}: {
  scenario: LessonScenario;
  view: { scene: SceneView | null; facts: SceneFacts };
  figure: ReactNode | null;
  progress: Progress;
  onPick: (id: string) => void;
  onOpen: () => void;
  walkRef: (el: HTMLHeadingElement | null) => void;
  number: number;
  total: number;
  next: { title: string; go: () => void } | null;
}) {
  const baseId = useId();
  const { facts } = view;
  const best = s.options.find((o) => o.id === s.bestOptionId)!;
  const picked = progress.picked ? s.options.find((o) => o.id === progress.picked) : undefined;
  const right = picked?.id === s.bestOptionId;
  // Shuffled, seeded from the situation, so the best move is not always in the same place (same order on server and client).
  const options = orderedOptions({ question: `${s.id} ${s.question}`, options: s.options }).map((o) => s.options.find((x) => x.id === o.id)!);

  return (
    <article aria-labelledby={`${baseId}-title`} className="animate-rise">
      <p className="text-sm font-bold text-ink-muted">
        Situation {number} of {total}
      </p>
      <h3 id={`${baseId}-title`} className="mt-0.5 text-2xl leading-tight">
        {s.title}
      </h3>

      {/* Phones read facts, the moment and the question first, then the picture; wide screens put the picture under the facts on the left. */}
      <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-3">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <Facts facts={facts} />
        </div>

        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <p className="max-w-prose text-lg leading-normal">{s.setup.join(" ")}</p>
          <fieldset className="m-0 mt-5 min-w-0 border-0 p-0">
            <legend className="mb-3 p-0 text-xl leading-tight font-extrabold">{s.question}</legend>
            <div className="grid gap-2.5">
              {options.map((o) => {
                const isPicked = picked?.id === o.id;
                const isBest = Boolean(picked) && o.id === s.bestOptionId;
                let look = "border-transparent bg-surface shadow-card hover:-translate-y-0.5 hover:bg-raised cursor-pointer";
                if (picked) look = "border-transparent bg-surface opacity-60 cursor-default";
                if (isPicked && !isBest) look = "border-retry/70 bg-retry-tint cursor-default";
                if (isBest) look = "border-correct bg-correct-tint cursor-default";
                return (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={isPicked}
                    aria-disabled={picked ? true : undefined}
                    onClick={() => {
                      // Locked once picked; the buttons stay focusable so keyboard focus is never dropped.
                      if (!picked) onPick(o.id);
                    }}
                    className={`flex min-h-14 w-full items-center gap-3 rounded-card border-2 px-4 py-2.5 text-left text-lg leading-snug font-bold transition-[translate,background-color,border-color] duration-150 ease-snap ${look}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${
                        isBest ? "border-correct bg-correct text-correct-tint" : isPicked ? "border-retry text-retry" : "border-line-strong bg-sunken"
                      }`}
                    >
                      {isBest && <CheckIcon size={15} />}
                      {isPicked && !isBest && <RetryIcon size={13} />}
                    </span>
                    <span className="flex-1">{o.text}</span>
                    {isPicked && <span className="shrink-0 rounded-full bg-paper px-2.5 py-0.5 text-sm font-bold text-ink-muted">Your pick</span>}
                    {isBest && !isPicked && <span className="shrink-0 rounded-full bg-paper px-2.5 py-0.5 text-sm font-bold text-correct">Best here</span>}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <p aria-live="polite" className="sr-only">
            {picked ? (right ? `Best move here: ${best.text}.` : `Not quite. The best move here is: ${best.text}.`) : ""}
          </p>
          {picked && (
            <div className={`mt-4 flex animate-rise items-start gap-3 rounded-control px-4 py-3 ${right ? "bg-correct-tint" : "bg-retry-tint"}`}>
              <span
                aria-hidden="true"
                className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${right ? "bg-correct text-correct-tint" : "bg-paper text-retry"}`}
              >
                {right ? <CheckIcon size={16} /> : <RetryIcon size={15} />}
              </span>
              <p className="leading-snug">
                <strong className={`block text-lg ${right ? "text-correct" : "text-retry"}`}>{right ? "That's the move" : "Not quite"}</strong>
                {right ? "The walkthrough below shows why it wins here." : "A stronger move is marked Best here. The walkthrough below shows why."}
              </p>
            </div>
          )}
          {!progress.open && (
            <p className="mt-4">
              <button
                type="button"
                onClick={onOpen}
                className="inline-flex min-h-12 cursor-pointer items-center rounded-control bg-transparent px-1 text-base font-bold text-primary underline underline-offset-4 hover:text-ink"
              >
                Show the walkthrough without picking
              </button>
            </p>
          )}
        </div>

        {view.scene && (
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            <ScenarioScene view={view.scene} />
          </div>
        )}
      </div>

      {progress.open && (
        <section aria-labelledby={`${baseId}-walk`} className="mt-8 animate-rise border-t border-line pt-6">
          <h4 ref={walkRef} id={`${baseId}-walk`} tabIndex={-1} className="font-display text-2xl font-normal tracking-normal text-accent outline-none sm:text-3xl">
            The walkthrough
          </h4>
          <div className="mt-4 grid gap-4 lg:grid-cols-2 lg:gap-6">
            <Panel title="What matters here" accent="text-sky">
              <ul className="m-0 grid list-none gap-2 p-0">
                {s.matters.map((line) => (
                  <li key={line} className="flex gap-2.5 text-lg leading-normal">
                    <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-sky" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel title="Your options and their risks" accent="text-sky">
              <ul className="m-0 grid list-none gap-3 p-0">
                {options.map((o) => (
                  <li key={o.id} className={`rounded-control px-3 py-2.5 ${o.id === s.bestOptionId ? "bg-correct-tint" : "bg-sunken"}`}>
                    <p className="flex flex-wrap items-baseline gap-x-2 text-lg leading-snug font-bold">
                      {o.text}
                      {o.id === s.bestOptionId && <span className="text-sm text-correct">Best here</span>}
                      {o.id === picked?.id && o.id !== s.bestOptionId && <span className="text-sm text-ink-muted">Your pick</span>}
                    </p>
                    <p className="mt-0.5 text-base leading-normal text-ink-muted">{o.risk}</p>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel title="Why it wins here" accent="text-correct" wide={!figure}>
              <div className={figure ? undefined : "max-w-prose"}>
                <p className="text-lg leading-normal">{s.why.join(" ")}</p>
              </div>
            </Panel>
            {figure && <div className="min-w-0 self-start">{figure}</div>}
            <Panel title="If the moment were different" accent="text-accent" wide>
              <dl className="m-0 grid sm:grid-cols-[fit-content(14rem)_minmax(0,1fr)] sm:gap-x-6">
                {s.changes.map((c) => (
                  <div key={c.if} className="grid border-t border-line py-2.5 first:border-t-0 first:pt-0 last:pb-0 sm:col-span-2 sm:grid-cols-subgrid">
                    <dt className="text-lg leading-snug font-bold text-accent">{c.if}</dt>
                    <dd className="m-0 text-lg leading-normal">{c.then}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
            {s.exception && (
              <Panel title="When the usual rule bends" accent="text-retry" wide>
                <p className="max-w-prose text-lg leading-normal">{s.exception}</p>
              </Panel>
            )}
          </div>
          {next && (
            <div className="mt-6">
              <Button variant="secondary" onClick={next.go}>
                Next situation: {next.title}
                <ArrowRightIcon size={18} />
              </Button>
            </div>
          )}
        </section>
      )}
    </article>
  );
}

/** The moment's numbers as the site's own fact tiles (not a picture of the game). */
function Facts({ facts }: { facts: SceneFacts }) {
  const tiles: { label: string; value: ReactNode; sub?: string }[] = [
    { label: "Stage", value: facts.stage },
    { label: "Health", value: facts.health, sub: BAND_WORDS[facts.band] },
    {
      label: "Gold",
      value: (
        <span className="inline-flex items-center gap-1">
          <CoinIcon size={15} className="text-accent" />
          {facts.gold}
        </span>
      ),
      sub: `+${facts.interest} interest`,
    },
    { label: "Level", value: facts.level, sub: facts.xp ? `${facts.xp.have}/${facts.xp.need} xp` : "top level" },
    ...(facts.streak
      ? [
          facts.streak.kind === "mixed"
            ? { label: "Results", value: "Mixed", sub: "no streak" }
            : { label: "Streak", value: facts.streak.kind === "win" ? "Win" : "Loss", sub: `${facts.streak.length} in a row` },
        ]
      : []),
  ];
  return (
    <dl className="m-0 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
      {tiles.map((t) => (
        <div key={t.label} className="min-w-0 rounded-control bg-surface px-2.5 py-2 shadow-card">
          <dt className="text-xs font-bold tracking-wide text-ink-muted uppercase">{t.label}</dt>
          <dd className="m-0 mt-0.5 text-xl leading-tight font-extrabold tabular">{t.value}</dd>
          {t.sub && <dd className="m-0 text-sm leading-tight text-ink-muted">{t.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}

function Panel({ title, accent, wide = false, children }: { title: string; accent: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`min-w-0 rounded-card bg-surface p-4 shadow-card sm:p-5 ${wide ? "lg:col-span-2" : ""}`}>
      <h5 className={`mb-2.5 text-lg leading-tight font-extrabold ${accent}`}>{title}</h5>
      {children}
    </div>
  );
}

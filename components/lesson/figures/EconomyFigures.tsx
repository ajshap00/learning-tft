"use client";

import { GoldTab, LevelBox, OddsStrip } from "@/components/game/ShopPanel";
import { TeamSizeMark } from "@/components/game/TeamSizeMark";
import { COST_FILL } from "@/components/game/UnitPortrait";
import { CoinIcon } from "@/components/lesson/icons";
import rules from "@/data/rules.json";
import type { FigureView } from "@/lib/lessons/figure-resolve";
import { FigureFrame, Tag } from "./parts";

type View<K extends FigureView["kind"]> = Extract<FigureView, { kind: K }>;

/** Made-up gold on the streak picture's gold tab (the picture is labelled "example numbers"). */
const EXAMPLE_GOLD = 30;

/** Gold: the interest steps lit for the gold held, one round's income line by line, or saved gold growing round by round. */
export function GoldFigure({ view }: { view: View<"gold"> }) {
  if (view.show === "interest") {
    return (
      <div className="flex flex-col items-center gap-3">
        <div className="flex items-end gap-3">
          <GoldTab gold={view.gold} />
          <span className="mb-1 font-display text-lg leading-none text-accent">+{view.interest}</span>
        </div>
        <ol className="m-0 grid w-full max-w-sm list-none grid-cols-5 gap-1 p-0">
          {view.steps.map((step) => (
            <li
              key={step.at}
              className={`flex flex-col items-center rounded-game-sm px-1 py-1.5 text-center text-xs leading-tight font-bold ${
                step.lit ? "bg-accent text-on-accent" : "game-well text-ink-muted shadow-game-well"
              }`}
            >
              <span className="tabular">{step.at} gold</span>
              <span className="text-small tabular">+{rules.interestPerStep}</span>
            </li>
          ))}
        </ol>
        <Tag>Interest: +{rules.interestPerStep} per {rules.interestPerGold} gold held</Tag>
      </div>
    );
  }
  if (view.show === "income") {
    return (
      <div className="mx-auto max-w-xs">
        <ul className="m-0 list-none divide-y divide-ink/10 p-0">
          {view.rows.map((row) => (
            <li key={row.word} className="flex items-center justify-between gap-3 py-1.5 text-small">
              <span className="text-ink">{row.word}</span>
              <span className="flex items-center gap-1 font-extrabold text-accent tabular">
                +{row.gold}
                <CoinIcon size={13} />
              </span>
            </li>
          ))}
        </ul>
        <p className="m-0 mt-1 flex items-center justify-between border-t-2 border-accent/60 pt-1.5 text-small font-extrabold text-ink">
          <span>This round</span>
          <span className="flex items-center gap-1 font-display text-lg leading-none text-accent tabular">
            {view.total}
            <CoinIcon size={15} />
          </span>
        </p>
      </div>
    );
  }
  const top = Math.max(...view.saved);
  const total = view.interest.reduce((s, n) => s + n, 0);
  return (
    <div>
      <ol className="m-0 flex h-28 list-none items-end gap-2 p-0">
        {view.saved.map((gold, i) => (
          <li key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xs font-extrabold text-accent tabular">+{view.interest[i]}</span>
            <span className="w-full origin-bottom animate-rise rounded-t-game-sm bg-gradient-to-t from-cost-5-deep to-accent" style={{ height: `${(gold / top) * 70}%`, animationDelay: `${i * 60}ms` }} />
            <span className="text-xs font-bold text-ink tabular">{gold}</span>
          </li>
        ))}
      </ol>
      <p className="m-0 mt-2 text-center text-xs font-bold text-ink-muted">
        Saving from {view.start} gold: <span className="text-accent">+{total} interest</span> in {view.saved.length} rounds. Spending it all: +0.
      </p>
    </div>
  );
}

/** The level box, the team-size mark and the board's spaces for that level, with the shop odds there. */
export function LevelFigure({ view }: { view: View<"level"> }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <div className="w-44">
        <LevelBox level={view.level} xpText={view.xp.need ? `${view.xp.have}/${view.xp.need}` : "max"} xpShare={view.xp.need ? view.xp.have / view.xp.need : 1} xpCost={rules.xpCost} rerollCost={rules.rerollCost} atTop={!view.xp.need} />
      </div>
      <div className="flex flex-col items-center gap-2">
        <TeamSizeMark fielded={view.level} allowed={view.level} compact />
        <ol className="m-0 grid list-none grid-cols-5 gap-1 p-0">
          {Array.from({ length: view.maxLevel }, (_, i) => (
            <li
              key={i}
              style={{ clipPath: "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)" }}
              className={`size-6 ${i < view.level ? "bg-accent" : "bg-ink/10"}`}
            />
          ))}
        </ol>
        {view.odds && <OddsStrip percents={view.odds} level={view.level} />}
      </div>
    </div>
  );
}

/** Shop odds as one cost-coloured bar per level; a picked cost stays bright and shows its share, named in a line on top. */
export function OddsFigure({ view }: { view: View<"odds"> }) {
  const cost = view.cost;
  return (
    <div className="flex flex-col gap-2">
      {cost && (
        <p className="m-0 text-small font-bold text-ink">
          {cost}-cost units in the shop:{" "}
          <span className="tabular">
            {view.rows.map((row, i) => `${row.percents[cost - 1]}% at ${i === 0 ? "level " : ""}${row.level}`).join(" → ")}
          </span>
        </p>
      )}
      {view.rows.map((row) => (
        <div key={row.level} className="flex items-center gap-2">
          <span className="w-12 shrink-0 font-display text-small text-ink">Lvl {row.level}</span>
          <span className="flex h-6 flex-1 overflow-hidden rounded-game-sm bg-game-deep ring-1 ring-ink/10">
            {row.percents.map((p, i) =>
              p > 0 ? (
                <span
                  key={i}
                  style={{ width: `${p}%` }}
                  className={`flex items-center justify-center text-xs font-extrabold text-game-deep ${COST_FILL[i + 1]} ${view.cost && view.cost !== i + 1 ? "opacity-25" : ""} ${i > 0 ? "border-l border-game-deep/60" : ""}`}
                >
                  {p >= 12 ? `${p}%` : ""}
                </span>
              ) : null,
            )}
          </span>
          {view.cost && <span className="w-10 shrink-0 text-right text-small font-extrabold text-ink tabular">{row.percents[view.cost - 1]}%</span>}
        </div>
      ))}
      <ul className="m-0 mt-1 flex list-none flex-wrap justify-center gap-x-3 gap-y-1 p-0">
        {[1, 2, 3, 4, 5].map((cost) => (
          <li key={cost} className={`flex items-center gap-1 text-xs font-bold ${view.cost && view.cost !== cost ? "text-ink-muted/60" : "text-ink-muted"}`}>
            <span className={`size-2.5 rounded-full ${COST_FILL[cost]}`} />
            {cost}-cost
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Rounds won and lost, the streak beside the gold as the game shows it, and the streak steps with the one reached lit. */
export function StreakFigure({ view }: { view: View<"streak"> }) {
  const runFrom = view.results.length - view.length;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <GoldTab gold={EXAMPLE_GOLD} streak={view.length >= 2 ? view.length : undefined} streakKind={view.streakKind ?? "win"} />
        <span className={`mb-1 text-small font-extrabold ${view.gold > 0 ? "text-accent" : "text-ink-muted"}`}>{view.gold > 0 ? `+${view.gold} gold a round` : "No streak gold"}</span>
      </div>
      <ol className="m-0 flex list-none gap-1 p-0">
        {view.results.map((r, i) => (
          <li
            key={i}
            className={`flex size-8 items-center justify-center rounded-game-sm text-small font-extrabold ${
              r === "win" ? "bg-correct-tint text-correct" : "bg-retry-tint text-retry"
            } ${view.length >= 2 && i >= runFrom ? "ring-2 ring-accent" : ""}`}
          >
            {r === "win" ? "W" : "L"}
          </li>
        ))}
      </ol>
      <ol className="m-0 grid list-none grid-cols-3 gap-1 p-0">
        {view.steps.map((step) => (
          <li
            key={step.words}
            className={`flex flex-col items-center rounded-game-sm px-1 py-1 text-center text-xs leading-tight font-bold ${step.lit ? "bg-accent text-on-accent" : "game-well text-ink-muted shadow-game-well"}`}
          >
            <span>{step.words}</span>
            <span className="text-small tabular">+{step.gold} gold</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** This file's kinds (gold, level, odds, streak) in the shared frame: what the server's CardFigure hands a figure of these kinds to. */
export function EconomyCardFigure({ view }: { view: Extract<FigureView, { kind: "gold" | "level" | "odds" | "streak" }> }) {
  return <FigureFrame view={view}>{body(view)}</FigureFrame>;
}

function body(view: Extract<FigureView, { kind: "gold" | "level" | "odds" | "streak" }>) {
  switch (view.kind) {
    case "gold":
      return <GoldFigure view={view} />;
    case "level":
      return <LevelFigure view={view} />;
    case "odds":
      return <OddsFigure view={view} />;
    case "streak":
      return <StreakFigure view={view} />;
  }
}

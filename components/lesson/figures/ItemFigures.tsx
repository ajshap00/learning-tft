"use client";

import { HexBoard } from "@/components/game/HexBoard";
import { StepHex, TraitBadge } from "@/components/game/TraitBadge";
import { CheckIcon } from "@/components/lesson/icons";
import { unitCount } from "@/lib/format";
import type { FigureView } from "@/lib/lessons/figure-resolve";
import { Arrow, FaceTile, FigureFrame, ItemPic, Mark, Tag } from "./parts";

type View<K extends FigureView["kind"]> = Extract<FigureView, { kind: K }>;

/** A trait: the units that share it with its badge, a unit on the bench that does not count, or its ladder of steps. */
export function TraitFigure({ view }: { view: View<"trait"> }) {
  const { trait } = view;
  const badge = (
    <TraitBadge
      name={trait.name}
      iconUrl={trait.iconUrl}
      tier={view.tier}
      count={view.count}
      breakpoints={trait.breakpoints}
      tiers={trait.tiers}
      nextAt={view.tier === "inactive" ? trait.breakpoints[0] : null}
      steps
      size={30}
      className="text-body"
    />
  );
  if (view.show === "ladder") {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex justify-center">{badge}</div>
        <ol className="m-0 flex list-none justify-center gap-2 p-0">
          {trait.breakpoints.map((n, i) => {
            const reached = view.count >= n;
            return (
              <li key={n} className={`flex flex-col items-center gap-1 rounded-game px-2.5 py-2 ${reached ? "bg-ink/10" : ""}`}>
                <StepHex units={n} tier={trait.tiers[i] ?? "bronze"} size={30} faded={!reached} />
                <span className={`text-xs font-bold ${reached ? "text-ink" : "text-ink-muted"}`}>{unitCount(n)}</span>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }
  if (view.show === "bench") {
    return (
      <div className="flex flex-col items-center gap-3">
        {badge}
        <div className="flex items-end justify-center gap-5">
          <span className="flex flex-col items-center gap-1.5">
            <Tag>Board</Tag>
            <span className="arena rounded-control p-2">
              {view.board.map((unit) => (
                <FaceTile key={unit.face.name} unit={unit} />
              ))}
            </span>
          </span>
          <span className="flex flex-col items-center gap-1.5">
            <Tag>Bench</Tag>
            <span className="rounded-control game-well p-2 shadow-game-well">
              {view.bench.map((unit) => (
                <FaceTile key={unit.face.name} unit={unit} dim />
              ))}
            </span>
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex justify-center gap-1.5">
        {view.board.map((unit) => (
          <FaceTile key={unit.face.name} unit={unit} />
        ))}
      </div>
      {badge}
    </div>
  );
}

/** Part + part = item, with the unit it is built for under it. */
export function RecipeFigure({ view }: { view: View<"recipe"> }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-1.5">
        <ItemPic item={view.parts[0]} size={40} />
        <Mark>+</Mark>
        <ItemPic item={view.parts[1]} size={40} />
        <Mark>=</Mark>
        <ItemPic item={view.item} size={52} />
      </div>
      <p className="m-0 text-center text-small leading-snug">
        <span className="font-bold text-ink">{view.item.name}</span>
        {view.makes && <span className="block text-xs text-ink-muted">{view.makes}</span>}
      </p>
      {view.holder && (
        <span className="flex items-center gap-3">
          <Tag>Built on</Tag>
          <FaceTile unit={{ ...view.holder, items: [view.item] }} size="md" />
        </span>
      )}
    </div>
  );
}

/** Items on units: one unit holding its full build (with the stats they cover), the same items spread out, or a holder passing them on. */
export function ItemsFigure({ view }: { view: View<"items"> }) {
  if (view.show === "components") {
    return (
      <ul className="m-0 grid list-none grid-cols-1 gap-x-4 gap-y-1.5 p-0 min-[22rem]:grid-cols-2">
        {view.parts.map((p) => (
          <li key={p.item.name} className="flex min-w-0 items-center gap-2 text-small leading-snug">
            <ItemPic item={p.item} size={28} />
            <span className="min-w-0">
              <span className="font-bold text-ink">{p.item.name}</span>
              <span className="block text-xs text-ink-muted">{p.words}</span>
            </span>
          </li>
        ))}
      </ul>
    );
  }
  const holders = view.holders;
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-3">
        {holders.map((unit, i) => (
          <span key={`${unit.face.name}-${i}`} className="flex items-center gap-3">
            {view.show === "holder" && i > 0 && <Arrow />}
            <FaceTile unit={unit} size={holders.length === 1 ? "lg" : "md"} />
          </span>
        ))}
      </div>
      {holders.length === 1 && (
        <ul className="m-0 flex list-none flex-wrap justify-center gap-1.5 p-0">
          {holders[0].items?.map((item, i) => (
            <li key={`${item.name}-${i}`} className="flex items-center gap-1.5 rounded-full bg-ink/[0.07] py-0.5 pr-2.5 pl-0.5 text-xs font-bold text-ink">
              <ItemPic item={item} size={20} />
              {item.name}
            </li>
          ))}
        </ul>
      )}
      {view.stats.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap justify-center gap-1.5 p-0">
          {view.stats.map((stat) => (
            <li
              key={stat.words}
              className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${stat.have ? "bg-correct-tint text-correct" : "bg-ink/[0.06] text-ink-muted line-through"}`}
            >
              {stat.have && <CheckIcon size={11} />}
              {stat.words}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Your half of the board with units on the spaces our positioning rules give them, rows lit or units
 * outlined. With a trait list, the step's traits sit beside the board as the
 * game lists them down the left of the screen (switched-on first, the count
 * on each badge); under the board where the picture is narrow.
 */
export function BoardFigure({ view }: { view: View<"board"> }) {
  const board = (
    <div className="mx-auto w-full max-w-[22rem] min-w-0">
      <Tag className="block text-center">Front · nearest the enemy</Tag>
      <HexBoard
        className="mt-1"
        pieces={view.pieces.map((p) => ({ row: p.row, col: p.col, marked: p.marked, unit: { ...p.face, stars: p.stars } }))}
        glow={view.glow}
      />
      <Tag className="mt-1 block text-center">Back</Tag>
      {view.note && <p className="m-0 mt-1.5 text-center text-xs font-bold text-accent">{view.note}</p>}
    </div>
  );
  if (!view.traitList) return board;
  return (
    <div className="@container">
      <div className="flex flex-col gap-2.5 @[30rem]:flex-row-reverse @[30rem]:items-center @[30rem]:gap-4">
        {board}
        <ul className="m-0 flex list-none flex-wrap justify-center gap-1.5 p-0 @[30rem]:w-40 @[30rem]:shrink-0 @[30rem]:flex-col @[30rem]:flex-nowrap">
          {view.traitList.map(({ trait, count, tier }) => (
            <li
              key={trait.name}
              className={`rounded-l-game rounded-r-full py-0.5 pr-2 pl-0.5 ${tier === "inactive" ? "bg-game-navy/50 opacity-70" : "bg-gradient-to-r from-game-navy-hi to-game-navy/70 shadow-game-panel"}`}
            >
              <TraitBadge
                name={trait.name}
                iconUrl={trait.iconUrl}
                tier={tier}
                count={count}
                breakpoints={trait.breakpoints}
                tiers={trait.tiers}
                nextAt={tier === "inactive" ? (trait.breakpoints.find((n) => n > count) ?? null) : null}
                size={22}
                className="text-xs"
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** This file's kinds (trait, recipe, items, board) in the shared frame: what the server's CardFigure hands a figure of these kinds to. */
export function ItemCardFigure({ view }: { view: Extract<FigureView, { kind: "trait" | "recipe" | "items" | "board" }> }) {
  return <FigureFrame view={view}>{body(view)}</FigureFrame>;
}

function body(view: Extract<FigureView, { kind: "trait" | "recipe" | "items" | "board" }>) {
  switch (view.kind) {
    case "trait":
      return <TraitFigure view={view} />;
    case "recipe":
      return <RecipeFigure view={view} />;
    case "items":
      return <ItemsFigure view={view} />;
    case "board":
      return <BoardFigure view={view} />;
  }
}

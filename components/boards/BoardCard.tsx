import Image from "next/image";
import { HexBoard, UnitPortrait } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitInfo } from "@/components/game/InfoCards";
import type { BoardView } from "@/lib/boards";
import { baseName } from "@/lib/sets/catalog";
import { reachedStep, type DemoTrait } from "@/lib/sets/trait-rows";

/** Accent colour of each "How to play it" step, in game order. */
const STEP_DOT: Record<string, string> = {
  Plan: "bg-primary",
  Early: "bg-correct",
  Middle: "bg-sky",
  Late: "bg-accent",
};

/** One trait as a compact chip: count, name, and its steps (the reached one bright) or have / need. */
function TraitChip({ trait }: { trait: DemoTrait }) {
  const reached = reachedStep(trait.breakpoints, trait.count);
  const spoken = trait.active
    ? `${trait.name}: ${trait.count} units, switched on (steps ${trait.breakpoints.join(", ")})`
    : `${trait.name}: ${trait.count} of ${trait.nextAt ?? trait.breakpoints[0] ?? "?"} units, not switched on`;
  return (
    <li
      className={`inline-flex min-w-0 items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-sm ${
        trait.active ? "bg-sunken text-ink ring-1 ring-line-strong" : "bg-sunken/50 text-ink-muted"
      }`}
    >
      <span className="sr-only">{spoken}</span>
      <span
        aria-hidden="true"
        className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular ${
          trait.active ? "bg-accent text-on-accent" : "bg-raised text-ink-muted"
        }`}
      >
        {trait.count}
      </span>
      {trait.iconUrl && (
        <Image src={trait.iconUrl} alt="" width={16} height={16} aria-hidden="true" className={trait.active ? "" : "opacity-50"} />
      )}
      <span aria-hidden="true" className="truncate font-bold">
        {trait.name}
      </span>
      <span aria-hidden="true" className="text-xs whitespace-nowrap tabular text-ink-muted">
        {trait.active
          ? trait.breakpoints.map((n, i) => (
              <span key={n} className={i === reached ? "font-bold text-ink" : ""}>
                {i > 0 && <span className="px-0.5 opacity-60">›</span>}
                {n}
              </span>
            ))
          : `${trait.count} / ${trait.nextAt ?? trait.breakpoints[0] ?? "?"}`}
      </span>
    </li>
  );
}

/**
 * One recommended board, as one wide card: a header line (popularity
 * number, our name for it, the "Good first board" mark), then from laptop
 * width the picture of the board on the left and the carry and traits on
 * the right, and under both "How to play it" as four small labelled steps.
 * Everything but the units, items and spaces is worked out by lib/boards
 * from the set catalogue.
 */
export function BoardCard({ board }: { board: BoardView }) {
  const headingId = `board-${board.id}`;
  const carryName = baseName(board.carry.unit.name);
  const described = board.pieces
    .map((p) => `${baseName(p.unit.name)}${p.stars ? ` (${p.stars} stars)` : ""}${p.row === 0 ? " in front" : p.row === 3 ? " at the back" : ""}`)
    .join(", ");
  return (
    <article aria-labelledby={headingId} className="flex h-full min-w-0 flex-col gap-5 rounded-card bg-surface p-4 shadow-card sm:p-6">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sunken font-display text-lg text-accent tabular"
        >
          {board.popularity}
        </span>
        <h2 id={headingId} className="min-w-0 text-xl leading-tight sm:text-2xl">
          <span className="sr-only">Board {board.popularity}: </span>
          {board.name}
        </h2>
        {board.goodFirst && (
          <p className="m-0 inline-flex items-center gap-1.5 rounded-full bg-correct-tint px-2.5 py-0.5 text-sm font-bold text-correct">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-correct" />
            Good first board
          </p>
        )}
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-6">
        <figure className="m-0 min-w-0">
          <figcaption className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-xs font-bold text-ink-muted">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-game-timer" />
            Picture of the game · your half of the board
          </figcaption>
          <div className="arena rounded-card px-2 pt-3 pb-4 sm:px-4">
            <HexBoard
              label={`Picture of the game board: ${described}.`}
              pieces={board.pieces.map((p) => ({
                row: p.row,
                col: p.col,
                unit: { ...p.unit, stars: p.stars, items: p.items },
                card: <UnitInfo unit={p.unit} />,
              }))}
            />
          </div>
        </figure>

        <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby={`${headingId}-carry`}>
            <h3 id={`${headingId}-carry`} className="mb-2 text-sm font-bold tracking-wide text-ink-muted uppercase">
              Carry
            </h3>
            <div className="flex items-center gap-3 rounded-control bg-sunken p-2">
              <UnitPortrait unit={board.carry.unit} sizes="96px" edge className="size-12 shrink-0 rounded-md" />
              <div className="min-w-0">
                <p className="m-0 truncate font-bold">{carryName}</p>
                <p className="m-0 mt-1 flex flex-wrap gap-1" aria-label={`Items on ${carryName}`}>
                  {board.carry.items.map((item, i) => (
                    <ItemIcon key={`${item.id}-${i}`} item={item} size={26} focusable />
                  ))}
                </p>
              </div>
            </div>
          </section>
          <section aria-labelledby={`${headingId}-traits`}>
            <h3 id={`${headingId}-traits`} className="mb-2 text-sm font-bold tracking-wide text-ink-muted uppercase">
              Traits
            </h3>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {board.traits.map((trait) => (
                <TraitChip key={trait.id} trait={trait} />
              ))}
            </ul>
          </section>
        </div>
      </div>

      {board.steps.length > 0 && (
        <section aria-labelledby={`${headingId}-how`}>
          <h3 id={`${headingId}-how`} className="mb-2 text-sm font-bold tracking-wide text-ink-muted uppercase">
            How to play it
          </h3>
          <ol className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
            {board.steps.map((step) => (
              <li key={step.label} className="min-w-0 rounded-control bg-sunken px-3 py-2.5">
                <p className="m-0 flex items-center gap-1.5 text-xs font-bold tracking-wide text-ink-muted uppercase">
                  <span aria-hidden="true" className={`size-2 rounded-full ${STEP_DOT[step.label] ?? "bg-primary"}`} />
                  {step.label}
                </p>
                <p className="m-0 mt-1 text-base">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </article>
  );
}

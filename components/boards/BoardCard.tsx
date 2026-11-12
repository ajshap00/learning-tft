import { HexBoard, UnitPortrait } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitInfo } from "@/components/game/InfoCards";
import { TraitList } from "@/components/game/TraitList";
import type { BoardView } from "@/lib/boards";
import { baseName } from "@/lib/sets/catalog";

/**
 * One recommended board: our name for it, the "Good first board" mark, a
 * picture of it on the game's board (real portraits, items on the carry and
 * the tank), its traits, the carry with its items, how to play it and which
 * sites show it. Everything but the units, items and spaces is worked out
 * by lib/boards from the set catalogue.
 */
export function BoardCard({ board }: { board: BoardView }) {
  const headingId = `board-${board.id}`;
  const carryName = baseName(board.carry.unit.name);
  const described = board.pieces
    .map((p) => `${baseName(p.unit.name)}${p.stars ? ` (${p.stars} stars)` : ""}${p.row === 0 ? " in front" : p.row === 3 ? " at the back" : ""}`)
    .join(", ");
  return (
    <article aria-labelledby={headingId} className="flex min-w-0 flex-col rounded-card bg-surface p-4 shadow-card sm:p-5">
      <header className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sunken font-display text-lg text-accent tabular"
        >
          {board.popularity}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="text-xl leading-tight sm:text-2xl">
            <span className="sr-only">Board {board.popularity}: </span>
            {board.name}
          </h2>
          {board.goodFirst && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-correct-tint px-2.5 py-0.5 text-sm font-bold text-correct">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-correct" />
              Good first board
            </p>
          )}
        </div>
      </header>

      <figure className="m-0 mt-4">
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

      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]">
        <div className="min-w-0">
          <h3 className="mb-2 text-sm font-bold tracking-wide text-ink-muted uppercase">Traits</h3>
          <TraitList traits={board.traits} spoken />
        </div>
        <div className="min-w-0">
          <h3 className="mb-2 text-sm font-bold tracking-wide text-ink-muted uppercase">Carry</h3>
          <div className="flex items-center gap-3 rounded-control bg-sunken p-2">
            <UnitPortrait unit={board.carry.unit} sizes="96px" edge className="size-12 shrink-0 rounded-md" />
            <div className="min-w-0">
              <p className="truncate font-bold">{carryName}</p>
              <p className="mt-1 flex flex-wrap gap-1" aria-label={`Items for ${carryName}`}>
                {board.carry.items.map((item, i) => (
                  <ItemIcon key={`${item.id}-${i}`} item={item} size={26} focusable />
                ))}
              </p>
            </div>
          </div>
          <h3 className="mt-4 mb-1 text-sm font-bold tracking-wide text-ink-muted uppercase">How to play it</h3>
          <ul className="m-0 list-none space-y-1.5 p-0 text-base">
            {board.howToPlay.map((line) => (
              <li key={line} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="mt-4 border-t border-line pt-3 text-sm text-ink-muted">Seen on: {board.seenOn.join(", ")}</p>
    </article>
  );
}

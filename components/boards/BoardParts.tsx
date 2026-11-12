import Image from "next/image";
import { HexBoard, UnitPortrait } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitInfo } from "@/components/game/InfoCards";
import type { BoardView } from "@/lib/boards/derive";
import { baseName } from "@/lib/sets/catalog";
import { reachedStep, type DemoTrait } from "@/lib/sets/trait-rows";

/**
 * Presentational pieces of a recommended board, shared by the Boards page
 * card and the "Learn two boards well" lesson picture. No state, so they
 * work in server and client components alike.
 */

/** One trait as a compact chip: count, name, and its steps (the reached one bright) or have / need. */
export function TraitChip({ trait }: { trait: DemoTrait }) {
  const reached = reachedStep(trait.breakpoints, trait.count);
  const spoken = trait.active
    ? `${trait.name}: ${trait.count} ${trait.count === 1 ? "unit" : "units"}, switched on (steps ${trait.breakpoints.join(", ")})`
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

/** Only 3-star units get a star marker: upgrading to 2 stars is implied, but a 3-star changes how the board is played. */
const SHOWN_STARS = 3;

/** The board's units and items on the hex board (stars only on 3-star units), labelled as a picture of the game. */
export function BoardPicture({
  board,
  tag = "Picture of the game · your half of the board",
}: {
  board: BoardView;
  /** The picture tag's words; null leaves the tag out (the frame already has one). */
  tag?: string | null;
}) {
  const described = board.pieces
    .map((p) => `${baseName(p.unit.name)}${(p.stars ?? 0) >= SHOWN_STARS ? ` (${p.stars} stars)` : ""}${p.row === 0 ? " in front" : p.row === 3 ? " at the back" : ""}`)
    .join(", ");
  return (
    <figure className="m-0 min-w-0">
      {tag && (
        <figcaption className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-xs font-bold text-ink-muted">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-game-timer" />
          {tag}
        </figcaption>
      )}
      <div className="arena rounded-card px-2 pt-3 pb-4 sm:px-4">
        <HexBoard
          label={`Picture of the game board: ${described}.`}
          pieces={board.pieces.map((p) => ({
            row: p.row,
            col: p.col,
            unit: { ...p.unit, stars: (p.stars ?? 0) >= SHOWN_STARS ? p.stars : 0, items: p.items },
            card: <UnitInfo unit={p.unit} />,
          }))}
        />
      </div>
    </figure>
  );
}

/** The carry's picture, name and items. */
export function CarryBox({ board }: { board: BoardView }) {
  const carryName = baseName(board.carry.unit.name);
  return (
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
  );
}

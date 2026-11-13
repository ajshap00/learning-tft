import { HexBoard, UnitPortrait } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import type { BoardView } from "@/lib/boards/derive";
import { baseName } from "@/lib/sets/catalog";
import type { DemoTrait } from "@/lib/sets/trait-rows";
import { TraitBadge } from "@/components/game/TraitBadge";

/**
 * Presentational pieces of a recommended board, shared by the Boards page
 * card and the "Learn two boards well" lesson picture. No state, so they
 * work in server and client components alike.
 */

/**
 * One trait as a chip: its badge in the tier colour, the unit count, the
 * name and the steps (the one reached bright). Inactive traits are quieter.
 * Pointing at it opens the trait's card with this board's units marked.
 */
export function TraitChip({ trait }: { trait: DemoTrait }) {
  return (
    <li
      className={`inline-flex min-w-0 items-center rounded-full py-1 pr-3 pl-1.5 text-sm ${
        trait.active ? "bg-sunken ring-1 ring-line-strong" : "bg-sunken/50"
      }`}
    >
      <TraitBadge
        id={trait.id}
        onBoard={trait.onBoard}
        name={trait.name}
        iconUrl={trait.iconUrl}
        tier={trait.tier}
        count={trait.count}
        breakpoints={trait.breakpoints}
        tiers={trait.tiers}
        steps
        size={22}
      />
    </li>
  );
}

/** Only 3-star units get a star marker: upgrading to 2 stars is implied, but a 3-star changes how the board is played. */
const SHOWN_STARS = 3;

/** The board's units in their positions (stars only on 3-star units), labelled as a picture of the game. Items are shown by ItemHolders. */
export function BoardPicture({
  board,
  tag = null,
}: {
  board: BoardView;
  /** Optional words for a picture tag above the board; left out by default (owner, 2026-11-12: unneeded on board cards). */
  tag?: string | null;
}) {
  const described = board.pieces
    .map(
      (p) =>
        `${baseName(p.unit.name)}${(p.stars ?? 0) >= SHOWN_STARS ? ` (${p.stars} stars)` : ""}${p.row === 0 ? " in front" : p.row === 3 ? " at the back" : ""}`,
    )
    .join(", ");
  return (
    <figure className="m-0 min-w-0">
      {tag && (
        <figcaption className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-xs font-bold text-ink-muted">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-game-timer" />
          {tag}
        </figcaption>
      )}
      <div className="arena rounded-card px-2 pt-3 pb-5 sm:px-4">
        <HexBoard
          label={`Picture of the game board: ${described}.`}
          pieces={board.pieces.map((p) => ({
            row: p.row,
            col: p.col,
            // Items are listed beside the board (ItemHolders), so the picture stays units, positions and 3-stars.
            unit: { ...p.unit, stars: (p.stars ?? 0) >= SHOWN_STARS ? p.stars : 0, items: [] },
          }))}
        />
      </div>
    </figure>
  );
}

/**
 * Every unit on the board that holds items, each with its picture, name and
 * items in a fixed three-slot strip so rows line up. The carry comes first
 * and is marked; the rest follow with the most items first.
 */
export function ItemHolders({ board }: { board: BoardView }) {
  const carryId = board.carry.unit.id;
  const holders = board.pieces
    .filter((p) => p.items.length > 0)
    .sort((a, b) => Number(b.unit.id === carryId) - Number(a.unit.id === carryId) || b.items.length - a.items.length);
  // A board saved without items on its pieces still shows its carry.
  const rows = holders.length > 0 ? holders.map((p) => ({ unit: p.unit, items: p.items })) : [board.carry];
  return (
    <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
      {rows.map((row) => {
        const name = baseName(row.unit.name);
        const isCarry = row.unit.id === carryId;
        return (
          <li key={row.unit.id} className="flex items-center gap-3 rounded-control bg-sunken p-2">
            <UnitPortrait unit={row.unit} items={row.items} sizes="44px" quality={75} edge className="size-11 shrink-0 rounded-md" />
            <div className="min-w-0 flex-1">
              <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="leading-tight font-bold">{name}</span>
                {isCarry && (
                  <span className="shrink-0 rounded-full bg-accent-tint px-2 py-0.5 text-xs font-bold text-accent">Carry</span>
                )}
              </p>
              <ul
                className="m-0 mt-1 grid w-fit list-none grid-cols-[repeat(3,1.75rem)] gap-1 p-0"
                aria-label={`Items on ${name}`}
              >
                {row.items.slice(0, 3).map((item, i) => (
                  <li key={`${item.id}-${i}`} className="flex">
                    <ItemIcon item={item} size={28} focusable className="ring-1 ring-game-deep" />
                  </li>
                ))}
              </ul>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

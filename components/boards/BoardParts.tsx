import { HexBoard, UnitPortrait } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitInfo } from "@/components/game/InfoCards";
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
 */
export function TraitChip({ trait }: { trait: DemoTrait }) {
  return (
    <li
      className={`inline-flex min-w-0 items-center rounded-full py-1 pr-3 pl-1.5 text-sm ${
        trait.active ? "bg-sunken ring-1 ring-line-strong" : "bg-sunken/50"
      }`}
    >
      <TraitBadge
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
    .map(
      (p) =>
        `${baseName(p.unit.name)}${(p.stars ?? 0) >= SHOWN_STARS ? ` (${p.stars} stars)` : ""}${p.row === 0 ? " in front" : p.row === 3 ? " at the back" : ""}${
          p.items.length > 0 ? ` holding ${p.items.map((i) => i.name).join(", ")}` : ""
        }`,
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
            unit: { ...p.unit, stars: (p.stars ?? 0) >= SHOWN_STARS ? p.stars : 0, items: p.items },
            card: <UnitInfo unit={p.unit} items={p.items} />,
          }))}
        />
      </div>
    </figure>
  );
}

/** The carry's picture, name and items, in a fixed three-slot strip so cards line up. */
export function CarryBox({ board }: { board: BoardView }) {
  const carryName = baseName(board.carry.unit.name);
  return (
    <div className="flex items-center gap-3 rounded-control bg-sunken p-2">
      <UnitPortrait unit={board.carry.unit} sizes="96px" edge className="size-12 shrink-0 rounded-md" />
      <div className="min-w-0">
        <p className="m-0 truncate font-bold">{carryName}</p>
        <ul className="m-0 mt-1 grid w-fit list-none grid-cols-[repeat(3,1.75rem)] gap-1 p-0" aria-label={`Items on ${carryName}`}>
          {board.carry.items.slice(0, 3).map((item, i) => (
            <li key={`${item.id}-${i}`} className="flex">
              <ItemIcon item={item} size={28} focusable className="ring-1 ring-game-deep" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

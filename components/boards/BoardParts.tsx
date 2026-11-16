import { HexBoard, UnitPortrait } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import type { BoardView } from "@/lib/boards/derive";
import { itemsCarryId } from "@/lib/boards/present";
import { baseName } from "@/lib/sets/catalog";
import { isTankRole } from "@/lib/sets/roles";
import type { DemoTrait } from "@/lib/sets/trait-rows";
import { TraitBadge } from "@/components/game/TraitBadge";

/**
 * Presentational pieces of a recommended board, shared by the Boards page
 * card and the "Master two go-to boards" lesson picture. No state, so they
 * work in server and client components alike.
 */

/**
 * One trait as a chip: its badge in the tier colour, the unit count, the
 * name and the steps (the one reached bright). Inactive traits are quieter.
 * Pointing at it opens the trait's card with this board's units marked.
 * `fill`: a tile of a trait grid (the Boards page details): the name over
 * its steps, so tiles stay narrow, line up in columns and stay a
 * comfortable tap target; without it, a compact chip for a wrapping row
 * (the lesson picture).
 */
export function TraitChip({ trait, fill = false }: { trait: DemoTrait; fill?: boolean }) {
  const look = fill ? (trait.active ? "bg-sunken" : "ring-1 ring-line ring-inset") : trait.active ? "bg-sunken ring-1 ring-line-strong" : "bg-sunken/50";
  return (
    <li className={fill ? `flex min-w-0 items-center rounded-control px-2 ${look}` : `inline-flex min-w-0 items-center rounded-full py-1 pr-3 pl-1.5 text-sm ${look}`}>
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
        layout={fill ? "stack" : "row"}
        size={fill ? 26 : 22}
        // The whole tile is the tap target: at least 44px tall.
        className={fill ? "min-h-11 w-full" : ""}
      />
    </li>
  );
}

/** Only 3-star units get a star marker: upgrading to 2 stars is implied, but a 3-star changes how the board is played. */
const SHOWN_STARS = 3;

/*
 * Where a space sits on HexBoard's picture (components/game/HexBoard: 7 columns, 4 rows, odd rows half a
 * space to the right, each row three quarters of a space below the last), in percent of the board, for
 * the name tags drawn over it. Keep in step with HexBoard's own layout.
 */
const COLS = 7;
const ROWS_TALL = 1 + (4 - 1) * 0.75;
const SPACE_W = 100 / (COLS + 0.5);
const SPACE_H = 100 / ROWS_TALL;
/**
 * How wide a unit's name tag may be, in spaces: centred on its space, it reaches half a space toward a
 * taken neighbour in the row and a whole space toward an empty one (where the tag beyond, if any, also
 * stops halfway), never past the board's edge. Rows sit apart, so tags in different rows never meet.
 */
function tagSpan(piece: { row: number; col: number }, taken: ReadonlySet<string>): number {
  const centre = piece.col + (piece.row % 2 === 1 ? 0.5 : 0) + 0.5;
  const room = (dir: -1 | 1) => {
    const edge = dir < 0 ? centre : COLS + 0.5 - centre;
    return Math.min(edge, taken.has(`${piece.row}-${piece.col + dir}`) ? 0.5 : 1);
  };
  return 2 * Math.min(room(-1), room(1));
}

/** A tag's top edge, as a share of its space's height: just above the space's bottom point. */
const TAG_AT = 0.8;

/**
 * The board's units in their positions (stars only on 3-star units), labelled as a picture of the game.
 * Items are shown by ItemHolders. With `labels` (the Boards page details; audit B-10) each unit gets a
 * small name tag at the foot of its space, and the edges are named: the front row faces the enemy, the back
 * row is your side. The tags repeat the picture's description, so screen readers skip them.
 */
export function BoardPicture({
  board,
  tag = null,
  labels = false,
}: {
  board: Pick<BoardView, "pieces" | "carry">;
  /** Optional words for a picture tag above the board; left out by default (owner, 2026-11-12: unneeded on board cards). */
  tag?: string | null;
  /** Name tags under the units and Front / Back edge labels. */
  labels?: boolean;
}) {
  const described = board.pieces
    .map(
      (p) =>
        `${baseName(p.unit.name)}${(p.stars ?? 0) >= SHOWN_STARS ? ` (${p.stars} stars)` : ""}${p.row === 0 ? " in front" : p.row === 3 ? " at the back" : ""}`,
    )
    .join(", ");
  const edge = "m-0 flex items-center gap-2 text-sm font-bold text-ink-muted";
  // Names row by row, front first, left to right: on a narrow board, where a tag can only hold part of a long name.
  const rows = [0, 1, 2, 3]
    .map((row) => board.pieces.filter((p) => p.row === row).sort((a, b) => a.col - b.col).map((p) => baseName(p.unit.name)))
    .map((names, row) => ({ row, names }))
    .filter((r) => r.names.length > 0);
  const ROW_WORD = ["Front row", "Second row", "Third row", "Back row"];
  const taken = new Set(board.pieces.map((p) => `${p.row}-${p.col}`));
  return (
    <figure className="@container m-0 min-w-0">
      {tag && (
        <figcaption className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-xs font-bold text-ink-muted">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-game-timer" />
          {tag}
        </figcaption>
      )}
      <div className={`arena rounded-card px-2 sm:px-4 ${labels ? "pt-2 pb-2.5" : "pt-3 pb-5"}`}>
        {labels && (
          <p aria-hidden="true" className={`${edge} mb-1.5`}>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="shrink-0">
              <path d="M5 1 9.5 8.5h-9z" />
            </svg>
            Front (enemy side)
          </p>
        )}
        <div className="relative" style={{ containerType: "inline-size" }}>
          <HexBoard
            label={`Picture of the game board, front row at the top: ${described}.`}
            pieces={board.pieces.map((p) => ({
              row: p.row,
              col: p.col,
              // Items are listed beside the board (ItemHolders), so the picture stays units, positions and 3-stars.
              unit: { ...p.unit, stars: (p.stars ?? 0) >= SHOWN_STARS ? p.stars : 0, items: [] },
            }))}
          />
          {labels &&
            board.pieces.map((p) => (
              // As wide as the row leaves free (`tagSpan`), so tags in a row never touch; a name still too long is
              // cut short (the unit's card, and the row list on narrow boards, have it whole).
              <span
                key={`${p.row}-${p.col}`}
                aria-hidden="true"
                style={{
                  left: `${(p.col + (p.row % 2 === 1 ? 0.5 : 0) + 0.5) * SPACE_W}%`,
                  top: `${(p.row * 0.75 + TAG_AT) * SPACE_H}%`,
                  maxWidth: `calc(${SPACE_W * tagSpan(p, taken)}% - 2px)`,
                  fontSize: `clamp(0.625rem, calc(100cqw / ${COLS + 0.5} * 0.135), 0.75rem)`,
                }}
                className="pointer-events-none absolute z-10 w-max -translate-x-1/2 truncate rounded-sm bg-paper/90 px-px leading-[1.35] font-bold tracking-tighter text-ink shadow-card"
              >
                {baseName(p.unit.name)}
              </span>
            ))}
        </div>
        {labels && <p aria-hidden="true" className={`${edge} mt-4`}>Back (your side)</p>}
      </div>
      {labels && (
        <ul aria-hidden="true" className="m-0 mt-2 list-none space-y-0.5 p-0 text-sm leading-snug text-ink-muted @lg:hidden">
          {rows.map((r) => (
            <li key={r.row}>
              <span className="font-bold text-ink">{ROW_WORD[r.row]}:</span> {r.names.join(", ")}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

/** The role mark on a unit's item card: the carry in yellow, a tank (its game role) in sky. */
const ROLE_MARK = { carry: "bg-accent-tint text-accent", tank: "bg-sky-tint text-sky" } as const;

/**
 * Every unit on the board that holds items, each a card with its picture,
 * name, role mark and its items (36px, each a 44px tap target) with their
 * names in a quiet line under them, so cards line up.
 * The unit the damage items go to comes first, outlined and marked "Carry"
 * (`itemsCarryId`: the board's carry, unless that is a tank holding only
 * tank items); units whose game role is a tank are marked "Tank" and follow
 * it; the rest follow with the most items first. Cards fill a grid that fits
 * as many as the space allows (one column in a narrow lesson picture, two or
 * three across in the wide Boards details).
 */
export function ItemHolders({ board }: { board: Pick<BoardView, "pieces" | "carry"> }) {
  const carryId = itemsCarryId(board.pieces, board.carry.unit.id);
  const roleOf = (unit: BoardView["carry"]["unit"]): keyof typeof ROLE_MARK | null =>
    unit.id === carryId ? "carry" : isTankRole(unit) ? "tank" : null;
  const rank = (unit: BoardView["carry"]["unit"]) => ({ carry: 0, tank: 1, none: 2 })[roleOf(unit) ?? "none"];
  const holders = board.pieces.filter((p) => p.items.length > 0).sort((a, b) => rank(a.unit) - rank(b.unit) || b.items.length - a.items.length);
  // A board saved without items on its pieces still shows its carry.
  const rows = holders.length > 0 ? holders.map((p) => ({ unit: p.unit, items: p.items })) : [board.carry];
  return (
    <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,12.5rem),1fr))] gap-2 p-0">
      {rows.map((row) => {
        const name = baseName(row.unit.name);
        const role = roleOf(row.unit);
        return (
          <li
            key={row.unit.id}
            className={`flex min-w-0 items-center gap-2.5 rounded-control p-1.5 pr-2 ${role === "carry" ? "bg-accent-tint/40 ring-1 ring-accent/50" : "bg-sunken"}`}
          >
            <UnitPortrait unit={row.unit} items={row.items} sizes="48px" quality={90} edge className="size-12 shrink-0 rounded-md" />
            <div className="min-w-0 flex-1">
              <p className="m-0 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="min-w-0 truncate leading-tight font-bold">{name}</span>
                {role && (
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.8125rem] font-bold ${ROLE_MARK[role]}`}>{role === "carry" ? "Carry" : "Tank"}</span>
                )}
              </p>
              <ul className="m-0 mt-1 flex list-none gap-2 p-0" aria-label={`Items on ${name}`}>
                {row.items.slice(0, 3).map((item, i) => (
                  <li key={`${item.id}-${i}`} className="flex">
                    {/* 36px icons with a hit area 4px beyond them on every side: 44px targets that never overlap (the gap is 8px). */}
                    <ItemIcon item={item} size={36} focusable className="ring-1 ring-game-deep before:absolute before:-inset-1 before:content-['']" />
                  </li>
                ))}
              </ul>
              {/* The names in a quiet line, so nobody has to point at each icon to learn it (the icons already carry them for screen readers). */}
              {row.items.length > 0 && (
                <p aria-hidden="true" className="m-0 mt-1 text-[0.8125rem] leading-snug text-ink-muted">
                  {row.items.slice(0, 3).map((item, i) => (
                    <span key={`${item.id}-${i}`}>
                      {i > 0 && " · "}
                      <span className="whitespace-nowrap">{item.name}</span>
                    </span>
                  ))}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

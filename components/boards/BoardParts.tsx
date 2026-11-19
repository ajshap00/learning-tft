import { UnitPortrait } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import type { BoardView } from "@/lib/boards/derive";
import { itemsCarryId } from "@/lib/boards/present";
import { baseName } from "@/lib/sets/catalog";
import { isTankRole } from "@/lib/sets/roles";
import type { DemoTrait } from "@/lib/sets/trait-rows";
import { TraitBadge } from "@/components/game/TraitBadge";
import { Badge } from "@/components/ui/Badge";

/**
 * Presentational pieces of a recommended board, shared by the Boards page
 * card and the "Master two go-to boards" lesson picture (the board itself is
 * components/boards/GuidedBoard). No state, so they
 * work in server and client components alike.
 */

/**
 * One trait as a chip: its badge in the tier colour, the unit count, the
 * name and the steps (the one reached bright). Inactive traits are quieter.
 * Pointing at it opens the trait's card with this board's units marked.
 * `fill`: a tile of a trait grid (the Boards page details): the name over
 * its steps, so tiles stay narrow, line up in columns and stay a
 * comfortable tap target; without it, a compact chip for a wrapping row
 * (the lesson picture). Without an `id` the chip is a still label, no card
 * (the stage boards' compact row, smaller than a 44px tap target).
 */
export function TraitChip({ trait, fill = false }: { trait: Pick<DemoTrait, "name" | "iconUrl" | "tier" | "count" | "breakpoints" | "tiers" | "active"> & { id?: string; onBoard?: string[] }; fill?: boolean }) {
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

/**
 * The role mark on a unit's item card, as the one badge (ui/Badge, 2026-11-16 visual audit): the carry in the
 * highlight tone (its card is the one highlighted in the grid), a tank (its game role) as a neutral fact.
 */
const ROLE_MARK = { carry: "accent", tank: "neutral" } as const;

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
                  <Badge tone={ROLE_MARK[role]}>{role === "carry" ? "Carry" : "Tank"}</Badge>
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
                <p aria-hidden="true" className="m-0 mt-1 text-small leading-snug text-ink-muted">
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

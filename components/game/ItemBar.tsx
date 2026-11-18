import type { HTMLAttributes } from "react";
import type { ItemView } from "@/lib/sets/catalog";
import { ItemIcon } from "./ItemIcon";

/** Slots in the item column at the far left edge, as in the game. */
export const ITEM_SLOTS = 10;

/** A filled slot: a recessed well holding the item's icon. */
const FILLED = "flex shrink-0 items-center justify-center rounded-game game-well shadow-game-well ring-1 ring-game-trim/30";
/** An empty slot: a quiet outline, so the column does not read as a stack of dark squares. */
const EMPTY = "block shrink-0 rounded-game bg-ink/[0.03] ring-1 ring-inset ring-ink/10";

/**
 * The item storage at the far left edge of the game screen, beside the trait
 * list. Stored item parts and finished items fill the top slots; the rest are
 * quiet outlines: one column of ten 40px slots, as in the game, the same on
 * the still picture and in the practice round (`onItem`), where each stored item
 * is a button: press it to pick it up, or drag it onto a unit (`dragProps`).
 * In the game screen picture's one-column layout (narrower than 64rem) the
 * column becomes a block of two rows of five, or one row of ten where it fits.
 */
export function ItemBar({
  items,
  held,
  onItem,
  dragProps,
  dimmed,
}: {
  items: ItemView[];
  /** Index of the item being held, if any. */
  held?: number | null;
  onItem?: (index: number) => void;
  /** Practice round: drag handlers for a stored item's button. */
  dragProps?: (index: number) => HTMLAttributes<HTMLButtonElement>;
  /** Index of the item being dragged, drawn dimmed. */
  dimmed?: number | null;
}) {
  const playing = onItem !== undefined;
  return (
    <div
      className="flex flex-col gap-1 @max-5xl/screen:grid @max-5xl/screen:grid-cols-5 @lg/screen:grid-cols-10"
      role={playing ? "group" : undefined} aria-label={playing ? "Item storage" : undefined}>
      {Array.from({ length: ITEM_SLOTS }, (_, i) => {
        const item = items[i];
        if (!item) return <span key={i} className={`size-10 ${EMPTY}`} />;
        if (!playing) {
          return (
            <span key={i} className={`size-10 ${FILLED}`}>
              <ItemIcon item={item} size={36} />
            </span>
          );
        }
        const on = held === i;
        return (
          <button
            key={i}
            {...dragProps?.(i)}
            type="button"
            onClick={() => onItem(i)}
            aria-pressed={on}
            aria-label={`${item.name}${item.isComponent ? ", a component" : ""}. ${on ? "Picked up" : "Pick up"}`}
            // 40px slots 4px apart: the invisible ::after adds 2px on each side, a 44px tap target that just meets its neighbours'.
            className={`relative size-10 cursor-pointer after:absolute after:-inset-0.5 transition-[box-shadow,translate] duration-fast focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${FILLED} ${
              on ? "-translate-y-0.5 ring-2 ring-accent" : "hover:ring-game-trim"
            } ${dimmed === i ? "opacity-40" : ""}`}
          >
            <ItemIcon item={item} size={36} />
          </button>
        );
      })}
    </div>
  );
}

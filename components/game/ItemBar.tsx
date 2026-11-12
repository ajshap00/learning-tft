import type { ItemView } from "@/lib/sets/catalog";
import { ItemIcon } from "./ItemIcon";

/** Slots in the item column at the far left edge, as in the game. */
export const ITEM_SLOTS = 10;

const SLOT = "flex shrink-0 items-center justify-center rounded-game game-well shadow-game-well ring-1 ring-game-trim/30";

/**
 * The item storage: a column of square slots down the far left edge of the
 * game screen, beside the trait list. Stored item parts and finished items
 * fill the top slots; the rest are empty dark squares. In the practice round
 * (`onItem`) each stored item is a 48px button: press it to pick it up.
 */
export function ItemBar({
  items,
  held,
  onItem,
}: {
  items: ItemView[];
  /** Index of the item being held, if any. */
  held?: number | null;
  onItem?: (index: number) => void;
}) {
  const playing = onItem !== undefined;
  return (
    <div className="flex flex-col gap-1.5" role={playing ? "group" : undefined} aria-label={playing ? "Item storage" : undefined}>
      {Array.from({ length: ITEM_SLOTS }, (_, i) => {
        const item = items[i];
        if (!playing) {
          return (
            <span key={i} className={`size-10 ${SLOT}`}>
              {item && <ItemIcon item={item} size={36} className="rounded-game-sm" />}
            </span>
          );
        }
        if (!item) return <span key={i} className={`size-12 ${SLOT}`} />;
        const on = held === i;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onItem(i)}
            aria-pressed={on}
            aria-label={`${item.name}${item.isComponent ? ", an item part" : ""}. ${on ? "Picked up" : "Pick up"}`}
            className={`size-12 cursor-pointer transition-[box-shadow,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${SLOT} ${
              on ? "-translate-y-0.5 ring-2 ring-accent" : "hover:ring-game-trim"
            }`}
          >
            <ItemIcon item={item} size={42} />
          </button>
        );
      })}
    </div>
  );
}

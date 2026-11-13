import type { ItemView } from "@/lib/sets/catalog";
import { ItemIcon } from "./ItemIcon";

/** Slots in the item column at the far left edge, as in the game. */
export const ITEM_SLOTS = 10;

const SLOT = "flex shrink-0 items-center justify-center rounded-game game-well shadow-game-well ring-1 ring-game-trim/30";

/**
 * The item storage: square slots at the far left edge of the game screen,
 * beside the trait list (one column, or two columns of five). Stored item parts and finished items
 * fill the top slots; the rest are empty dark squares. In the practice round
 * (`onItem`) each stored item is a 48px button: press it to pick it up.
 */
export function ItemBar({
  items,
  held,
  onItem,
  columns = 1,
}: {
  /** 2: two columns of five (the game screen picture, so the slots fit beside the board and bench). */
  columns?: 1 | 2;
  items: ItemView[];
  /** Index of the item being held, if any. */
  held?: number | null;
  onItem?: (index: number) => void;
}) {
  const playing = onItem !== undefined;
  // Two columns keep to 40px slots in both modes (still a comfortable target inside the picture).
  const big = playing && columns === 1;
  return (
    <div className={columns === 2 ? "grid grid-cols-2 gap-1.5" : "flex flex-col gap-1.5"} role={playing ? "group" : undefined} aria-label={playing ? "Item storage" : undefined}>
      {Array.from({ length: ITEM_SLOTS }, (_, i) => {
        const item = items[i];
        if (!playing) {
          return (
            <span key={i} className={`size-10 ${SLOT}`}>
              {item && <ItemIcon item={item} size={36} className="rounded-game-sm" />}
            </span>
          );
        }
        if (!item) return <span key={i} className={`${big ? "size-12" : "size-10"} ${SLOT}`} />;
        const on = held === i;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onItem(i)}
            aria-pressed={on}
            aria-label={`${item.name}${item.isComponent ? ", an item part" : ""}. ${on ? "Picked up" : "Pick up"}`}
            className={`${big ? "size-12" : "size-10"} cursor-pointer transition-[box-shadow,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${SLOT} ${
              on ? "-translate-y-0.5 ring-2 ring-accent" : "hover:ring-game-trim"
            }`}
          >
            <ItemIcon item={item} size={big ? 42 : 36} />
          </button>
        );
      })}
    </div>
  );
}

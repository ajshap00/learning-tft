import Image from "next/image";
import type { ItemView } from "@/lib/sets/catalog";
import { HoverCard } from "./HoverCard";
import { ItemInfo } from "./InfoCards";

/** Smallest icon that opens its own card on hover or tap; smaller ones open it on keyboard focus only. */
export const ITEM_POINT_MIN = 24;

/**
 * An item's picture with its card (name, the stats it gives, what it does,
 * what it is made from). Icons of at least ITEM_POINT_MIN pixels open the
 * card on hover or a tap; smaller ones (rows of units in the lobby) would
 * be tiny, crowded targets on a phone, so they open it only on keyboard
 * focus, and the unit's own card lists them instead. Used wherever an item
 * is pictured: recipes, lesson pictures, the carry box, a game's lobby.
 */
export function ItemIcon({
  item,
  size,
  className = "",
  focusable = false,
}: {
  item: ItemView;
  size: number;
  className?: string;
  focusable?: boolean;
}) {
  const box = { width: size, height: size };
  return (
    <HoverCard
      as="span"
      card={<ItemInfo item={item} />}
      focusable={focusable}
      hover={size >= ITEM_POINT_MIN}
      label={item.name}
      className={`inline-flex shrink-0 rounded-md ${className}`}
    >
      {item.imageUrl ? (
        <Image src={item.imageUrl} alt="" width={size} height={size} quality={90} style={box} className="rounded-[inherit]" />
      ) : (
        <span aria-hidden="true" style={box} className="rounded-[inherit] bg-sunken" />
      )}
    </HoverCard>
  );
}

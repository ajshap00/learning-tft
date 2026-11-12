import Image from "next/image";
import type { ItemView } from "@/lib/sets/catalog";
import { HoverCard } from "./HoverCard";
import { ItemInfo } from "./InfoCards";

/**
 * An item's picture with its card (name, what it is made from, what it
 * does) shown while the pointer is over it, or on a tap. Used wherever an
 * item is pictured: game pictures, recipes, a game's final team.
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
    <HoverCard as="span" card={<ItemInfo item={item} />} focusable={focusable} label={item.name} className={`inline-flex shrink-0 ${className}`}>
      {item.imageUrl ? (
        <Image src={item.imageUrl} alt="" width={size} height={size} quality={90} style={box} className="rounded-md" />
      ) : (
        <span aria-hidden="true" style={box} className="rounded-md bg-sunken" />
      )}
    </HoverCard>
  );
}

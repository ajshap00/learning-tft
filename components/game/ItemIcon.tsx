"use client";

import Image from "next/image";
import type { ItemView } from "@/lib/sets/catalog";
import { HoverCard, useHoverScope } from "./HoverCard";
import { ItemInfo } from "./InfoCards";

/** Icons smaller than this get an invisible margin around them, so they are still easy to point at. */
const COMFORTABLE = 24;

/**
 * An item's picture that opens its card (name, the stats it gives, what it
 * does, what it is made from) on hover, a tap or (with `focusable`) keyboard
 * focus, at any size. Small icons get an invisible hit area a little larger
 * than the picture (kept within the gap to their neighbours). Inside an open
 * card it is a plain picture with its name as a tooltip (no cards in cards).
 * Used wherever an item is pictured: recipes, lesson pictures, the carry and
 * item lists, a game's lobby.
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
  const scope = useHoverScope();
  const box = { width: size, height: size };
  const picture = item.imageUrl ? (
    <Image src={item.imageUrl} alt="" width={size} height={size} quality={90} style={box} className="rounded-[inherit]" />
  ) : (
    <span aria-hidden="true" style={box} className="rounded-[inherit] bg-sunken" />
  );
  if (scope === "card") {
    return (
      <span title={item.name} className={`inline-flex shrink-0 rounded-md ${className}`}>
        {picture}
      </span>
    );
  }
  // A small icon's hit area reaches 4px beyond it up and down, 1px to the sides (rows keep at least a 2px gap).
  const reach = size < COMFORTABLE ? "relative before:absolute before:-inset-x-px before:-inset-y-1 before:content-['']" : "";
  return (
    <HoverCard
      as="span"
      card={() => <ItemInfo item={item} />}
      focusable={focusable}
      label={item.name}
      className={`inline-flex shrink-0 rounded-md ${reach} ${className}`}
    >
      {picture}
    </HoverCard>
  );
}

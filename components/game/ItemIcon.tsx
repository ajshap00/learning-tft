"use client";

import Image from "next/image";
import { useState } from "react";
import type { ItemView } from "@/lib/sets/catalog";
import { HoverCard, useHoverScope } from "./HoverCard";
import { ItemInfo } from "./InfoCards";

/** Kinds whose icons wear a frame in the game; their bare icons get it laid on (see scripts/lib/icon-frame.mjs). */
const FRAMED_KINDS = new Set(["artifact", "radiant"]);

/**
 * The frame an artifact or radiant item wears in the game, for an icon whose
 * picture lacks it (`unframed`): the game's own frame (the pixels every framed
 * icon of that kind shares, saved by fetch-set-data) laid over the picture,
 * so bare and framed icons look the same. Nothing for framed icons or other
 * kinds. Decoration only.
 */
export function ItemFrame({ category, unframed = false }: { category?: string; unframed?: boolean; /** Unused; kept while callers still pass it. */ size?: number }) {
  if (!unframed || !category || !FRAMED_KINDS.has(category)) return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] bg-cover"
      style={{ backgroundImage: `url(/item-frames/${category}.png)` }}
    />
  );
}

/**
 * An item's picture at a fixed size (quality 90 unless given). With no picture,
 * or when it fails to load, a quiet sunken square with a small diamond instead
 * of a broken or empty box. Shared by every item picture (ItemIcon, the item
 * lists' ItemPicture, the lesson figures).
 */
export function ItemArt({ src, size, quality = 90, className = "rounded-[inherit]" }: { src: string | null; size: number; quality?: 75 | 90; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const box = { width: size, height: size };
  if (src && failed !== src) {
    return <Image src={src} alt="" width={size} height={size} quality={quality} style={box} onError={() => setFailed(src)} className={className} />;
  }
  return (
    <span aria-hidden="true" style={box} className={`flex items-center justify-center bg-sunken ${className}`}>
      {size >= 14 && <span className="size-[30%] rotate-45 rounded-[2px] border border-ink-muted/60" />}
    </span>
  );
}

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
  const picture = <ItemArt src={item.imageUrl} size={size} />;
  if (scope === "card") {
    return (
      <span title={item.name} className={`relative inline-flex shrink-0 rounded-md ${className}`}>
        {picture}
        <ItemFrame category={item.category} unframed={item.unframedIcon} />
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
      className={`relative inline-flex shrink-0 rounded-md ${reach} ${className}`}
    >
      {picture}
      <ItemFrame category={item.category} unframed={item.unframedIcon} />
    </HoverCard>
  );
}

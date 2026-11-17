"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { HoverCard } from "@/components/game/HoverCard";
import { ItemInfo, ItemPicture } from "@/components/game/InfoCards";
import { ItemStats } from "@/components/game/ItemStats";
import type { ItemView } from "@/lib/sets/catalog";
import { itemAnchor } from "@/lib/search/match";
import { bringIntoView, useOpenEntry } from "./open-entry";

/** Entries a phone or tablet shows before "Show all", and how many show from `lg`. */
const FIRST = 4;
const FIRST_WIDE = 9;

/**
 * A quick reference for items that are not built from components (radiant
 * items, artifacts): flat rows in one ruled panel (not tool tiles, so they read
 * as a list to scan): picture, name, the stats it gives, what it does in two
 * lines, and for a radiant item the ordinary item it upgrades. Each row opens
 * the item's card (its full text) on hover, tap or keyboard focus. Only the
 * first few show until "Show all" (4 below `lg`, 9 from it; CSS hides the
 * rest, so the server and browser agree).
 * A search result (or an `#item-…` address) shows the whole list, then marks
 * and focuses its entry, which opens its card.
 */
export function SpecialItems({ items, label }: { items: ItemView[]; label: string }) {
  const [open, setOpen] = useState(false);
  const hidden = items.length - FIRST;
  const hiddenWide = items.length - FIRST_WIDE;
  const [lit, setLit] = useState<string | null>(null);

  useOpenEntry((anchor) => {
    if (!items.some((item) => itemAnchor(item.id) === anchor)) return;
    flushSync(() => {
      setOpen(true);
      setLit(anchor);
    });
    bringIntoView(anchor);
  });
  return (
    <div>
      <ul
        aria-label={label}
        className="m-0 grid list-none gap-x-6 rounded-card border border-line p-0 px-2 sm:grid-cols-2 sm:px-3 lg:grid-cols-3"
      >
        {items.map((item, i) => (
          <li
            key={item.id}
            id={itemAnchor(item.id)}
            className={`scroll-mt-20 border-t border-line first:border-t-0 sm:[&:nth-child(2)]:border-t-0 lg:[&:nth-child(3)]:border-t-0 ${
              open ? "" : i >= FIRST_WIDE ? "hidden" : i >= FIRST ? "hidden lg:block" : ""
            }`}
          >
            <HoverCard
              focusable
              label={item.name}
              card={<ItemInfo item={item} />}
              className={`-mx-1 my-1 flex h-[calc(100%-0.5rem)] items-start gap-3 rounded-control p-2 transition-colors duration-fast ease-snap hover:bg-surface ${
                lit === itemAnchor(item.id) ? "ring-2 ring-accent" : ""
              }`}
            >
              <ItemPicture item={item} size={36} />
              <div className="min-w-0">
                <p className="m-0 text-body leading-tight font-bold">{item.name}</p>
                {item.stats && item.stats.length > 0 && <ItemStats stats={item.stats} size={14} className="mt-1" />}
                {item.description && <p className="m-0 mt-1 line-clamp-2 text-sm text-ink-muted">{item.description.replace(/\n+/g, " ")}</p>}
                {item.radiantOf && (
                  <p className="m-0 mt-1.5 flex items-center gap-1.5 text-small text-ink-muted">
                    Upgrades
                    <ItemPicture item={item.radiantOf} size={18} />
                    <span className="text-ink">{item.radiantOf.name}</span>
                  </p>
                )}
              </div>
            </HoverCard>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`mt-3 min-h-12 cursor-pointer rounded-control border border-line-strong px-4 text-body font-extrabold text-ink transition-colors duration-fast hover:border-ink-muted hover:bg-surface ${hiddenWide > 0 || open ? "" : "lg:hidden"}`}
        >
          {open ? "Show fewer" : `Show all ${items.length} ${label.toLowerCase()}`}
        </button>
      )}
    </div>
  );
}

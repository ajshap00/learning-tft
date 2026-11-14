"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { HoverCard } from "@/components/game/HoverCard";
import { ItemInfo, ItemPicture } from "@/components/game/InfoCards";
import { ItemStats } from "@/components/game/ItemStats";
import type { ItemView } from "@/lib/sets/catalog";
import { itemAnchor } from "@/lib/search/match";
import { bringIntoView, useOpenEntry } from "./open-entry";

/** Entries a phone or tablet shows before "Show all" (from `lg` every entry shows). */
const FIRST = 4;

/**
 * A compact grid of items that are not built from parts (radiant items,
 * artifacts): picture, name, the stats it gives, what it does (in full), and
 * for a radiant item the ordinary item it upgrades. Each entry opens the
 * item's card on hover, tap or keyboard focus. Below `lg` only the first few
 * show until "Show all" (CSS hides the rest, so the server and browser agree).
 * A search result (or an `#item-…` address) shows the whole list, then marks
 * and focuses its entry, which opens its card.
 */
export function SpecialItems({ items, label }: { items: ItemView[]; label: string }) {
  const [open, setOpen] = useState(false);
  const hidden = items.length - FIRST;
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
      <ul aria-label={label} className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, i) => (
          <li key={item.id} id={itemAnchor(item.id)} className={`scroll-mt-20 ${!open && i >= FIRST ? "hidden lg:block" : ""}`}>
            <HoverCard
              focusable
              label={item.name}
              card={<ItemInfo item={item} />}
              className={`flex h-full items-start gap-3 rounded-card bg-surface p-3 shadow-card transition-colors duration-150 hover:bg-raised ${
                lit === itemAnchor(item.id) ? "ring-2 ring-accent" : ""
              }`}
            >
              <ItemPicture item={item} size={44} />
              <div className="min-w-0">
                <p className="m-0 text-base leading-tight font-bold">{item.name}</p>
                {item.stats && item.stats.length > 0 && <ItemStats stats={item.stats} size={14} className="mt-1" />}
                {item.description && <p className="m-0 mt-1 text-sm text-ink-muted">{item.description.replace(/\n+/g, " ")}</p>}
                {item.radiantOf && (
                  <p className="m-0 mt-1.5 flex items-center gap-1.5 text-xs text-ink-muted">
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
          className="mt-3 min-h-12 cursor-pointer rounded-control bg-surface px-4 text-base font-bold text-ink shadow-card hover:bg-raised lg:hidden"
        >
          {open ? "Show fewer" : `Show all ${items.length} ${label.toLowerCase()}`}
        </button>
      )}
    </div>
  );
}

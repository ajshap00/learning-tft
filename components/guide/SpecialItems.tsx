"use client";

import { useState } from "react";
import { HoverCard } from "@/components/game/HoverCard";
import { ItemInfo, ItemPicture } from "@/components/game/InfoCards";
import type { ItemView } from "@/lib/sets/catalog";

/** Entries a phone shows before "Show all" (desktop shows every entry). */
const PHONE_FIRST = 3;

/**
 * A compact grid of items that are not built from parts (radiant items,
 * artifacts): picture, name, the stats it gives, what it does (clipped to a
 * few lines; the full text is on its card), and for a radiant item the
 * ordinary item it upgrades. Each entry opens the item's card on hover, tap
 * or keyboard focus. On a phone only the first few show until "Show all".
 */
export function SpecialItems({ items, label }: { items: ItemView[]; label: string }) {
  const [open, setOpen] = useState(false);
  const hidden = items.length - PHONE_FIRST;
  return (
    <div>
      <ul aria-label={label} className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, i) => (
          <li key={item.id} className={!open && i >= PHONE_FIRST ? "hidden sm:block" : undefined}>
            <HoverCard
              focusable
              label={item.name}
              card={<ItemInfo item={item} />}
              className="flex h-full items-start gap-3 rounded-card bg-surface p-3 shadow-card transition-colors duration-150 hover:bg-raised"
            >
              <ItemPicture item={item} size={44} />
              <div className="min-w-0">
                <p className="m-0 text-base leading-tight font-bold">{item.name}</p>
                {item.statLine && item.statLine.length > 0 && (
                  <p className="m-0 mt-1 text-sm font-semibold text-ink tabular">{item.statLine.join(", ")}</p>
                )}
                {item.description && <p className="m-0 mt-1 line-clamp-3 text-sm text-ink-muted">{item.description.replace(/\n+/g, " ")}</p>}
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
          className="mt-3 min-h-11 cursor-pointer rounded-control bg-surface px-4 text-sm font-bold text-ink shadow-card hover:bg-raised sm:hidden"
        >
          {open ? "Show fewer" : `Show all ${items.length}`}
        </button>
      )}
    </div>
  );
}

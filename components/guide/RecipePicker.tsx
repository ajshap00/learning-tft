"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { HoverCard } from "@/components/game/HoverCard";
import { ItemInfo, ItemPicture } from "@/components/game/InfoCards";
import type { ItemView } from "@/lib/sets/catalog";
import { itemAnchor } from "@/lib/search/match";
import { bringIntoView, useOpenEntry } from "./open-entry";

/**
 * Item recipes: pick one item part and see what it makes with each other
 * part. Pictures are from Riot's Data Dragon and only identify the items;
 * every name is written out. Pointing at a part or an item (or tabbing to an
 * item) shows its card: what it is made from and what it does. A search
 * result (or an `#item-…` address) for a part picks that part; for a finished
 * item it picks the item's first part, then marks and focuses the item, which
 * opens its card.
 */
export function RecipePicker({ components, recipes }: { components: ItemView[]; recipes: ItemView[] }) {
  const [picked, setPicked] = useState(components[0]?.id ?? "");
  const byId = new Map(components.map((c) => [c.id, c]));
  const first = byId.get(picked);
  const [lit, setLit] = useState<string | null>(null);

  useOpenEntry((anchor) => {
    const part = components.find((c) => itemAnchor(c.id) === anchor);
    const item = part ? undefined : recipes.find((r) => itemAnchor(r.id) === anchor);
    const pick = part?.id ?? item?.recipe?.[0].id;
    if (!pick) return;
    flushSync(() => {
      setPicked(pick);
      setLit(anchor);
    });
    bringIntoView(anchor);
  });
  // Keeps the shared item order the recipes arrive in (lib/sets/item-order).
  const made = recipes.flatMap((item) => {
      if (!item.recipe || !item.recipe.some((p) => p.id === picked)) return [];
      const otherId = item.recipe[0].id === picked ? item.recipe[1].id : item.recipe[0].id;
      const other = byId.get(otherId);
      return other ? [{ item, other }] : [];
    });

  return (
    <div>
      <p id="recipe-pick-label" className="text-base font-bold">
        1. Pick a component you are holding
      </p>
      <div role="group" aria-labelledby="recipe-pick-label" className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {components.map((part) => {
          const selected = part.id === picked;
          return (
            <HoverCard key={part.id} card={<ItemInfo item={part} />} className="min-w-0 scroll-mt-20">
              <button
                type="button"
                id={itemAnchor(part.id)}
                aria-pressed={selected}
                onClick={() => setPicked(part.id)}
                className={`flex h-full min-h-12 w-full cursor-pointer items-center gap-2 rounded-control py-1.5 pr-3.5 pl-1.5 text-left text-sm leading-tight font-bold transition-colors duration-150 ${
                  selected ? "bg-accent text-on-accent" : "bg-surface text-ink shadow-card hover:bg-raised"
                }`}
              >
                <ItemPicture item={part} size={36} />
                {part.name}
              </button>
            </HoverCard>
          );
        })}
      </div>

      <p className="mt-6 text-base font-bold" aria-live="polite">
        2. {first ? `${first.name} plus another component makes:` : "Pick a component to see what it makes."}
      </p>
      <ul className="mt-3 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {made.map(({ item, other }) => (
          <li key={item.id} id={itemAnchor(item.id)} className="scroll-mt-20">
            <HoverCard
              focusable
              label={`${item.name}, made with ${other.name}`}
              card={<ItemInfo item={item} />}
              className={`flex h-full items-center gap-3 rounded-card bg-surface p-3 shadow-card transition-colors duration-150 hover:bg-raised ${
                lit === itemAnchor(item.id) ? "ring-2 ring-accent" : ""
              }`}
            >
              <ItemPicture item={item} size={48} />
              <div className="min-w-0">
                <p className="text-base leading-tight font-bold">{item.name}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-muted">
                  <span aria-hidden="true">+</span>
                  <ItemPicture item={other} size={20} />
                  <span>
                    <span className="sr-only">with </span>
                    {other.name}
                  </span>
                </p>
              </div>
            </HoverCard>
          </li>
        ))}
      </ul>
    </div>
  );
}

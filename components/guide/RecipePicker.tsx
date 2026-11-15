"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { HoverCard } from "@/components/game/HoverCard";
import { ItemInfo, ItemPicture } from "@/components/game/InfoCards";
import type { ItemView } from "@/lib/sets/catalog";
import { itemAnchor } from "@/lib/search/match";
import { bringIntoView, openEntry, useOpenEntry } from "./open-entry";

/**
 * Item recipes, a tool panel (with a menu for the other way round: pick a
 * finished item and its tile opens with its recipe and card): one row of the set's components (five across on
 * a phone and a tablet, all ten in one row from `lg`), each a toggle; pick one
 * and the grid under it shows what it makes with every component, each tile
 * read as "[other component] then [finished item]". Pointing at or focusing a
 * tile rings its other component in the row, so the pair is plain to see.
 * Pointing at a component or an item (or tabbing to an item, or tapping it)
 * shows its card: what it is made from and what it does. Pictures are from
 * Riot's Data Dragon and only identify the items; every name is written out.
 * A search result (or an `#item-…` address) for a component picks it; for a
 * finished item it picks the item's first component, then marks and focuses
 * the item, which opens its card.
 */
export function RecipePicker({ components, recipes }: { components: ItemView[]; recipes: ItemView[] }) {
  const [picked, setPicked] = useState(components[0]?.id ?? "");
  const byId = new Map(components.map((c) => [c.id, c]));
  const first = byId.get(picked);
  const [lit, setLit] = useState<string | null>(null);
  // The other component of the tile under the pointer or focus, ringed in the row.
  const [partner, setPartner] = useState<string | null>(null);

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
    <div className="rounded-card bg-surface p-2 ring-1 ring-line sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id="recipe-pick-label" className="px-1 pt-1 text-sm font-bold text-ink-muted sm:p-0">
          Pick a component
        </p>
        {/* The other way round: pick a finished item to see its recipe (it opens the item's tile and card below). */}
        <label className="w-full sm:w-64">
          <span className="sr-only">Or pick a finished item to see its recipe</span>
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) openEntry(itemAnchor(e.target.value));
            }}
            className="block h-11 w-full cursor-pointer rounded-control border-2 border-line-strong bg-sunken px-3 text-base text-ink hover:border-ink-muted"
          >
            <option value="">Or pick a finished item…</option>
            {[...recipes]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div role="group" aria-labelledby="recipe-pick-label" className="mt-2 grid grid-cols-5 gap-1 sm:gap-1.5 lg:grid-cols-10">
        {components.map((part) => {
          const selected = part.id === picked;
          const paired = !selected && part.id === partner;
          return (
            // A tap picks the component; a held press shows its card (a tap-opened card would cover the row).
            <HoverCard key={part.id} card={<ItemInfo item={part} />} touch="hold" className="min-w-0 scroll-mt-20">
              <button
                type="button"
                id={itemAnchor(part.id)}
                aria-pressed={selected}
                onClick={() => setPicked(part.id)}
                className={`flex h-full min-h-12 w-full cursor-pointer flex-col items-center gap-1 rounded-control px-0.5 pt-1.5 pb-2 text-center text-[0.625rem] leading-tight min-[380px]:text-[0.6875rem] font-bold transition-[background-color,color,scale] duration-fast ease-snap active:scale-[0.97] sm:text-sm ${
                  selected
                    ? "bg-accent text-on-accent"
                    : `bg-raised text-ink hover:bg-sunken ${paired ? "ring-2 ring-sky ring-inset" : ""}`
                }`}
              >
                <ItemPicture item={part} size={36} />
                <span className="max-w-full break-words">{part.name}</span>
              </button>
            </HoverCard>
          );
        })}
      </div>

      <p className="mt-5 px-1 text-base font-bold sm:px-0" aria-live="polite">
        {first ? (
          <>
            <span className="text-accent">{first.name}</span> plus another component makes:
          </>
        ) : (
          "Pick a component to see what it makes."
        )}
      </p>
      <ul className="mt-2 grid list-none gap-1.5 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {made.map(({ item, other }) => (
          <li
            key={item.id}
            id={itemAnchor(item.id)}
            className="scroll-mt-20"
            onPointerEnter={() => setPartner(other.id)}
            onPointerLeave={() => setPartner(null)}
            onFocus={() => setPartner(other.id)}
            onBlur={() => setPartner(null)}
          >
            <HoverCard
              focusable
              label={`${item.name}, made from ${first?.name ?? ""} and ${other.name}`}
              card={<ItemInfo item={item} />}
              className={`flex h-full items-center gap-2.5 rounded-control bg-sunken p-2 pr-3 transition-colors duration-fast ease-snap hover:bg-raised ${
                lit === itemAnchor(item.id) ? "ring-2 ring-accent" : ""
              }`}
            >
              {/* The other component, then what the pair makes. */}
              <span aria-hidden="true" className="flex shrink-0 items-center gap-1 text-ink-muted">
                <span className="text-sm font-bold">+</span>
                <ItemPicture item={other} size={28} />
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 7h9M7.5 3.5 11 7l-3.5 3.5" />
                </svg>
              </span>
              <ItemPicture item={item} size={40} />
              <span className="min-w-0">
                <span className="block text-base leading-tight font-bold">{item.name}</span>
                <span className="mt-0.5 block text-sm leading-tight text-ink-muted">
                  with {other.name}
                  {item.category && item.category !== "finished" && item.categoryLabel && (
                    <span className="ml-1.5 inline-block rounded-full bg-surface px-1.5 text-xs font-bold text-sky">{item.categoryLabel}</span>
                  )}
                </span>
              </span>
            </HoverCard>
          </li>
        ))}
      </ul>
      <p className="mt-3 px-1 text-sm text-ink-muted sm:px-0">Point at an item, or tap it, to read what it does.</p>
    </div>
  );
}

"use client";

import Image from "next/image";
import { useState } from "react";
import type { SheetItem, SheetRecipe } from "@/lib/sets/cheat-sheet";

/**
 * Item recipes: pick one item part and see what it makes with each other
 * part. Pictures are from Riot's Data Dragon and only identify the items;
 * every name is written out.
 */
export function RecipePicker({ components, recipes }: { components: SheetItem[]; recipes: SheetRecipe[] }) {
  const [picked, setPicked] = useState(components[0]?.id ?? "");
  const byId = new Map(components.map((c) => [c.id, c]));
  const first = byId.get(picked);
  const made = recipes
    .filter((r) => r.parts.includes(picked))
    .map((r) => {
      const otherId = r.parts[0] === picked ? r.parts[1] : r.parts[0];
      return { item: r.item, other: byId.get(otherId) };
    })
    .filter((row): row is { item: SheetItem; other: SheetItem } => Boolean(row.other))
    .sort((a, b) => a.other.name.localeCompare(b.other.name));

  return (
    <div>
      <p id="recipe-pick-label" className="text-base font-bold">
        1. Pick an item part you are holding
      </p>
      <div role="group" aria-labelledby="recipe-pick-label" className="mt-3 flex flex-wrap gap-2">
        {components.map((part) => {
          const selected = part.id === picked;
          return (
            <button
              key={part.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setPicked(part.id)}
              className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-control py-1.5 pr-3.5 pl-1.5 text-left text-sm leading-tight font-bold transition-colors duration-150 ${
                selected
                  ? "bg-accent text-on-accent"
                  : "bg-surface text-ink shadow-card hover:bg-raised"
              }`}
            >
              <ItemPicture item={part} size={36} />
              {part.name}
            </button>
          );
        })}
      </div>

      <p className="mt-6 text-base font-bold" aria-live="polite">
        2. {first ? `${first.name} plus another part makes:` : "Pick a part to see what it makes."}
      </p>
      <ul className="mt-3 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {made.map(({ item, other }) => (
          <li key={item.id} className="flex items-center gap-3 rounded-card bg-surface p-3 shadow-card">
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
          </li>
        ))}
      </ul>
    </div>
  );
}

function ItemPicture({ item, size }: { item: SheetItem; size: number }) {
  const box = { width: size, height: size };
  return item.imageUrl ? (
    <Image src={item.imageUrl} alt="" width={size} height={size} quality={90} style={box} className="shrink-0 rounded-md" />
  ) : (
    <span aria-hidden="true" style={box} className="shrink-0 rounded-md bg-sunken" />
  );
}

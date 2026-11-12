"use client";

import { useState } from "react";
import { ShopOddsTable, bestLevelIndex } from "@/components/game/ShopOddsTable";
import { Stage } from "./Stage";

/**
 * The real shop odds for the current set (from the game's files, saved by
 * the fetch script): pick a unit cost to see at which level the shop offers
 * it most often. No numbers are typed in: the table is the data.
 */
export function ShopOdds({ alt, levels }: { alt: string; levels: number[][] | null }) {
  const [cost, setCost] = useState<number | null>(null);

  if (!levels || levels.length === 0) {
    return (
      <Stage alt={alt}>
        <p className="text-base text-ink-muted">
          The shop odds for this set are not downloaded yet.
        </p>
      </Stage>
    );
  }

  let caption = "Pick a unit cost to see where the shop offers it most often. Each row adds up to 100%.";
  if (cost !== null) {
    const best = bestLevelIndex(levels, cost);
    const share = Math.round((levels[best][cost - 1] ?? 0) * 100);
    const first = levels.findIndex((row) => (row[cost - 1] ?? 0) > 0);
    caption =
      share === 0
        ? `The shop does not offer ${cost}-cost units at any level in this table.`
        : `${cost}-cost units first appear at level ${first + 1} and are most common at level ${best + 1}, where they fill ${share}% of the shop.`;
  }

  return (
    <Stage
      alt={alt}
      caption={caption}
      controls={
        <div role="group" aria-label="Unit cost" className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={cost === c}
              onClick={() => setCost(cost === c ? null : c)}
              className={`inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-control px-3 text-base font-bold transition-colors duration-150 ${
                cost === c ? "bg-raised text-ink ring-2 ring-accent" : "bg-sunken text-ink hover:bg-raised"
              }`}
            >
              {c} gold
            </button>
          ))}
        </div>
      }
    >
      <p className="mb-2 text-sm text-ink-muted">Picture: the shop odds from this set&apos;s game files</p>
      <ShopOddsTable levels={levels} cost={cost} />
    </Stage>
  );
}

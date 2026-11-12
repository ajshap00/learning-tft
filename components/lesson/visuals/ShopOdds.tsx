"use client";

import { useState } from "react";
import { ShopOddsTable, bestLevelIndex } from "@/components/game/ShopOddsTable";
import { Stage } from "./Stage";
import { Choice } from "./Switches";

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
      picture="Picture: the shop odds from this set's game files"
      caption={caption}
      controls={
        <Choice
          label="Unit cost"
          showLabel={false}
          value={cost}
          options={[1, 2, 3, 4, 5].map((c) => ({ id: c, text: `${c}-cost` }))}
          onPick={(c) => setCost(cost === c ? null : c)}
        />
      }
    >
      <ShopOddsTable levels={levels} cost={cost} />
    </Stage>
  );
}

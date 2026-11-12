"use client";

import Image from "next/image";
import { useState } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import rules from "@/data/rules.json";
import { STARTER_MAX_COST, type StarterBoard } from "@/lib/lessons/starter-boards";
import { Stage } from "./Stage";

/**
 * Example boards that are easy to build, picked from this set's data (one
 * trait with many cheap members): pick a board to see it on the hex board,
 * tanks in front and ranged units behind, with the traits it switches on.
 */
export function StarterBoards({ alt, boards }: { alt: string; boards: StarterBoard[] }) {
  const [index, setIndex] = useState(0);
  if (boards.length === 0) {
    return (
      <Stage alt={alt}>
        <p className="text-base text-ink-muted">This set&apos;s units are not downloaded yet, so there are no example boards.</p>
      </Stage>
    );
  }
  const board = boards[Math.min(index, boards.length - 1)];
  const pieces: HexPiece[] = board.pieces.map((p) => ({
    row: p.row,
    col: p.col,
    unit: { ...p.unit, stars: 1, items: [] },
    card: <UnitInfo unit={p.unit} />,
  }));
  const names = board.pieces.map((p) => p.unit.name).join(", ");
  const front = board.pieces.filter((p) => !p.unit.ranged).length;
  const back = board.pieces.length - front;

  return (
    <Stage
      alt={alt}
      picture
      caption={
        <>
          Built around <strong>{board.trait.name}</strong>: {board.pieces.length} units costing {rules.minUnitCost} to {STARTER_MAX_COST} gold, {front} in
          front and {back} behind. Easy to build, not a list of the strongest teams.
        </>
      }
      controls={
        <div role="group" aria-label="Example boards" className="flex flex-wrap gap-2">
          {boards.map((b, i) => (
            <button
              key={b.trait.id}
              type="button"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={`inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-control px-4 text-base font-bold transition-colors duration-150 ${
                i === index ? "bg-raised text-ink ring-2 ring-accent" : "bg-sunken text-ink hover:bg-raised"
              }`}
            >
              Board {i + 1}: {b.trait.name}
            </button>
          ))}
        </div>
      }
    >
      <p className="mb-2 text-sm text-ink-muted">Picture: an example board from this set, enemy side at the top</p>
      <div className="arena rounded-control p-3 sm:p-4">
        <HexBoard pieces={pieces} label={`Example board built around ${board.trait.name}: ${names}.`} />
      </div>
      <h3 className="mt-4 text-base font-bold text-ink-muted">Traits it switches on</h3>
      <ul className="mt-2 flex list-none flex-wrap gap-2 p-0">
        {board.active.map((t) => (
          <li key={t.id} className="inline-flex min-h-10 items-center gap-2 rounded-control bg-sunken px-3 text-base">
            {t.iconUrl && <Image src={t.iconUrl} alt="" width={20} height={20} className="size-5" />}
            <span className="font-bold">{t.name}</span>
            <span className="text-ink-muted tabular">
              {t.count}
              <span className="sr-only"> units</span>
            </span>
          </li>
        ))}
      </ul>
    </Stage>
  );
}

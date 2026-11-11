"use client";

import { useState } from "react";
import { Stage } from "./Stage";

const ROWS = 4;
const COLS = 7;
type Piece = "tank" | "carry";
type Spot = { row: number; col: number };

const LOOK: Record<Piece, { label: string; tile: string; letter: string }> = {
  tank: { label: "Tank", tile: "bg-correct-tint text-correct", letter: "T" },
  carry: { label: "Carry", tile: "bg-accent text-on-accent", letter: "C" },
};

/** Your half of the board, enemy side at the top. Pick a unit, then a square to move it. */
export function Positioning({ alt }: { alt: string }) {
  const [spots, setSpots] = useState<Record<Piece, Spot>>({
    tank: { row: 2, col: 3 },
    carry: { row: 0, col: 3 },
  });
  const [holding, setHolding] = useState<Piece | null>(null);

  const carryFront = spots.carry.row <= 1;
  const tankShields = spots.tank.row < spots.carry.row && Math.abs(spots.tank.col - spots.carry.col) <= 1;
  let caption = "The carry is in the back. Put the tank in front of it so it takes the hits.";
  if (holding) caption = `Now pick a square for your ${LOOK[holding].label.toLowerCase()}.`;
  else if (carryFront) caption = "Your carry is near the front, so enemies reach it first. Pick it and move it to the back rows.";
  else if (tankShields) caption = "Good: the tank stands between the enemy and your carry, and the carry is safe in the back.";

  function place(row: number, col: number) {
    if (!holding) return;
    setSpots({ ...spots, [holding]: { row, col } });
    setHolding(null);
  }

  return (
    <Stage alt={alt} caption={caption}>
      <p className="text-center text-sm font-bold text-primary">Enemy side</p>
      <div
        className="mx-auto mt-2 grid max-w-md gap-1.5"
        style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: ROWS }, (_, row) =>
          Array.from({ length: COLS }, (_, col) => {
            const piece = (Object.keys(spots) as Piece[]).find((p) => spots[p].row === row && spots[p].col === col);
            const rowLabel = row === 0 ? "front row" : row === ROWS - 1 ? "back row" : `row ${row + 1}`;
            return (
              <button
                key={`${row}-${col}`}
                type="button"
                aria-label={piece ? `${LOOK[piece].label}, ${rowLabel}. Pick to move it.` : `Empty square, ${rowLabel}`}
                aria-pressed={piece ? holding === piece : undefined}
                onClick={() => (piece ? setHolding(holding === piece ? null : piece) : place(row, col))}
                className={`flex aspect-square cursor-pointer items-center justify-center rounded-md font-display text-sm transition-[background-color,transform] duration-150 ${
                  piece
                    ? `${LOOK[piece].tile} ${holding === piece ? "-translate-y-1 ring-2 ring-ink" : ""}`
                    : holding
                      ? "bg-raised hover:bg-line-strong"
                      : "bg-sunken"
                }`}
              >
                {piece ? LOOK[piece].letter : ""}
              </button>
            );
          }),
        )}
      </div>
      <p className="mt-2 text-center text-sm font-bold text-ink-muted">Your back row</p>
    </Stage>
  );
}

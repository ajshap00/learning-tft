"use client";

import { useState } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import type { LessonArt } from "@/lib/lessons/art";
import { Stage } from "./Stage";

type Piece = "tank" | "carry";
type Spot = { row: number; col: number };

const NAMES: Record<Piece, string> = { tank: "tank", carry: "carry" };
const LAST_ROW = 3;

/**
 * Your half of the board as it looks in a game, enemy side at the top, with a
 * real tough unit (the tank) and a real ranged unit (the carry) from the
 * current set. Pick a unit, then a space to move it.
 */
export function Positioning({ alt, art }: { alt: string; art: LessonArt }) {
  const [spots, setSpots] = useState<Record<Piece, Spot>>({
    tank: { row: 2, col: 3 },
    carry: { row: 0, col: 3 },
  });
  const [holding, setHolding] = useState<Piece | null>(null);
  const units = art.positioning;

  const carryFront = spots.carry.row <= 1;
  const tankShields = spots.tank.row < spots.carry.row && Math.abs(spots.tank.col - spots.carry.col) <= 1;
  const tankName = units ? `${units.tank.name} (your tank)` : "the tank";
  const carryName = units ? `${units.carry.name} (your carry)` : "the carry";
  let caption = `${carryName} is in the back. Put ${tankName} in front of it to take the hits.`;
  if (holding) caption = `Now pick a space for your ${NAMES[holding]}.`;
  else if (carryFront)
    caption = `${carryName} is near the front, so enemies reach it first. Pick it and move it to the back rows.`;
  else if (tankShields)
    caption = `Good: ${tankName} stands between the enemy and ${carryName}, and the carry is safe in the back.`;
  caption = caption.charAt(0).toUpperCase() + caption.slice(1);

  const pieces: HexPiece[] = (Object.keys(spots) as Piece[]).map((piece) => ({
    ...spots[piece],
    held: holding === piece,
    card: units ? <UnitInfo unit={units[piece]} /> : undefined,
    unit: units
      ? { ...units[piece], stars: 2, items: piece === "carry" ? units.carryItems : [] }
      : { name: NAMES[piece], cost: piece === "carry" ? 4 : 2, portraitUrl: null, splashUrl: null },
  }));
  const pieceAt = (row: number, col: number) =>
    (Object.keys(spots) as Piece[]).find((p) => spots[p].row === row && spots[p].col === col);

  function pick(row: number, col: number) {
    const piece = pieceAt(row, col);
    if (piece) {
      setHolding(holding === piece ? null : piece);
    } else if (holding) {
      setSpots({ ...spots, [holding]: { row, col } });
      setHolding(null);
    }
  }

  return (
    <Stage alt={alt} picture caption={caption}>
      <div className="rounded-card arena px-3 pt-2 pb-4 sm:px-5">
        <p className="text-center text-sm font-bold text-primary">Enemy side</p>
        <HexBoard
          className="mx-auto mt-2 max-w-lg"
          pieces={pieces}
          onHex={pick}
          hexLabel={(row, col) => {
            const piece = pieceAt(row, col);
            const rowLabel = row === 0 ? "front row" : row === LAST_ROW ? "back row" : `row ${row + 1}`;
            if (!piece) return `Empty space, ${rowLabel}`;
            const name = units ? units[piece].name : NAMES[piece];
            return `${name}, your ${NAMES[piece]}, ${rowLabel}. Pick to move it.`;
          }}
        />
        <p className="mt-3 text-center text-sm font-bold text-ink-muted">Your back row</p>
      </div>
    </Stage>
  );
}

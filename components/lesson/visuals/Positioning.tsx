"use client";

import { useRef, useState } from "react";
import { HexBoard, UnitPortrait, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import { DragGhost, useDrag } from "@/components/game/useDrag";
import { parseDrop } from "@/lib/game/drag";
import type { ExampleBoard } from "@/lib/boards/example-steps";
import { boardLabel, finalPiece, PICTURE_WHAT } from "@/lib/lessons/example-boards";
import { Scene, Stage } from "./Stage";
import { useFlip } from "./useFlip";

type Piece = "tank" | "carry";
type Spot = { row: number; col: number };

const NAMES: Record<Piece, string> = { tank: "tank", carry: "carry" };
const LAST_ROW = 3;

/**
 * Your half of the board as it looks in a game, enemy side at the top, with
 * a recommended board's units on the spaces our positioning rules give them, except that its tank and
 * its ranged carry start swapped (the mistake to fix, said in the caption).
 * Drag the tank or the carry to a space (onto each other swaps them), or
 * pick one, then a space to move it. Those spaces (lib/boards/positioning) are
 * the right answer: the carry in the back rows, the tank in front.
 */
export function Positioning({ alt, board }: { alt: string; board: ExampleBoard | null }) {
  const tankPiece = board ? finalPiece(board, board.tankId) : undefined;
  const carryPiece = board ? finalPiece(board, board.carryId) : undefined;
  const saved: Record<Piece, Spot> = {
    tank: { row: tankPiece?.row ?? 0, col: tankPiece?.col ?? 3 },
    carry: { row: carryPiece?.row ?? LAST_ROW, col: carryPiece?.col ?? 3 },
  };
  // The mistake to fix: the two swapped.
  const [spots, setSpots] = useState<Record<Piece, Spot>>({ tank: saved.carry, carry: saved.tank });
  const [holding, setHolding] = useState<Piece | null>(null);
  const area = useRef<HTMLDivElement | null>(null);
  const { drag, bind } = useDrag<Piece>({ root: area, onStart: () => setHolding(null), onDrop: dropped });
  const units = tankPiece && carryPiece ? { tank: tankPiece, carry: carryPiece } : null;
  const others = board && units ? board.final.pieces.filter((p) => p !== units.tank && p !== units.carry) : [];

  const carryFront = spots.carry.row <= 1;
  const tankFront = spots.tank.row <= 1;
  const atSaved = (p: Piece) => spots[p].row === saved[p].row && spots[p].col === saved[p].col;
  const tankName = units ? `${units.tank.unit.name} (your tank)` : "the tank";
  const carryName = units ? `${units.carry.unit.name} (your carry)` : "the carry";
  let caption = `${carryName} and ${tankName} have swapped places. Move the carry to the back rows and the tank to the front.`;
  if (drag) caption = `Drop your ${NAMES[drag.source]} on a space.`;
  else if (holding) caption = `Now pick a space for your ${NAMES[holding]}.`;
  else if (carryFront) caption = `${carryName} is near the front, so enemies reach it first. Drag it (or pick it) to the back rows.`;
  else if (!tankFront) caption = `${carryName} is safe at the back. Now move ${tankName} to the front rows to take the hits.`;
  else
    caption = `Good: ${tankName} meets the enemy first and ${carryName} is safe at the back.${
      atSaved("tank") && atSaved("carry") ? " These are the spaces the recommended board uses." : ""
    }`;
  caption = caption.charAt(0).toUpperCase() + caption.slice(1);

  const pieceAt = (row: number, col: number) => (Object.keys(spots) as Piece[]).find((p) => spots[p].row === row && spots[p].col === col);
  const otherAt = (row: number, col: number) => others.find((p) => p.row === row && p.col === col);

  const pieces: HexPiece[] = [
    ...others.map((p, i) => ({
      id: `other-${i}`,
      row: p.row,
      col: p.col,
      unit: { ...p.unit, stars: p.stars, items: p.items },
      card: <UnitInfo unit={p.unit} items={p.items} />,
    })),
    ...(Object.keys(spots) as Piece[]).map((piece) => ({
      id: piece,
      ...spots[piece],
      held: holding === piece,
      marked: !holding && !drag,
      dimmed: drag?.source === piece,
      card: units ? <UnitInfo unit={units[piece].unit} items={units[piece].items} /> : undefined,
      unit: units
        ? { ...units[piece].unit, stars: units[piece].stars, items: units[piece].items }
        : { name: NAMES[piece], cost: piece === "carry" ? 4 : 2, portraitUrl: null, splashUrl: null },
    })),
  ];

  function pick(row: number, col: number) {
    const piece = pieceAt(row, col);
    if (piece) {
      setHolding(holding === piece ? null : piece);
    } else if (holding && !otherAt(row, col)) {
      setSpots({ ...spots, [holding]: { row, col } });
      setHolding(null);
    }
  }

  /** A drag let go over a space: an empty one takes the unit, the other movable unit swaps with it, anything else puts it back. */
  function dropped(piece: Piece, id: string | null) {
    const target = parseDrop(id);
    if (target?.at !== "board" || otherAt(target.row, target.col)) return;
    const there = pieceAt(target.row, target.col);
    if (there === piece) return;
    dropping.current = true;
    setSpots(there ? { ...spots, [piece]: spots[there], [there]: spots[piece] } : { ...spots, [piece]: { row: target.row, col: target.col } });
  }

  // A unit that moves (picked and placed, dropped or swapped) slides to its new space.
  // A drop is not slid: the unit is already where the pointer let go of it.
  const dropping = useRef(false);
  useFlip(area, "data-piece", spots, {
    skip: () => {
      const dropped = dropping.current;
      dropping.current = false;
      return dropped;
    },
  });
  const solved = tankFront && !carryFront && !drag && !holding;

  const aimed = parseDrop(drag?.over);
  const ghost = drag && units ? units[drag.source].unit : null;

  return (
    <Stage alt={alt} picture={boardLabel(board, PICTURE_WHAT.swapped)} caption={caption} verdict={solved ? "good" : null}>
      <Scene ground="arena">
        <p className="m-0 text-center text-xs font-bold text-primary">Enemy side</p>
        {/* Escape puts a picked unit down, as in the practice round. */}
        <div
          ref={area}
          onKeyDown={(event) => {
            if (event.key === "Escape" && holding) {
              event.stopPropagation();
              setHolding(null);
            }
          }}
        >
          <HexBoard
            className="mx-auto mt-3 max-w-lg"
            pieces={pieces}
            onHex={pick}
            pieceProps={(row, col) => {
              const piece = pieceAt(row, col);
              return piece ? bind(piece) : undefined;
            }}
            target={aimed?.at === "board" ? aimed : null}
            hexLabel={(row, col) => {
              const piece = pieceAt(row, col);
              const rowLabel = row === 0 ? "front row" : row === LAST_ROW ? "back row" : `row ${row + 1}`;
              const other = otherAt(row, col);
              if (other) return `${other.unit.name}, ${rowLabel}. It stays where it is.`;
              if (!piece) return `Empty space, ${rowLabel}`;
              const name = units ? units[piece].unit.name : NAMES[piece];
              return `${name}, your ${NAMES[piece]}, ${rowLabel}. Pick to move it.`;
            }}
          />
        </div>
        <p className="m-0 mt-1 text-center text-xs font-bold text-ink-muted">Your back row</p>
      </Scene>
      {ghost && (
        <DragGhost at={drag}>
          <span className="relative block size-14 overflow-hidden rounded-game">
            <UnitPortrait unit={ghost} card={false} sizes="128px" className="absolute inset-0" />
          </span>
        </DragGhost>
      )}
    </Stage>
  );
}

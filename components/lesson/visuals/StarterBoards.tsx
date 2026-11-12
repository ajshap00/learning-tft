"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { BoardPicture, CarryBox, TraitChip } from "@/components/boards/BoardParts";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import rules from "@/data/rules.json";
import type { BoardView } from "@/lib/boards/derive";
import { STARTER_MAX_COST, type StarterBoard } from "@/lib/lessons/starter-boards";
import { Stage } from "./Stage";

/** One "Board 1 / Board 2" button of the switch. */
function SwitchButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex min-h-12 max-w-full cursor-pointer items-center gap-2 rounded-control px-4 py-2 text-left text-base font-bold transition-colors duration-150 motion-reduce:transition-none ${
        pressed ? "bg-raised text-ink ring-2 ring-accent" : "bg-sunken text-ink hover:bg-raised"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Strong final boards other players are winning with, from the saved
 * recommended boards (lib/boards): pick one to see the whole board with its
 * stars and items, the traits it switches on, its carry, the level it needs
 * and the plan for playing it. Falls back to example boards picked from set
 * data when no recommended boards are saved.
 */
export function StarterBoards({ alt, boards, fallback }: { alt: string; boards: BoardView[]; fallback: StarterBoard[] }) {
  const [index, setIndex] = useState(0);
  if (boards.length === 0) return <ExampleBoards alt={alt} boards={fallback} />;
  const board = boards[Math.min(index, boards.length - 1)];
  const active = board.traits.filter((t) => t.active);
  const plan = board.steps.find((s) => s.label === "Plan");
  return (
    <Stage
      alt={alt}
      picture="Picture of the game · a popular board"
      caption={
        <>
          <strong>{board.name}</strong>: {board.pieces.length} units{board.level !== board.pieces.length ? ` filling ${board.level} spaces` : ""}, so the full board needs level {board.level}.
          {board.difficulty && ` ${{ EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" }[board.difficulty]} to play.`}
          {board.goodFirst && " A good first board."}
        </>
      }
      controls={
        <div role="group" aria-label="Recommended boards" className="flex min-w-0 flex-wrap gap-2">
          {boards.map((b, i) => (
            <SwitchButton key={b.id} pressed={i === index} onClick={() => setIndex(i)}>
              Board {i + 1}: {b.name}
            </SwitchButton>
          ))}
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-6">
        <BoardPicture board={board} tag={null} />
        <div className="flex min-w-0 flex-col gap-4">
          <div>
            <h3 className="mb-2 text-sm font-bold tracking-wide text-ink-muted uppercase">Carry</h3>
            <CarryBox board={board} />
          </div>
          <div>
            <h3 className="mb-2 text-sm font-bold tracking-wide text-ink-muted uppercase">Traits it switches on</h3>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {active.map((trait) => (
                <TraitChip key={trait.id} trait={trait} />
              ))}
            </ul>
          </div>
          <p className="m-0 inline-flex w-fit items-center gap-2 rounded-control bg-sunken px-3 py-2 text-base">
            <span className="text-sm font-bold tracking-wide text-ink-muted uppercase">Level needed</span>
            <span className="font-display text-lg text-accent tabular">{board.level}</span>
          </p>
        </div>
      </div>
      {plan && (
        <p className="mt-4 mb-0 rounded-control bg-sunken px-3 py-2.5 text-base">
          <span className="mr-1.5 text-sm font-bold tracking-wide text-ink-muted uppercase">Plan</span>
          {plan.text}
        </p>
      )}
    </Stage>
  );
}

/** Fallback: example boards that are easy to build, picked from this set's data (one trait with many cheap members). */
function ExampleBoards({ alt, boards }: { alt: string; boards: StarterBoard[] }) {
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
            <SwitchButton key={b.trait.id} pressed={i === index} onClick={() => setIndex(i)}>
              Board {i + 1}: {b.trait.name}
            </SwitchButton>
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

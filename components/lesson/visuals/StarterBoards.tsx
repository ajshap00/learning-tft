"use client";

import { useState, type ReactNode } from "react";
import { ItemHolders, TraitChip } from "@/components/boards/BoardParts";
import { GuidedBoard } from "@/components/boards/GuidedBoard";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import rules from "@/data/rules.json";
import type { PictureBoard } from "@/lib/boards/derive";
import type { GuidedLayout } from "@/lib/boards/positioning-text";
import { STARTER_MAX_COST, type StarterBoard } from "@/lib/lessons/starter-boards";
import { Scene, Stage } from "./Stage";
import { pickLook } from "./Switches";
import { TraitChips } from "./TraitChips";
import { focusRegion } from "@/lib/lessons/focus-regions";

/** One "Board 1 / Board 2" button of the switch. */
function SwitchButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`flex max-w-full items-center gap-2 px-4 py-2 text-left text-body leading-tight font-bold ${pickLook(pressed)}`}
    >
      {children}
    </button>
  );
}

/**
 * Finished boards from the saved recommended boards (lib/boards; which ones
 * is an internal pick, lib/boards/derive `lessonBoards`, never said on the
 * page: board statistics are internal only, owner 2026-11-15): pick one to see the whole board with its
 * 3-stars, the units that hold items listed under it, the traits it switches on, the level it needs
 * and the plan for playing it. Falls back to example boards picked from set
 * data when no recommended boards are saved.
 */
export function StarterBoards({ alt, boards, fallback }: { alt: string; boards: (PictureBoard & { guide: GuidedLayout })[]; fallback: StarterBoard[] }) {
  const [index, setIndex] = useState(0);
  if (boards.length === 0) return <ExampleBoards alt={alt} boards={fallback} />;
  const board = boards[Math.min(index, boards.length - 1)];
  const active = board.traits.filter((t) => t.active);
  const plan = board.steps.find((s) => s.label === "Plan");
  return (
    <Stage
      alt={alt}
      picture="Picture of the game · a recommended board"
      caption={
        <>
          <strong>{board.name}</strong>: {board.pieces.length} units{board.level !== board.pieces.length ? ` filling ${board.level} spaces` : ""}, so the full board needs level {board.level}.
          {board.difficulty && ` ${{ EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" }[board.difficulty]} to play.`}
        </>
      }
    >
      {/* The switch sits above the board, so a press changes what is right below it. */}
      <div {...focusRegion("boards")} role="group" aria-label="Recommended boards" className="mb-4 grid w-full min-w-0 gap-2 rounded-control sm:flex sm:flex-wrap">
        {boards.map((b, i) => (
          <SwitchButton key={b.id} pressed={i === index} onClick={() => setIndex(i)}>
            Board {i + 1}: {b.name}
          </SwitchButton>
        ))}
      </div>
      {/* One column: the picture is too narrow beside the lesson text for the board and its items side by side. */}
      <div className="grid gap-5">
        <div {...focusRegion("board")} className="rounded-control">
          <GuidedBoard key={board.id} pieces={board.pieces} guide={board.guide} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div {...focusRegion("items")} className="rounded-control">
            <h3 className="mb-2 text-small font-bold text-ink-muted">Items</h3>
            <ItemHolders board={board} />
          </div>
          <div {...focusRegion("traits")} className="rounded-control">
            <h3 className="mb-2 text-small font-bold text-ink-muted">Traits it switches on</h3>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {active.map((trait) => (
                <TraitChip key={trait.id} trait={trait} />
              ))}
            </ul>
          </div>
          <p {...focusRegion("level")} className="m-0 inline-flex w-fit items-center gap-2 rounded-control text-body">
            <span className="text-small font-bold text-ink-muted">Level needed</span>
            <span className="font-display text-lg text-accent tabular">{board.level}</span>
          </p>
        </div>
      </div>
      {plan && (
        <p {...focusRegion("plan")} className="mt-4 mb-0 rounded-control border-t border-line pt-3 text-body">
          <span className="mr-1.5 text-small font-bold text-ink-muted">Plan</span>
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
        <p className="text-body text-ink-muted">This set&apos;s units are not downloaded yet, so there are no example boards.</p>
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
          Built around <strong>{board.trait.name}</strong>: {board.pieces.length} units from {rules.minUnitCost}-cost to {STARTER_MAX_COST}-cost, {front} in
          front and {back} behind. Easy to build, not a list of the strongest teams.
        </>
      }
      controls={
        <div role="group" aria-label="Example boards" className="grid w-full min-w-0 gap-2 sm:flex sm:flex-wrap">
          {boards.map((b, i) => (
            <SwitchButton key={b.trait.id} pressed={i === index} onClick={() => setIndex(i)}>
              Board {i + 1}: {b.trait.name}
            </SwitchButton>
          ))}
        </div>
      }
    >
      <p className="mb-2 text-small text-ink-muted">Picture: an example board from this set, enemy side at the top</p>
      <Scene ground="arena">
        <HexBoard pieces={pieces} label={`Example board built around ${board.trait.name}: ${names}.`} />
      </Scene>
      <TraitChips heading="Traits it switches on" traits={board.active} />
    </Stage>
  );
}

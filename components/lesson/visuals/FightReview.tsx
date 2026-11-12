"use client";

import { useState } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import { FIXES, fallenIn, fixVerdict, reviewBoard, type ReviewCase } from "@/lib/lessons/fight-review";
import type { UnitView } from "@/lib/sets/catalog";
import { Stage } from "./Stage";

const CASES: { id: ReviewCase; label: string; tells: string }[] = [
  {
    id: "front-fell",
    label: "Your front line died first",
    tells: "Your tanks fell first (greyed out), and your back line was left with nobody to hide behind.",
  },
  {
    id: "back-fell",
    label: "Your back line died first",
    tells: "Your front line is still standing, but an enemy (outlined) went around it and took down your carry.",
  },
];

/**
 * Your board after a lost fight, in two switchable made-up cases: the front
 * line fell first, or an enemy reached the carry first. Fallen units are
 * greyed, survivors stay bright, and the enemy that reached the carry is
 * outlined. Pick the fix that matches the case to get a verdict. No combat
 * is simulated.
 */
export function FightReview({ alt, units, spare }: { alt: string; units: UnitView[]; spare: UnitView[] }) {
  const [which, setWhich] = useState<ReviewCase>("front-fell");
  const [choice, setChoice] = useState<string | null>(null);
  const board = reviewBoard(units, spare);
  if (!board) {
    return (
      <Stage alt={alt}>
        <p className="text-base text-ink-muted">This set&apos;s units are not downloaded yet, so there is no example board.</p>
      </Stage>
    );
  }

  const info = CASES.find((c) => c.id === which)!;
  const fallen = fallenIn(which, board);
  const pieces: HexPiece[] = board.pieces.map((p) => ({
    row: p.row,
    col: p.col,
    fallen: fallen.has(p.unit.id),
    unit: { ...p.unit, stars: p.role === "tank" || p.role === "carry" ? 2 : 1 },
    card: <UnitInfo unit={p.unit} />,
  }));
  if (which === "back-fell" && board.enemy) {
    pieces.push({ ...board.enemy, marked: true, unit: { ...board.enemy.unit, stars: 2 }, card: <UnitInfo unit={board.enemy.unit} /> });
  }
  const carry = board.pieces.find((p) => p.role === "carry")!;
  const verdict = choice ? fixVerdict(which, choice) : undefined;
  const fallenNames = board.pieces.filter((p) => fallen.has(p.unit.id)).map((p) => p.unit.name);

  return (
    <Stage
      alt={alt}
      picture
      caption={
        verdict ? (
          <span className={`font-bold ${verdict.correct ? "text-correct" : "text-retry"}`}>{verdict.why}</span>
        ) : (
          <>
            {info.tells} What do you add?
          </>
        )
      }
      controls={
        <div role="group" aria-label="Which lost fight" className="grid w-full grid-cols-1 gap-2 min-[400px]:grid-cols-2">
          {CASES.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={c.id === which}
              onClick={() => {
                setWhich(c.id);
                setChoice(null);
              }}
              className={`min-h-12 cursor-pointer rounded-control px-3 py-2 text-base font-bold transition-[background-color,transform] duration-150 ${
                c.id === which ? "-translate-y-0.5 bg-raised ring-2 ring-accent" : "bg-sunken hover:bg-raised"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      }
    >
      <div key={which} className="arena animate-rise rounded-control p-3">
        <p className="m-0 text-center text-xs font-bold text-primary">Enemy side</p>
        <HexBoard
          className="mx-auto mt-1 max-w-md"
          pieces={pieces}
          label={`Your board after a lost fight. Fallen: ${fallenNames.join(", ")}. Still standing: ${board.pieces
            .filter((p) => !fallen.has(p.unit.id))
            .map((p) => p.unit.name)
            .join(", ")}.${which === "back-fell" && board.enemy ? ` An enemy, ${board.enemy.unit.name}, reached your carry ${carry.unit.name}.` : ""}`}
        />
        <p className="mt-2 mb-0 text-center text-xs text-ink-muted">
          Greyed: fell first{which === "back-fell" && board.enemy ? " · Outlined: the enemy that reached your carry" : ""}
        </p>
      </div>

      <h3 className="mt-4 text-base font-bold">What do you add?</h3>
      <div role="group" aria-label="Pick the fix" className="mt-2 grid gap-2">
        {FIXES[which].map((fix) => {
          const on = choice === fix.id;
          return (
            <button
              key={fix.id}
              type="button"
              aria-pressed={on}
              onClick={() => setChoice(fix.id)}
              className={`min-h-12 cursor-pointer rounded-control px-3 py-2 text-left text-base transition-[background-color] duration-150 ${
                on ? (fix.correct ? "bg-correct-tint ring-2 ring-correct" : "bg-retry-tint ring-2 ring-retry") : "bg-sunken hover:bg-raised"
              }`}
            >
              {fix.text}
            </button>
          );
        })}
      </div>
    </Stage>
  );
}

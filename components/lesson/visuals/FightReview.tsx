"use client";

import { useState } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import type { ExampleBoard } from "@/lib/boards/example-steps";
import { boardLabel, PICTURE_WHAT } from "@/lib/lessons/example-boards";
import { FIXES, fallenIn, fixVerdict, reviewBoard, type ReviewCase } from "@/lib/lessons/fight-review";
import type { UnitView } from "@/lib/sets/catalog";
import { Scene, Stage } from "./Stage";
import { Choice, pickLook } from "./Switches";
import { focusRegion } from "@/lib/lessons/focus-regions";

const CASES: { id: ReviewCase; label: string; tells: string }[] = [
  {
    id: "front-fell",
    label: "Your front line died first",
    tells: "Your tanks fell first (grayed out), and your back line was left with nobody to hide behind.",
  },
  {
    id: "back-fell",
    label: "Your back line died first",
    tells: "Your front line is still standing, but an enemy (outlined) went around it and took down your carry.",
  },
];

/**
 * A recommended board on the spaces our positioning rules give it after a lost fight, in two
 * switchable made-up cases: the front line fell first, or an enemy reached
 * the carry first. Fallen units are greyed, survivors stay bright, and the
 * enemy that reached the carry is outlined. Pick the fix that matches the
 * case to get a verdict. The board is real; the fight is made up: no combat
 * is simulated.
 */
export function FightReview({ alt, example, spare }: { alt: string; example: ExampleBoard | null; spare: UnitView[] }) {
  const [which, setWhich] = useState<ReviewCase>("front-fell");
  const [choice, setChoice] = useState<string | null>(null);
  const board = example ? reviewBoard(example, spare) : null;
  if (!board) {
    return (
      <Stage alt={alt}>
        <p className="text-body text-ink-muted">This set&apos;s units are not downloaded yet, so there is no example board.</p>
      </Stage>
    );
  }

  const info = CASES.find((c) => c.id === which)!;
  const fallen = fallenIn(which, board);
  const pieces: HexPiece[] = board.pieces.map((p) => ({
    row: p.row,
    col: p.col,
    fallen: fallen.has(p.unit.id),
    unit: { ...p.unit, stars: p.stars, items: p.items },
    card: <UnitInfo unit={p.unit} items={p.items} />,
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
      picture={boardLabel(example, PICTURE_WHAT.lostFight)}
      verdict={verdict ? (verdict.correct ? "good" : "poor") : null}
      caption={
        verdict ? (
          <span className="font-bold">{verdict.why}</span>
        ) : (
          <>
            {info.tells} What do you add?
          </>
        )
      }
    >
      <div {...focusRegion("fights")} className="rounded-control">
        <Choice
          label="Which lost fight"
          showLabel={false}
          stack
          value={which}
          options={CASES.map((c) => ({ id: c.id, text: c.label }))}
          onPick={(id) => {
            setWhich(id);
            setChoice(null);
          }}
        />
      </div>
      <Scene key={which} ground="arena" className="mt-3 animate-rise" region="board">
        <p className="m-0 text-center text-xs font-bold text-primary">Enemy side</p>
        <HexBoard
          className="mx-auto mt-3 max-w-md"
          pieces={pieces}
          label={`Your board after a lost fight. Fallen: ${fallenNames.join(", ")}. Still standing: ${board.pieces
            .filter((p) => !fallen.has(p.unit.id))
            .map((p) => p.unit.name)
            .join(", ")}.${which === "back-fell" && board.enemy ? ` An enemy, ${board.enemy.unit.name}, reached your carry ${carry.unit.name}.` : ""}`}
        />
        <p className="mt-2 mb-0 text-center text-xs text-ink-muted">
          Greyed: fell first{which === "back-fell" && board.enemy ? " · Outlined: the enemy that reached your carry" : ""}
        </p>
      </Scene>

        <div {...focusRegion("fixes")} className="mt-4 rounded-control">
      <h3 className="text-small font-bold text-ink-muted">What do you add?</h3>
        <div role="group" aria-label="Pick the fix" className="mt-2 grid gap-2">
          {FIXES[which].map((fix) => {
            const on = choice === fix.id;
            return (
              <button
                key={fix.id}
                type="button"
                aria-pressed={on}
                onClick={() => setChoice(fix.id)}
                className={`px-4 py-2.5 text-left text-body leading-snug ${pickLook(on, fix.correct ? "good" : "poor")}`}
              >
                {fix.text}
              </button>
            );
          })}
        </div>
      </div>
    </Stage>
  );
}

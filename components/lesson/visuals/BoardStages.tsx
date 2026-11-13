"use client";

import { useState, type ReactNode } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import type { BoardStages as Stages, StageId } from "@/lib/lessons/board-stages";
import { boardLabel } from "@/lib/lessons/example-boards";
import { listWords } from "@/lib/quizzes/makers";
import { Scene, Stage } from "./Stage";
import { Choice } from "./Switches";
import { TraitChips } from "./TraitChips";

const STEPS: { id: StageId; name: string; when: string }[] = [
  { id: "early", name: "Early", when: "Stage 2" },
  { id: "mid", name: "Mid", when: "Stage 3" },
  { id: "late", name: "Late", when: "From stage 4" },
];

/**
 * One recommended board from this set at three points of a game
 * (lib/lessons/board-stages.ts): its guide's early board, the board at the
 * end of stage 3 as its own stage walk on the Boards page has it, and the
 * saved final board. Units swapped in at each step are
 * outlined, every unit holds the items it holds at that step, and the traits
 * it switches on are listed. Units, items and spaces are the saved board's.
 */
export function BoardStages({ alt, stages }: { alt: string; stages: Stages | null }) {
  const [index, setIndex] = useState(0);
  if (!stages) {
    return (
      <Stage alt={alt}>
        <p className="text-base text-ink-muted">This set&apos;s units are not downloaded yet, so there is no example board.</p>
      </Stage>
    );
  }
  const step = STEPS[index];
  const stage = stages.stages[index];
  const before = index > 0 ? stages.stages[index - 1] : null;
  const added = stage.pieces.filter((p) => p.added);
  const carry = stage.pieces.find((p) => p.unit.id === stage.carryId);
  const carryMoved = before && before.carryId !== stage.carryId;
  const pieces: HexPiece[] = stage.pieces.map((p) => ({
    row: p.row,
    col: p.col,
    marked: p.added,
    unit: { ...p.unit, stars: p.stars, items: p.items },
    card: <UnitInfo unit={p.unit} items={p.items} />,
  }));
  const topStars = Math.max(1, ...stage.pieces.map((p) => p.stars));
  const finalCarryId = stages.stages[stages.stages.length - 1].carryId;
  const names = (list: { name: string }[]) => listWords(list.map((u) => u.name));
  const goes = (list: { name: string }[]) => `${names(list)} ${list.length === 1 ? "goes" : "go"}`;

  let caption: ReactNode;
  if (step.id === "early") {
    caption = (
      <>
        <strong>Early:</strong> the {stage.pieces.length} units this board opens with.
        {carry && carry.items.length > 0 && (carry.unit.id === finalCarryId ? <> {carry.unit.name}, the carry, holds the first items.</> : <> {carry.unit.name} holds the first items for now.</>)}
      </>
    );
  } else if (step.id === "mid") {
    caption = (
      <>
        <strong>Mid:</strong> at level {stage.level}, by the end of stage 3, {added.length === 1 ? "a unit from the final board comes in" : "units from the final board come in"} (outlined)
        {stage.removed.length > 0 ? <> and {goes(stage.removed)}</> : null}.
        {topStars > 1 && <> Upgraded units are {topStars}-star.</>}
        {carryMoved && carry && <> The items move to {carry.unit.name}.</>}
      </>
    );
  } else {
    caption = (
      <>
        <strong>Late:</strong> the finished board at level {stage.level}: the rest of its units finish it (outlined)
        {stage.removed.length > 0 ? <>, and {goes(stage.removed)}</> : null}.
        {carryMoved && carry && <> The items move to {carry.unit.name}, the carry.</>}
      </>
    );
  }

  return (
    <Stage
      alt={alt}
      picture={boardLabel(stages.board)}
      caption={caption}
      controls={
        <Choice
          label="Point in the game"
          showLabel={false}
          value={step.id}
          options={STEPS.map((s) => ({ id: s.id, text: s.name, hint: s.when }))}
          onPick={(id) => setIndex(STEPS.findIndex((s) => s.id === id))}
        />
      }
    >
      <p className="mb-2 text-sm text-ink-muted tabular">
        {stages.board.madeUp ? "Example board" : stages.board.name} · {step.name} game · {stage.pieces.length} units{added.length > 0 ? ` · ${added.length} new, outlined` : ""}
      </p>
      <Scene key={step.id} ground="arena" className="animate-rise">
        <HexBoard
          pieces={pieces}
          label={`${step.name} game board: ${names(stage.pieces.map((p) => p.unit))}.${added.length ? ` New at this step: ${names(added.map((p) => p.unit))}.` : ""}`}
        />
      </Scene>
      <TraitChips heading="Traits switched on" traits={stage.active} />
    </Stage>
  );
}

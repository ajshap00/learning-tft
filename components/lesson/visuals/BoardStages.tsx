"use client";

import { useRef, useState, type ReactNode } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import type { BoardStages as Stages, StageId } from "@/lib/lessons/board-stages";
import { boardLabel } from "@/lib/lessons/example-boards";
import { listWords } from "@/lib/quizzes/makers";
import { useFlip } from "./useFlip";
import { Scene, Stage } from "./Stage";
import { Choice } from "./Switches";
import { TraitChips } from "./TraitChips";

const STEPS: { id: StageId; name: string; when: string }[] = [
  { id: "early", name: "Early", when: "Stage 2" },
  { id: "mid", name: "Mid", when: "Swaps" },
  { id: "late", name: "Late", when: "Finished" },
];

/**
 * One recommended board from this set at three points of a game
 * (lib/lessons/board-stages.ts), following its own plan on the Recommended
 * boards page: the cheap units it opens with (end of stage 2), the board once
 * the plan's swaps are done, and the finished board. Units new at each step
 * are outlined, the units that made way are named, every unit holds the items
 * it holds at that step (the early holder's, then the carry's once it has
 * arrived), and the traits it switches on are listed. Units, items and spaces are the saved board's.
 */
export function BoardStages({ alt, stages }: { alt: string; stages: Stages | null }) {
  const [index, setIndex] = useState(0);
  // Between points in the game, units that stay slide to their new space and new units grow in where they stand.
  const boardRef = useRef<HTMLDivElement>(null);
  useFlip(boardRef, "data-piece", index, { enter: true });
  if (!stages) {
    return (
      <Stage alt={alt}>
        <p className="text-body text-ink-muted">This set&apos;s units are not downloaded yet, so there is no example board.</p>
      </Stage>
    );
  }
  const step = STEPS[index];
  const stage = stages.stages[index];
  const before = index > 0 ? stages.stages[index - 1] : null;
  const added = stage.pieces.filter((p) => p.added);
  const carry = stage.pieces.find((p) => p.unit.id === stage.carryId);
  const finalCarryId = stages.stages[stages.stages.length - 1].carryId;
  const finalCarry = stages.stages[stages.stages.length - 1].pieces.find((p) => p.unit.id === finalCarryId);
  const carryMoved = before && before.carryId !== stage.carryId && stage.carryId === finalCarryId;
  const waiting = carry && finalCarry && carry.unit.id !== finalCarry.unit.id && carry.items.length > 0;
  const topStars = Math.max(1, ...stage.pieces.map((p) => p.stars));
  const pieces: HexPiece[] = stage.pieces.map((p) => ({
    id: p.unit.id,
    row: p.row,
    col: p.col,
    marked: p.added,
    unit: { ...p.unit, stars: p.stars, items: p.items },
    card: <UnitInfo unit={p.unit} items={p.items} />,
  }));
  const names = (list: { name: string }[]) => listWords(list.map((u) => u.name));
  const costs = (list: { unit: { cost: number } }[]) => {
    const all = [...new Set(list.map((p) => p.unit.cost))].sort((a, b) => a - b);
    // "1- and 2-cost"
    return all.length === 1 ? `${all[0]}-cost` : `${listWords(all.slice(0, -1).map((c) => `${c}-`).concat(`${all[all.length - 1]}-cost`))}`;
  };
  const when = (prefix: string) => (stage.stage !== null ? `${prefix} ${stage.stage}, level ${stage.level}` : `Level ${stage.level}`);
  const madeWay =
    stage.removed.length > 0 ? (
      <>
        {" "}
        {names(stage.removed)} made way for {names(added.map((p) => p.unit))} ({costs(added)}, outlined).
      </>
    ) : added.length > 0 ? (
      <> {names(added.map((p) => p.unit))} join ({costs(added)}, outlined).</>
    ) : null;
  const items = waiting ? (
    <> {carry.unit.name} keeps the items until {finalCarry.unit.name} arrives.</>
  ) : carryMoved && carry ? (
    <> The items move to {carry.unit.name}, the carry.</>
  ) : null;

  let caption: ReactNode;
  if (step.id === "early") {
    caption = (
      <>
        <strong>{when("End of stage")}:</strong> the {stage.pieces.length} cheap units this board opens with ({costs(stage.pieces)}).
        {carry && carry.items.length > 0 && (waiting ? <> {carry.unit.name} holds the first items until {finalCarry!.unit.name} arrives.</> : <> {carry.unit.name}, the carry, holds the first items.</>)}
      </>
    );
  } else if (step.id === "mid") {
    caption = (
      <>
        <strong>{when("End of stage")}:</strong> the plan&apos;s swaps are done.{madeWay} In a game they come in one
        or two at a time, as you find each unit.
        {items}
        {topStars > 1 && <> Upgraded units are {topStars}-star.</>}
      </>
    );
  } else {
    caption = (
      <>
        <strong>{when("Stage")}:</strong> the finished board.{madeWay}
        {items}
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
          options={STEPS.map((s, i) => ({ id: s.id, text: s.name, hint: stages.stages[i].stage !== null ? `Stage ${stages.stages[i].stage}` : s.when }))}
          onPick={(id) => setIndex(STEPS.findIndex((s) => s.id === id))}
        />
      }
    >
      <p className="mb-2 text-small text-ink-muted tabular">
        {stages.board.madeUp ? "Example board" : stages.board.name} · {step.name} game · {stage.pieces.length} units{added.length > 0 ? ` · ${added.length} new, outlined` : ""}
      </p>
      <Scene ground="arena">
        <div ref={boardRef}>
        <HexBoard
          pieces={pieces}
          label={`${step.name} game board: ${names(stage.pieces.map((p) => p.unit))}.${added.length ? ` New at this step: ${names(added.map((p) => p.unit))}.` : ""}`}
        />
        </div>
      </Scene>
      <TraitChips heading="Traits switched on" traits={stage.active} />
    </Stage>
  );
}

import { finishedLevel, levelAtEndOf, type ExampleBoard, type ExamplePiece } from "@/lib/boards/example-steps";
import { stageChanges } from "@/lib/boards/stage-boards";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import { traitChips } from "./example-boards";
import type { StarterTrait } from "./starter-boards";

/**
 * One example board (lib/boards/examples) shown three times, as it grows
 * through a game: early (the guide's early board, the holder with its
 * items; the end of stage 2), mid (the board at the end of the stage where
 * its /boards stage walk swaps early units out, swaps done:
 * `ExampleBoard.transition`) and late (the saved final board, in the stage
 * the walk adds its last unit). Each step says its stage and level.
 * Every unit, item and space is the saved board's.
 */

export type StageId = "early" | "mid" | "late";

export type StagePiece = {
  unit: UnitView;
  row: number;
  col: number;
  stars: number;
  items: ItemView[];
  /** Swapped in or added at this step. */
  added: boolean;
};

export type BoardStage = {
  id: StageId;
  /** The game stage the step shows the end of (2 for the early board), or null without a stage walk. */
  stage: number | null;
  /** The level the board holds then. */
  level: number;
  pieces: StagePiece[];
  /** Units taken off the board at this step. */
  removed: UnitView[];
  /** Traits switched on at this step. */
  active: StarterTrait[];
  /** The unit holding the main items: the early holder, then the carry once it is on the board. */
  carryId: string | null;
};

export type BoardStages = { board: { id: string; name: string; madeUp: boolean }; stages: BoardStage[] };

export function boardStagesFrom(board: ExampleBoard): BoardStages {
  const walk = board.walk;
  // Walk stage indexes are game stages from 2 ("Stages 1-2" ends with stage 2).
  const gameStage = (index: number) => index + 2;
  const lastAdded = walk ? Math.max(0, ...walk.arrivals.filter((a) => board.final.pieces.some((p) => p.unit.id === a.id)).map((a) => a.stage)) : null;
  const steps: { id: StageId; stage: number | null; pieces: ExamplePiece[]; level: number; traits: ExampleBoard["final"]["traits"] }[] = [
    { ...board.early, id: "early", stage: walk ? 2 : null, level: walk ? Math.max(board.early.pieces.length, levelAtEndOf(walk, 0)) : board.early.level },
    { ...board.transition, id: "mid", stage: walk ? gameStage(board.transitionStage) : null },
    { ...board.final, id: "late", stage: lastAdded !== null ? gameStage(lastAdded) : null, level: walk ? finishedLevel(board) : board.final.level },
  ];
  const holds = (pieces: ExamplePiece[], id: string | null) => (id && pieces.some((p) => p.unit.id === id) ? id : null);
  return {
    board: { id: board.id, name: board.name, madeUp: board.madeUp },
    stages: steps.map((step, i) => {
      const before = i > 0 ? steps[i - 1].pieces : [];
      const { added, removed } = stageChanges(before, step.pieces);
      return {
        id: step.id,
        stage: step.stage,
        level: step.level,
        pieces: step.pieces.map(({ unit, row, col, stars, items }) => ({
          unit,
          row,
          col,
          stars,
          items,
          added: i > 0 && added.includes(unit.id),
        })),
        removed: before.filter((b) => removed.includes(b.unit.id)).map((b) => b.unit),
        active: traitChips(step.traits),
        carryId: holds(step.pieces, board.carryId) ?? holds(step.pieces, board.holderId),
      };
    }),
  };
}

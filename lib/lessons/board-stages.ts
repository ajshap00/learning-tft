import type { ExampleBoard, ExamplePiece } from "@/lib/boards/example-steps";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import { traitChips } from "./example-boards";
import type { StarterTrait } from "./starter-boards";

/**
 * One example board (lib/boards/examples) shown three times, as it grows
 * through a game: early (the guide's early board, the holder with its
 * items), mid (the early units still on the final board plus final units up
 * to the stage 3 level, on their saved spaces) and late (the saved final
 * board). Every unit, item and space is the saved board's.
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
  /** Level the step needs. */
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
  const steps: { id: StageId; pieces: ExamplePiece[]; level: number; traits: ExampleBoard["final"]["traits"] }[] = [
    { ...board.early, id: "early" },
    { ...board.mid, id: "mid" },
    { ...board.final, id: "late" },
  ];
  const holds = (pieces: ExamplePiece[], id: string | null) => (id && pieces.some((p) => p.unit.id === id) ? id : null);
  return {
    board: { id: board.id, name: board.name, madeUp: board.madeUp },
    stages: steps.map((step, i) => {
      const before = i > 0 ? steps[i - 1].pieces : [];
      const ids = new Set(step.pieces.map((p) => p.unit.id));
      return {
        id: step.id,
        level: step.level,
        pieces: step.pieces.map(({ unit, row, col, stars, items }) => ({
          unit,
          row,
          col,
          stars,
          items,
          added: i > 0 && !before.some((b) => b.unit.id === unit.id),
        })),
        removed: before.filter((b) => !ids.has(b.unit.id)).map((b) => b.unit),
        active: traitChips(step.traits),
        carryId: holds(step.pieces, board.carryId) ?? holds(step.pieces, board.holderId),
      };
    }),
  };
}

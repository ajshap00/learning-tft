import type { Place } from "./sandbox";

/** How far (in CSS pixels) a press must travel before it counts as a drag; anything less is a plain click or tap. */
export const DRAG_THRESHOLD = 6;

type Point = { x: number; y: number };

/** True once the pointer has moved at least `threshold` pixels from where it was pressed. */
export function movedEnough(from: Point, to: Point, threshold = DRAG_THRESHOLD): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) >= threshold;
}

/** Where a dragged unit or item can land: a board space, a bench slot, or the shop (to sell). */
export type DropTarget = Place | { at: "sell" };

/** The `data-drop` value for a target: "board:2:3", "bench:4" or "sell". */
export function dropId(target: DropTarget): string {
  if (target.at === "board") return `board:${target.row}:${target.col}`;
  if (target.at === "bench") return `bench:${target.slot}`;
  return "sell";
}

/** Reads a `data-drop` value back; anything else (or nothing) is no target. */
export function parseDrop(id: string | null | undefined): DropTarget | null {
  if (!id) return null;
  if (id === "sell") return { at: "sell" };
  const board = /^board:(\d+):(\d+)$/.exec(id);
  if (board) return { at: "board", row: Number(board[1]), col: Number(board[2]) };
  const bench = /^bench:(\d+)$/.exec(id);
  if (bench) return { at: "bench", slot: Number(bench[1]) };
  return null;
}

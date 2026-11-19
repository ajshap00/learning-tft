import type { PracticePlan } from "@/content/lessons/practice";
import { createSandbox, seededRng, type Place, type SandboxState } from "@/lib/game/sandbox";
import { getLessonArt } from "@/lib/lessons/art";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";

/** The current set and the practice round's kit, screen and board, as the lesson pages hand them to the coach. */
export const lookup = getSetLookup(currentSetNumber())!;
export const kit = toSandboxKit(lookup);
export const screen = toDemoScreen(lookup)!;
// The board as the page hands it to the coach (lean: lib/boards/example-steps `leanExample`), the same one the practice need picks.
export const example = getLessonArt().boards.practice!;
export const ctx = { kit, screen, example };

/** A plan's opening position. */
export function start(plan: PracticePlan): SandboxState {
  return createSandbox(kit, plan.setup!, seededRng(plan.seed ?? 1));
}

/** Where a unit stands (board first, then bench), optionally at a star level. */
export function placeOf(s: SandboxState, unitId: string, stars?: number): Place {
  const onBoard = s.board.find((p) => p.unit.id === unitId && (stars === undefined || p.stars === stars));
  if (onBoard) return { at: "board", row: onBoard.row, col: onBoard.col };
  const slot = s.bench.findIndex((p) => p?.unit.id === unitId && (stars === undefined || p.stars === stars));
  if (slot < 0) throw new Error(`${unitId} is not owned`);
  return { at: "bench", slot };
}

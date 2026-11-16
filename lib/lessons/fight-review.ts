import type { ExampleBoard } from "@/lib/boards/example-steps";
import type { ItemView, UnitView } from "@/lib/sets/catalog";

/**
 * The fight review picture's logic: a recommended board (lib/boards/examples)
 * on the spaces our positioning rules give it after a lost fight, in two made-up cases (front line
 * fell first, or back line fell first), which units fell, and the fix that
 * matches each case. The board is real; the fight is not: no combat is
 * simulated, the cases are scripted. Roles by those spaces: the board's
 * tank and carry, front units in the front two rows, back units behind.
 */

export type ReviewCase = "front-fell" | "back-fell";

export type ReviewPiece = { unit: UnitView; row: number; col: number; stars: number; items: ItemView[]; role: "tank" | "carry" | "front" | "back" };

export type ReviewBoard = {
  pieces: ReviewPiece[];
  /** The enemy unit that reached your carry (shown in the back-line case). */
  enemy: { unit: UnitView; row: number; col: number } | null;
};

const COLS = 7;
const dearFirst = (a: UnitView, b: UnitView) => b.cost - a.cost || a.name.localeCompare(b.name);

/**
 * The saved final board with roles, and an enemy (the dearest melee unit not
 * on the board) on the free space nearest the carry in the row in front of it.
 * Null without a carry, a tank, or a unit in front.
 */
export function reviewBoard(board: ExampleBoard, spare: readonly UnitView[]): ReviewBoard | null {
  const pieces: ReviewPiece[] = board.final.pieces.map(({ unit, row, col, stars, items }) => ({
    unit,
    row,
    col,
    stars,
    items,
    role: unit.id === board.carryId ? "carry" : unit.id === board.tankId ? "tank" : row <= 1 ? "front" : "back",
  }));
  const carry = pieces.find((p) => p.role === "carry");
  if (!carry || !pieces.some((p) => p.role === "tank")) return null;
  const used = new Set(pieces.map((p) => p.unit.id));
  const enemyUnit = [...spare].filter((u) => !used.has(u.id) && !u.ranged).sort(dearFirst)[0] ?? null;
  const taken = new Set(pieces.map((p) => `${p.row}-${p.col}`));
  const row = Math.max(0, carry.row - 1);
  const col = [0, 1, -1, 2, -2, 3, -3].map((d) => carry.col + d).find((c) => c >= 0 && c < COLS && !taken.has(`${row}-${c}`));
  const enemy = enemyUnit && col !== undefined ? { unit: enemyUnit, row, col } : null;
  return { pieces, enemy };
}

/** Ids of your units that fell first in this case. */
export function fallenIn(which: ReviewCase, board: ReviewBoard): Set<string> {
  const front = (p: ReviewPiece) => p.role === "tank" || p.role === "front";
  return new Set(board.pieces.filter((p) => (which === "front-fell" ? front(p) : p.role === "carry")).map((p) => p.unit.id));
}

export type Fix = { id: string; text: string; correct: boolean; why: string };

export const FIXES: Record<ReviewCase, Fix[]> = {
  "front-fell": [
    {
      id: "tougher-front",
      text: "A tougher front unit, or a defensive item on your tank",
      correct: true,
      why: "Right: the front gave way first, so strengthen the front. Your damage dealers need that time to work.",
    },
    {
      id: "more-damage",
      text: "Another damage dealer in the back",
      correct: false,
      why: "Your back line never got the time to work. With no front to hide behind, more damage falls just as fast.",
    },
    {
      id: "carry-forward",
      text: "Move your carry to the front row",
      correct: false,
      why: "That puts your damage dealer where the hits land. Strengthen the front instead.",
    },
  ],
  "back-fell": [
    {
      id: "protect-carry",
      text: "Move your carry away from that side, next to a tough unit",
      correct: true,
      why: "Right: your front held, but an enemy went around it to your carry. Move the carry, or put a unit there to guard it.",
    },
    {
      id: "front-item",
      text: "A defensive item for your main tank",
      correct: false,
      why: "Your front line held. The enemy went around it, so a tougher tank does not stop that.",
    },
    {
      id: "more-back",
      text: "More damage dealers in the back row",
      correct: false,
      why: "Your carry would still stand where the enemy gets in. Protect it first.",
    },
  ],
};

export function fixVerdict(which: ReviewCase, fixId: string): Fix | undefined {
  return FIXES[which].find((f) => f.id === fixId);
}

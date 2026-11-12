import type { UnitView } from "@/lib/sets/catalog";

/**
 * The fight review picture's logic: your board after a lost fight, in two
 * made-up cases (front line fell first, or back line fell first), which
 * units fell, and the fix that matches each case. Roles by range and cost,
 * never by name. No combat is simulated: the cases are scripted.
 */

export type ReviewCase = "front-fell" | "back-fell";

export type ReviewPiece = { unit: UnitView; row: number; col: number; role: "tank" | "carry" | "front" | "back" };

export type ReviewBoard = {
  pieces: ReviewPiece[];
  /** The enemy unit that reached your carry (shown in the back-line case). */
  enemy: { unit: UnitView; row: number; col: number } | null;
};

const FRONT_ROW = 0;
const BACK_ROW = 3;
const FRONT_COLS = [3, 2, 4, 1];
/** The carry stands at the edge of the back row; other ranged units fill toward the middle. */
const BACK_COLS = [6, 4, 2];
/** Units on the board, besides the enemy. */
const SIZE = 6;

const dearFirst = (a: UnitView, b: UnitView) => b.cost - a.cost || a.name.localeCompare(b.name);

/** Melee in front (dearest is the tank), ranged behind (dearest is the carry), and an enemy beside the carry. */
export function reviewBoard(units: readonly UnitView[], spare: readonly UnitView[]): ReviewBoard | null {
  const unique = units.filter((u, i) => units.findIndex((v) => v.id === u.id) === i);
  const melee = unique.filter((u) => !u.ranged).sort(dearFirst).slice(0, FRONT_COLS.length);
  const ranged = unique.filter((u) => u.ranged).sort(dearFirst).slice(0, Math.min(BACK_COLS.length, SIZE - melee.length));
  if (melee.length === 0 || ranged.length === 0) return null;
  const pieces: ReviewPiece[] = [
    ...melee.map((unit, i) => ({ unit, row: FRONT_ROW, col: FRONT_COLS[i], role: i === 0 ? ("tank" as const) : ("front" as const) })),
    ...ranged.map((unit, i) => ({ unit, row: BACK_ROW, col: BACK_COLS[i], role: i === 0 ? ("carry" as const) : ("back" as const) })),
  ];
  const used = new Set(pieces.map((p) => p.unit.id));
  const enemyUnit = [...spare].filter((u) => !used.has(u.id) && !u.ranged).sort(dearFirst)[0] ?? null;
  // The enemy stands in the row in front of the carry, at the board's edge.
  const enemy = enemyUnit ? { unit: enemyUnit, row: BACK_ROW - 1, col: BACK_COLS[0] } : null;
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

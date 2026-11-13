import type { ItemView, UnitView } from "@/lib/sets/catalog";
import type { DemoTrait } from "@/lib/sets/trait-rows";

/**
 * Example boards for teaching (lesson pictures, the game screen picture, the
 * practice round), as plain data: no functions, so they can be handed to
 * client components. Every unit, item and space comes from one saved
 * recommended board (data/sets/<set>/meta-boards.json) or its guide's early
 * board; the pictures never compose a board of their own. Built on the server
 * by ./examples; this file holds the types and the pure steps a picture may
 * also work out in the browser (the board at any level).
 */

export type ExamplePiece = {
  unit: UnitView;
  row: number;
  col: number;
  stars: number;
  items: ItemView[];
  /**
   * The space is the saved board's. False only for an early unit the final
   * board drops: the guide saves no spaces for its early board, so those
   * stand where lib/boards/derive `placeUnits` lays units out.
   */
  savedHex: boolean;
};

export type ExampleStepId = "early" | "mid" | "final";

export type ExampleStep = {
  id: ExampleStepId;
  /** The level this step needs (one team space per unit; boards with wider units never qualify). */
  level: number;
  pieces: ExamplePiece[];
  /** The whole trait list for these units (lib/sets/trait-rows), counting emblems the units hold; pictures cut it to what they show. */
  traits: DemoTrait[];
};

export type ExampleBoard = {
  /** The saved board's id (meta-boards.json), or "made-up" for the fallback. */
  id: string;
  name: string;
  popularity: number;
  /**
   * Only for a set with no saved boards at all: the old made-up board
   * (lib/sets/demo-screen `madeUpExampleBoard`), labelled "Example board".
   */
  madeUp: boolean;
  carryId: string;
  /** The melee unit (not the carry) holding the most saved items, at least two; null when none does. */
  tankId: string | null;
  /** The guide's early item holder, when the guide names one. */
  holderId: string | null;
  /** The guide's early board: its units, each unit the guide gives items early holding them. */
  early: ExampleStep;
  /** The board at `midLevel` (see `stepAt`), at round `midRound`. */
  mid: ExampleStep;
  /** The saved final board, as saved. */
  final: ExampleStep;
  midLevel: number;
  /** The round the mid step stands for: the one after the board reaches `midLevel` ("3-3"). */
  midRound: string;
  /** Parts of saved items not yet built at the mid step: the carry's last item and the tank's second. */
  midParts: ItemView[];
  /** Final units that are not early units still on the board, in the order they join: cheaper first, then units that hold items, then saved order. */
  joinOrder: string[];
  /** Shop odds per level (level 1 first, costs 1 to 5), or null: a unit only joins at a level whose shop can offer its cost. */
  odds: number[][] | null;
  /** Why the board is not a general example (empty: it qualifies). Made-up boards list "made up". */
  problems: string[];
};

/** Highest star level shown before the final board: 3-stars are a late-game goal. */
export const MID_MAX_STARS = 2;

/** Whether the shop can offer a unit of this cost at this level (any cost without saved odds). */
export function offeredAt(odds: number[][] | null, level: number, cost: number): boolean {
  if (!odds || odds.length === 0) return true;
  const row = odds[Math.min(Math.max(level, 1), odds.length) - 1];
  return (row?.[cost - 1] ?? 0) > 0;
}

/** Early pieces in the order they fill a smaller board: the holder, then units the final board keeps, then the rest. */
export function earlyOrder(board: Pick<ExampleBoard, "early" | "final" | "holderId">): ExamplePiece[] {
  const kept = new Set(board.final.pieces.map((p) => p.unit.id));
  const rank = (p: ExamplePiece) => (p.unit.id === board.holderId ? 0 : kept.has(p.unit.id) ? 1 : 2);
  return board.early.pieces.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map((x) => x.p);
}

/** The carry's saved item still waiting as parts on the mid board: its last item made from two parts. */
export function waitingItem(items: ItemView[]): ItemView | null {
  return [...items].reverse().find((i) => i.recipe !== null && !i.isComponent) ?? null;
}

/**
 * The board at a level, as a subset of the saved board (never a new
 * composition):
 * - up to the early board's size: the guide's early units (`earlyOrder`), the holder with its guide items;
 * - below the final board's level: the early units still on the final board, then final units in
 *   `joinOrder` whose cost the shop offers at that level, each on its saved space, stars capped at
 *   `MID_MAX_STARS`; the carry holds its saved items but the last (`waitingItem`), the tank its first;
 *   without the carry, the early holder (when it stays) keeps its guide items;
 * - from the final board's level: the final board as saved.
 */
export function stepAt(board: Pick<ExampleBoard, "early" | "final" | "holderId" | "joinOrder" | "odds" | "carryId" | "tankId">, level: number): ExamplePiece[] {
  if (level >= board.final.level) return board.final.pieces;
  if (level <= board.early.pieces.length) return earlyOrder(board).slice(0, Math.max(0, level));
  const finalById = new Map(board.final.pieces.map((p) => [p.unit.id, p]));
  const earlyIds = board.early.pieces.map((p) => p.unit.id);
  const chosen: ExamplePiece[] = earlyIds.flatMap((id) => (finalById.has(id) ? [finalById.get(id)!] : []));
  for (const id of board.joinOrder) {
    if (chosen.length >= level) break;
    const piece = finalById.get(id);
    if (piece && !chosen.includes(piece) && offeredAt(board.odds, level, piece.unit.cost)) chosen.push(piece);
  }
  const carryHere = chosen.some((p) => p.unit.id === board.carryId);
  const holderEarly = board.early.pieces.find((p) => p.unit.id === board.holderId);
  return chosen.map((p) => {
    let items: ItemView[] = [];
    if (p.unit.id === board.carryId) {
      const waiting = waitingItem(p.items);
      items = waiting ? p.items.filter((i) => i !== waiting) : p.items.slice(0, -1);
    } else if (p.unit.id === board.tankId) items = p.items.slice(0, 1);
    else if (!carryHere && p.unit.id === board.holderId && holderEarly) items = holderEarly.items;
    return { ...p, stars: Math.min(p.stars, MID_MAX_STARS), items };
  });
}

/**
 * The board without what a client picture does not use, to keep the page
 * small: the mid step's pieces (`stepAt` works them out again) and, unless
 * `traits` is set, the steps' trait lists.
 */
export function leanExample(board: ExampleBoard, { traits = false }: { traits?: boolean } = {}): ExampleBoard {
  const step = (s: ExampleStep, keepPieces = true): ExampleStep => ({ ...s, pieces: keepPieces ? s.pieces : [], traits: traits ? s.traits : [] });
  return { ...board, early: step(board.early), mid: step(board.mid, false), final: step(board.final) };
}

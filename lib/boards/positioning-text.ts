import type { BoardPiece } from "./derive";
import type { Hex, Layout, Side } from "./positioning";

/**
 * The positioning board as the Boards panel and the starter-boards lesson
 * draw it: every unit's hex and role, from its layout (lib/boards/positioning).
 * Built on the server (lib/boards/detail) so the browser gets spots, not the
 * rules behind them. The stage boards above it (Early, Mid, Late) come from
 * ./stage-boards.
 */

/** One unit on the board. */
export type GuidedUnit = {
  /** Index of the unit in the board's `pieces`. */
  piece: number;
  /** The hex it stands on, as a list (one hex for every unit, a unit that takes two team spaces too). */
  hexes: Hex[];
  role: "carry" | "tank" | null;
};

export type GuidedLayout = {
  side: Side;
  units: GuidedUnit[];
};

/** A board's positioning, from its layout and its pieces (in the layout's input order, as lib/boards/derive builds them). */
export function guidedLayout(board: { pieces: readonly Pick<BoardPiece, "unit" | "items">[]; layout: Layout }): GuidedLayout {
  const { layout } = board;
  const indexOf = (id: string | null) => (id === null ? null : (layout.placements.find((p) => p.unitId === id)?.index ?? null));
  const carry = indexOf(layout.carryId);
  const tank = indexOf(layout.tankId);
  return {
    side: layout.side,
    units: layout.placements.map((p) => ({
      piece: p.index,
      hexes: p.hexes,
      role: p.index === carry ? ("carry" as const) : p.index === tank ? ("tank" as const) : null,
    })),
  };
}

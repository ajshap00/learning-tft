import type { ItemStatKind } from "@/lib/sets/catalog";
import { isTankRole, type UnitRole } from "@/lib/sets/roles";

/**
 * Presentation helpers for a board's details (no wording changes: they only
 * decide which words are drawn louder).
 */

/**
 * A board's traits in the order its details show them: switched-on traits
 * first, and among them the traits with steps (the board's real synergies,
 * "Vanguard 4") before one-unit unique traits, which the game lists first by
 * their gold colour but which say little about how the board is built. The
 * saved order is kept within each group.
 */
export function traitsForDetails<T extends { active: boolean; breakpoints?: number[] }>(traits: T[]): T[] {
  const group = (t: T) => (t.active ? ((t.breakpoints?.length ?? 0) > 1 ? 0 : 1) : 2);
  return traits.map((t, i) => ({ t, i })).sort((a, b) => group(a.t) - group(b.t) || a.i - b.i).map(({ t }) => t);
}

/** What `itemsCarryId` reads from a board piece: the unit's game role and its items' stat kind. */
type HolderPiece = { unit: { id: string; role?: UnitRole }; items: readonly { statKind?: ItemStatKind }[] };

/**
 * The unit the Items panel marks "Carry": the unit a board's damage items go
 * to (what the items lesson and the board-carry quiz teach). Usually the
 * board's carry; but when that carry is a tank (its game role) holding no
 * damage item, the unit holding the most damage items (the first in board
 * order on a tie), or null when no unit holds one: the tank is then marked
 * "Tank", never "Carry". Only the marking moves: the board's `carry` (its
 * art, name and id) stays the saved one.
 */
export function itemsCarryId(pieces: readonly HolderPiece[], carryId: string): string | null {
  const damage = (p: HolderPiece) => p.items.filter((i) => i.statKind === "offensive").length;
  const carry = pieces.find((p) => p.unit.id === carryId);
  if (!carry || !isTankRole(carry.unit) || damage(carry) > 0) return carryId;
  const best = pieces.reduce<HolderPiece | null>((top, p) => (damage(p) > (top ? damage(top) : 0) ? p : top), null);
  return best ? best.unit.id : null;
}

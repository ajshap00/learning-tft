import type { TraitView, UnitView } from "./catalog";
import { byTier, tierAt, type TraitTier } from "./tiers";

/**
 * The trait list of a game picture. Kept apart from demo-screen.ts so the
 * browser (the practice round updates it as units move) does not load the
 * server-side scene builder.
 */

/** A unit in a trait's member list (the same fields as the trait card's). */
export type TraitMember = Pick<UnitView, "id" | "name" | "cost" | "portraitUrl" | "splashUrl">;

export type DemoTrait = TraitView & {
  count: number;
  /** Units needed for the next step, or null at the last step. */
  nextAt: number | null;
  /** Switched on: the count reached the first breakpoint. */
  active: boolean;
  /** The badge colour at this count ("inactive" below the first breakpoint). */
  tier: TraitTier;
  /** Every unit in the set with this trait (one per name). */
  members: TraitMember[];
  /** IDs of the members in the picture. */
  onBoard: string[];
};

/**
 * The trait list for a board: each trait the fielded units carry, counting
 * each different unit once, with how many more the next step needs. In the
 * game's order: brightest tier first, then by count (inactive traits last). Shared by the still picture and the
 * practice round, where it updates as units move. `limit` cuts only inactive rows: every switched-on trait is
 * listed, however many there are, so a picture never hides a trait the board has on.
 */
export function traitRows(fielded: UnitView[], traits: TraitView[], units: TraitMember[], limit = 7): DemoTrait[] {
  const onBoard = new Set(fielded.map((u) => u.id));
  const counts = new Map<string, number>();
  for (const id of onBoard) {
    const unit = fielded.find((u) => u.id === id);
    for (const trait of unit?.traits ?? []) counts.set(trait.id, (counts.get(trait.id) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([id, count]) => {
      const trait = traits.find((t) => t.id === id);
      if (!trait) return null;
      const members = units
        .filter((u) => trait.unitIds.includes(u.id))
        .map(({ id: unitId, name, cost, portraitUrl, splashUrl }) => ({ id: unitId, name, cost, portraitUrl, splashUrl }));
      return {
        ...trait,
        count,
        nextAt: trait.breakpoints.find((n) => n > count) ?? null,
        active: trait.breakpoints.length > 0 && count >= trait.breakpoints[0],
        tier: tierAt(trait, count),
        members,
        onBoard: members.filter((m) => onBoard.has(m.id)).map((m) => m.id),
      };
    })
    .filter((t): t is DemoTrait => t !== null)
    .sort(byTier)
    // byTier puts inactive rows last, so this keeps every active row and fills up to `limit` with inactive ones.
    .filter((t, i) => t.active || i < limit);
}

/** The highest breakpoint the count has reached (index into `breakpoints`), or -1 when none. */
export function reachedStep(breakpoints: number[], count: number): number {
  let reached = -1;
  breakpoints.forEach((n, i) => {
    if (count >= n) reached = i;
  });
  return reached;
}

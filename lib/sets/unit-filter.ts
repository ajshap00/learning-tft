import type { TraitView, UnitView } from "./catalog";

/**
 * The cheat sheet's unit filters: a trait (its id) and a cost. Empty values filter nothing. Finding a unit by
 * name is the page's one search (components/guide/CheatSheetSearch).
 */
export type UnitFilter = { trait: string | null; cost: number | null };

export const NO_UNIT_FILTER: UnitFilter = { trait: null, cost: null };

/** True when any filter is set. */
export function isFiltering(filter: UnitFilter): boolean {
  return filter.trait !== null || filter.cost !== null;
}

/**
 * The units that pass every filter, in their given order: the picked trait's
 * members (the trait's own unit list, so forms that share it count) and the
 * picked cost. Pure, so the page and tests share it.
 */
export function filterUnits(units: UnitView[], traits: TraitView[], filter: UnitFilter): UnitView[] {
  const members = filter.trait ? new Set(traits.find((t) => t.id === filter.trait)?.unitIds ?? []) : null;
  return units.filter((u) => (!members || members.has(u.id)) && (filter.cost === null || u.cost === filter.cost));
}

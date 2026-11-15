import type { TraitView, UnitView } from "./catalog";

/** The cheat sheet's unit filters: a trait (its id), a cost, and typed text. Empty values filter nothing. */
export type UnitFilter = { trait: string | null; cost: number | null; text: string };

export const NO_UNIT_FILTER: UnitFilter = { trait: null, cost: null, text: "" };

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .trim();

/** True when any filter is set. */
export function isFiltering(filter: UnitFilter): boolean {
  return filter.trait !== null || filter.cost !== null || filter.text.trim() !== "";
}

/**
 * The units that pass every filter, in their given order: the picked trait's
 * members (the trait's own unit list, so forms that share it count), the
 * picked cost, and text found in the unit's name, a trait name or its
 * ability's name. Pure, so the page and tests share it.
 */
export function filterUnits(units: UnitView[], traits: TraitView[], filter: UnitFilter): UnitView[] {
  const members = filter.trait ? new Set(traits.find((t) => t.id === filter.trait)?.unitIds ?? []) : null;
  const q = fold(filter.text);
  return units.filter(
    (u) =>
      (!members || members.has(u.id)) &&
      (filter.cost === null || u.cost === filter.cost) &&
      (q === "" || [u.name, ...u.traits.map((t) => t.name), u.ability?.name ?? ""].some((s) => fold(s).includes(q))),
  );
}

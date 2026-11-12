import { ITEM_GROUP_ORDER, type ItemGroup } from "@/config/items";

/** The set's special parts by job, from set-details.json `specialParts`. */
export type SpecialParts = { pan?: string; spatula?: string };

type Sortable = { id: string; name: string; recipe: readonly { id: string }[] | null };

/** Which group an item lists in: by the special parts in its recipe (none: ordinary). A special part itself lists with its own group's items' parts last, see `sortParts`. */
export function itemGroup(item: Sortable, special: SpecialParts): ItemGroup {
  const parts = (item.recipe ?? []).map((p) => p.id);
  const pan = parts.filter((p) => p === special.pan).length;
  const spatula = parts.filter((p) => p === special.spatula).length;
  if (pan + spatula >= 2) return "two-special";
  if (pan === 1) return "pan";
  if (spatula === 1) return "spatula";
  return "ordinary";
}

/** A name as it sorts: ignoring letter case and a leading "The". */
const sortName = (name: string) => name.replace(/^the\s+/i, "");
const byName = (a: { name: string }, b: { name: string }) =>
  sortName(a.name).localeCompare(sortName(b.name), "en", { sensitivity: "base" });

/**
 * Items in the site's one list order: ordinary items A to Z, then pan items,
 * then spatula items, then items made from two special parts (config/items.ts).
 * Lists with an order of their own (a unit's recommended items, "Made from",
 * "Best on") do not use this.
 */
export function sortItems<T extends Sortable>(items: readonly T[], special: SpecialParts): T[] {
  const rank = (item: T) => ITEM_GROUP_ORDER.indexOf(itemGroup(item, special));
  return [...items].sort((a, b) => rank(a) - rank(b) || byName(a, b));
}

/** Item parts A to Z, the frying pan and then the spatula last. */
export function sortParts<T extends { id: string; name: string }>(parts: readonly T[], special: SpecialParts): T[] {
  const rank = (part: T) => (part.id === special.pan ? 1 : part.id === special.spatula ? 2 : 0);
  return [...parts].sort((a, b) => rank(a) - rank(b) || byName(a, b));
}

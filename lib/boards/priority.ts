/**
 * The two compact priority rows under a board's "How to play it" (owner,
 * 2026-11-16), replacing the old "Carousel, best first" and "Augments that
 * suit it" lines. Pure: item facts come from the caller, names from the data.
 */

/** How many components the carousel row shows. */
export const CAROUSEL_SHOWN = 3;
/** Weight of each component the carry's items need, and the main tank's. */
export const CAROUSEL_WEIGHT = { carry: 2, tank: 1 } as const;

/** A finished item as the carousel rule reads it: its two components' ids, in recipe order. */
export type PriorityItem = { recipe: readonly { id: string }[] | null };

/**
 * The carousel's top components, best first: each component the carry's items are built from counts
 * `CAROUSEL_WEIGHT.carry`, each one the main tank's items need counts `CAROUSEL_WEIGHT.tank`; the highest
 * total first, ties in the order the carry's items list them (its first item's components first), then
 * the tank's. Only ids `isComponent` accepts (plain components, never finished items or special parts).
 * Example: Tear+Tear, Rod+Tear and Rod+Gloves on the carry give Tear, Rod, Gloves.
 */
export function carouselPriority(carryItems: readonly PriorityItem[], tankItems: readonly PriorityItem[], isComponent: (id: string) => boolean): string[] {
  const score = new Map<string, { total: number; at: number }>();
  const add = (items: readonly PriorityItem[], weight: number) => {
    for (const item of items) {
      for (const part of item.recipe ?? []) {
        if (!isComponent(part.id)) continue;
        const s = score.get(part.id) ?? { total: 0, at: score.size };
        s.total += weight;
        score.set(part.id, s);
      }
    }
  };
  add(carryItems, CAROUSEL_WEIGHT.carry);
  add(tankItems, CAROUSEL_WEIGHT.tank);
  return [...score.entries()]
    .sort(([, a], [, b]) => b.total - a.total || a.at - b.at)
    .slice(0, CAROUSEL_SHOWN)
    .map(([id]) => id);
}

/** The three augment kinds the row shows, each once. */
export const AUGMENT_CATEGORIES = ["ITEMS", "COMBAT", "ECON"] as const;
export type AugmentCategory = (typeof AUGMENT_CATEGORIES)[number];
/** How each kind reads on the row. */
export const AUGMENT_CATEGORY_LABEL: Record<AugmentCategory, string> = { ITEMS: "Items", COMBAT: "Combat", ECON: "Economy" };

/** Source augment kinds that count as one of the three (an emblem augment hands out an item). */
const KIND_TO_CATEGORY: Record<string, AugmentCategory> = { ITEMS: "ITEMS", EMBLEM: "ITEMS", COMBAT: "COMBAT", ECON: "ECON" };

/**
 * The augment row's order: the board's own augment kinds, best first (the notes' ranked groups, else the
 * guide's list), mapped to Items, Combat and Economy; kinds the data leaves out follow in the plan's usual
 * order: a fast board Economy, Items, Combat; a reroll board Combat, Items, Economy; a board whose carry needs
 * specific items (`itemsFirst`) moves Items to the front of that usual order.
 */
export function augmentPriority({
  ranked,
  plan,
  itemsFirst = false,
}: {
  /** Source kinds, best first (the notes' groups flattened, else the guide's kinds). */
  ranked: readonly string[];
  plan: "fast" | "reroll" | null;
  itemsFirst?: boolean;
}): AugmentCategory[] {
  const usual: AugmentCategory[] = plan === "reroll" ? ["COMBAT", "ITEMS", "ECON"] : ["ECON", "ITEMS", "COMBAT"];
  const fallback: AugmentCategory[] = itemsFirst ? ["ITEMS", ...usual.filter((k) => k !== "ITEMS")] : usual;
  const fromData = ranked.flatMap((k) => (KIND_TO_CATEGORY[k] ? [KIND_TO_CATEGORY[k]] : []));
  return [...new Set([...fromData, ...fallback])];
}

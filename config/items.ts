/**
 * The order items are listed in (lib/sets/item-order.ts): ordinary items
 * first, then the items made with the frying pan, then those made with the
 * spatula, then the items made from two special parts (team size items).
 * Each group is A to Z. Which part is the pan and which the spatula is set
 * data (set-details.json `specialParts`).
 */
export const ITEM_GROUP_ORDER = ["ordinary", "pan", "spatula", "two-special"] as const;
export type ItemGroup = (typeof ITEM_GROUP_ORDER)[number];

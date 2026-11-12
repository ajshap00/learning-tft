/**
 * Each unit's recommended items and each item's best holders, from MetaTFT's
 * per-unit item data (api-hc.metatft.com/tft-comps-api/unit_items_processed:
 * `units[unit].items` is an ordered list of item ids per unit, and
 * `itemNames[item].units` an ordered list of unit ids per item). Facts only:
 * ids in the site's order, nothing else. Pure: the caller passes the
 * response and what the set data knows.
 *
 * Kept: units of the set (with traits), items of the set whose kind a player
 * builds or holds as a whole item (finished, emblem, tactician's, radiant,
 * artifact; no parts or consumables), each list without repeats and cut to
 * five. A radiant item with no holders of its own takes its base item's
 * (the same item upgraded), marked `fromBase`.
 */
export const MAX_LIST = 5;
export const ITEM_KINDS = new Set(["finished", "emblem", "tactician", "radiant", "artifact"]);

/**
 * @param {{ units?: Record<string, { items?: { itemName: string }[] }>, itemNames?: Record<string, { units?: { unit: string }[] }> }} raw
 * @param {{ unitIds: Set<string>, items: Map<string, { category?: string, radiantOf?: string }> }} set
 */
export function buildUnitItems(raw, set) {
  const dropped = { items: new Set(), units: new Set() };
  const units = {};
  for (const [unitId, entry] of Object.entries(raw?.units ?? {})) {
    if (!set.unitIds.has(unitId)) {
      dropped.units.add(unitId);
      continue;
    }
    const list = [];
    for (const { itemName } of entry?.items ?? []) {
      const item = set.items.get(itemName);
      if (!item) dropped.items.add(itemName);
      else if (ITEM_KINDS.has(item.category) && !list.includes(itemName)) list.push(itemName);
      if (list.length === MAX_LIST) break;
    }
    if (list.length > 0) units[unitId] = list;
  }

  const itemUsers = {};
  for (const [itemId, entry] of Object.entries(raw?.itemNames ?? {})) {
    const item = set.items.get(itemId);
    if (!item || !ITEM_KINDS.has(item.category) || item.category === "tactician") continue;
    const list = [];
    for (const { unit } of entry?.units ?? []) {
      if (!set.unitIds.has(unit)) dropped.units.add(unit);
      else if (!list.includes(unit)) list.push(unit);
      if (list.length === MAX_LIST) break;
    }
    if (list.length > 0) itemUsers[itemId] = { units: list };
  }
  for (const [itemId, item] of set.items) {
    if (item.category !== "radiant" || itemUsers[itemId] || !item.radiantOf || !itemUsers[item.radiantOf]) continue;
    itemUsers[itemId] = { units: itemUsers[item.radiantOf].units, fromBase: item.radiantOf };
  }
  return { units, itemUsers, dropped: { items: [...dropped.items], units: [...dropped.units] } };
}

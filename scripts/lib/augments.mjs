/**
 * Augments for set-details.json, read from CommunityDragon's TFT file
 * (cdragon/tft/en_us.json), where augments sit in the `items` list marked
 * `isAugment: true`. Kept: the augments Data Dragon lists for the set
 * (tft-augments.json), each with its name, icon path, tier and text.
 *
 * Tier: the file carries no tier field, but every augment has one of three
 * tag hashes, and they line up with the I / II / III ending of the icon
 * names (silver / gold / prismatic) for 1180 of the 1208 augments whose icon
 * has such an ending (the rest reuse another augment's icon). An augment
 * with none of the three tags gets no tier.
 */

import { itemText } from "./tft-text.mjs";

/** Tier tag hashes: 1 = silver, 2 = gold, 3 = prismatic. */
export const AUGMENT_TIER_TAGS = { "{d11fd6d5}": 1, "{ce1fd21c}": 2, "{cf1fd3af}": 3 };

/**
 * @param {{ apiName?: string, name?: string, desc?: string, effects?: object, icon?: string, isAugment?: boolean, tags?: string[] }[]} items
 * @param {Set<string>} ids augment ids Data Dragon lists
 * @returns {{ augments: Record<string, { name: string, icon: string | null, tier?: 1 | 2 | 3, text?: string }>, missing: string[] }}
 */
export function buildAugments(items, ids) {
  const augments = {};
  const byId = new Map(items.filter((item) => item?.isAugment && typeof item.apiName === "string").map((item) => [item.apiName, item]));
  const missing = [];
  for (const id of [...ids].sort()) {
    const item = byId.get(id);
    if (!item || typeof item.name !== "string" || !item.name.trim()) {
      missing.push(id);
      continue;
    }
    const tiers = [...new Set((item.tags ?? []).map((t) => AUGMENT_TIER_TAGS[t]).filter(Boolean))];
    // Flavour lines such as "<rules>Fates Championship, 2021</rules>" are not what it does.
    const text = itemText({ ...item, desc: String(item.desc ?? "").replace(/<rules>[\s\S]*?<\/rules>/gi, "") });
    augments[id] = {
      name: item.name.trim(),
      icon: typeof item.icon === "string" ? item.icon.toLowerCase().replace(/\.(tex|dds)$/, ".png") : null,
      ...(tiers.length === 1 ? { tier: tiers[0] } : {}),
      ...(text ? { text } : {}),
    };
  }
  return { augments, missing };
}

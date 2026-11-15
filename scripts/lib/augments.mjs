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

/**
 * Which saved augments are in the set's pool: the ids the fact site's set
 * lookup lists for the set (MetaTFT's, built from the game files; Data Dragon
 * and CommunityDragon list augments of every set and mode together, and
 * CommunityDragon's per-set list still holds older sets' augments). A saved id
 * counts when the lookup lists it, or lists it without the set number
 * ("DA_18_BigGrabBag" is the set's own copy of "DA_BigGrabBag"). Names are
 * never matched: an older set's augment keeps its old text.
 *
 * Rounds: the augment rounds each pool augment can be offered at ("2-1",
 * "3-2", "4-2"), from the lookup's `rounds`. The public game files
 * (CommunityDragon's en_us.json and map22.bin.json) carry an augment's tier
 * tag and the set's pool list but no round, so this fact comes from the fact
 * site's lookup, which builds it from the game files. An empty list means the
 * augment is in the pool but offered at no augment round (only through
 * another effect); a pool augment the lookup gives no list for is left out
 * of `rounds`, so its availability counts as unknown.
 *
 * @param {{ apiName?: string, rounds?: unknown }[]} siteAugments the lookup's `augments`
 * @param {Record<string, unknown>} augments the saved augments, by id
 * @param {number} setNumber
 * @returns {{ ids: string[], unmatched: string[], rounds: Record<string, string[]> }} pool ids among the saved augments, sorted; lookup ids with no saved augment; each pool id's augment rounds
 */
export function augmentPool(siteAugments, augments, setNumber) {
  const listed = new Set(siteAugments.map((a) => a?.apiName).filter((id) => typeof id === "string"));
  const ids = Object.keys(augments).filter((id) => listed.has(id) || listed.has(id.replace(`_${setNumber}_`, "_"))).sort();
  const matched = new Set(ids.flatMap((id) => [id, id.replace(`_${setNumber}_`, "_")]));
  const bySite = new Map(siteAugments.filter((a) => typeof a?.apiName === "string").map((a) => [a.apiName, a]));
  const rounds = {};
  for (const id of ids) {
    const listedRounds = (bySite.get(id) ?? bySite.get(id.replace(`_${setNumber}_`, "_")))?.rounds;
    if (Array.isArray(listedRounds)) rounds[id] = listedRounds.filter((r) => typeof r === "string" && /^\d+-\d+$/.test(r));
  }
  return { ids, unmatched: [...listed].filter((id) => !matched.has(id)).sort(), rounds };
}

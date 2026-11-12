/**
 * Which plain stats a standard item gives, read from its `effects` in
 * CommunityDragon's TFT file. Only these keys count (checked against the live
 * file on 2026-11-12: the item parts carry exactly one each, for example
 * Chain Vest {"Armor":20}, B.F. Sword {"AD":0.1}, Recurve Bow {"AS":10}).
 * Tear of the Goddess gives {"ManaRegen":1} (checked 2026-11-12); mana counts
 * as a plain stat but is neither defensive nor offensive.
 * Other effect keys (burns, shields, durations) are not plain stats and are
 * ignored.
 */
export const DEFENSIVE_STAT_KEYS = ["Health", "Armor", "MagicResist"];
export const OFFENSIVE_STAT_KEYS = ["AD", "AP", "AS", "CritChance"];
export const NEUTRAL_STAT_KEYS = ["ManaRegen"];

/** The stat keys an item's effects give (non-zero numbers only), in a fixed order. */
export function itemStats(effects) {
  if (!effects || typeof effects !== "object") return [];
  return [...DEFENSIVE_STAT_KEYS, ...OFFENSIVE_STAT_KEYS, ...NEUTRAL_STAT_KEYS].filter((key) => {
    const value = effects[key];
    return typeof value === "number" && value !== 0;
  });
}

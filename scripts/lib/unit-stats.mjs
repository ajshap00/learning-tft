/**
 * A unit's base stats from its CommunityDragon entry (`stats`), at 1 star, in
 * the units the game shows: range in hexes, attack speed as attacks per second.
 * A stat the entry lacks is null. Returns null when the entry has no stats.
 *
 * Health and attack damage grow with star level, but the multipliers are not
 * in the public game files (checked 2026-11-12: not in the character records
 * or the TFT map data), so only the 1 star values are saved.
 */
const FIELDS = {
  health: "hp",
  attackDamage: "damage",
  armor: "armor",
  magicResist: "magicResist",
  attackSpeed: "attackSpeed",
  range: "range",
  startMana: "initialMana",
  maxMana: "mana",
};

export function unitStats(stats) {
  if (!stats || typeof stats !== "object") return null;
  const out = {};
  for (const [key, source] of Object.entries(FIELDS)) {
    const value = stats[source];
    out[key] = typeof value === "number" && Number.isFinite(value) && value >= 0
      ? key === "attackSpeed" ? Math.round(value * 100) / 100 : Math.round(value)
      : null;
  }
  return Object.values(out).some((v) => v !== null) ? out : null;
}

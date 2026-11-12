/**
 * The colour (tier) the game gives each step of a trait, read from the
 * `style` number on each of the trait's `effects` in CommunityDragon's TFT
 * file. What each number means was checked on 2026-11-12 against the live
 * file and Riot's match data (47 stored set 18 matches): for every trait at
 * every unit count seen, the match's own `style` equals the tier below, with
 * Riot numbering them 1 bronze, 2 silver, 3 unique, 4 gold, 5 prismatic.
 *
 *   CommunityDragon style 1 = bronze, 3 = silver, 4 = unique (one-unit
 *   traits), 5 = gold, 6 = prismatic.
 *
 * Effects can overlap (a trait with a one-unit step listed twice); the
 * brightest style among the effects that start at a breakpoint wins, which
 * matches what Riot reports for those traits.
 */
export const STYLE_TIER = { 1: "bronze", 3: "silver", 4: "unique", 5: "gold", 6: "prismatic" };

/**
 * One tier per breakpoint (same order), or null when an effect at a
 * breakpoint carries a style number not listed above (so a new number is
 * never guessed at).
 */
export function traitTiers(effects, breakpoints) {
  const list = Array.isArray(effects) ? effects : [];
  const tiers = [];
  for (const units of breakpoints) {
    const styles = list.filter((e) => e?.minUnits === units).map((e) => e.style);
    if (styles.length === 0 || styles.some((s) => !STYLE_TIER[s])) return null;
    tiers.push(STYLE_TIER[Math.max(...styles)]);
  }
  return tiers;
}

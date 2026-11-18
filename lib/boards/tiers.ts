import type { RatedStrength } from "./strength";

/**
 * The strength tiers as the Boards page shows them (owner, 2026-11-15: the
 * page is grouped in tiers; the numbers behind them stay internal). Kept apart
 * from ./strength so client code gets the names without the rule's
 * thresholds (config/boards.ts). Pure.
 */

/** Page order: Strong boards first. */
export const STRENGTH_ORDER: readonly RatedStrength[] = ["strong", "playable", "niche"];

/** The tier names the page shows. */
export const STRENGTH_WORDS: Record<RatedStrength, string> = { strong: "Strong", playable: "Playable", niche: "Niche" };

/**
 * What each tier means, in one plain line with no figures: learning groupings,
 * not a public ranking (owner, 2026-11-18, replacing "Doing well this patch."
 * and "Doing about average this patch.").
 */
export const STRENGTH_MEANING: Record<RatedStrength, string> = {
  strong: "Reliable picks to learn first.",
  playable: "Solid when the game fits.",
  niche: "Worth it in the right game: check when to play it.",
};

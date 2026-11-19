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
 * The Meta row above the tiers (owner, 2026-11-19): the patch's top boards
 * in order, up to five, by lib/boards/meta.ts (the order is shown, never
 * the numbers). While the row shows, its boards are left out of their
 * tier; while a search or filter hides it, they are back in their tier.
 */
export const META_WORD = "Meta";
export const META_MEANING = "The boards doing best this patch. Great to copy once you know the basics.";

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

import { BOARD_STRENGTH } from "@/config/boards";

/**
 * A board's strength label on the Recommended boards page, worked out from
 * the plain play facts meta-boards.json saves for the whole current patch
 * (games, play share, average place and 1st-place rate from the stats sites)
 * by the rule in config/boards.ts. Our own labels, never a site's tier
 * letter. Pure.
 */

export type Strength = "strong" | "playable" | "niche" | "unrated";

/** A label the boards page shows. "unrated" (no play numbers) is never shown: such boards are left off the page. */
export type RatedStrength = Exclude<Strength, "unrated">;

/** Display order: Strong boards first. */
export const STRENGTH_ORDER: readonly RatedStrength[] = ["strong", "playable", "niche"];

export const STRENGTH_WORDS: Record<RatedStrength, string> = { strong: "Strong", playable: "Playable", niche: "Niche" };

/** What each label means, in one plain line, true to the rule in config/boards.ts. */
export const STRENGTH_MEANING: Record<RatedStrength, string> = {
  strong: "Finishes high on average this patch, or takes 1st place unusually often.",
  playable: "Does about average this patch.",
  niche: "Does worse than average this patch.",
};

export const isRated = <T extends { strength: Strength }>(b: T): b is T & { strength: RatedStrength } => b.strength !== "unrated";

type PageBoard = { id: string; strength: Strength; variantOf: string | null; variants?: string[]; variation?: string | null };

/**
 * The saved boards the boards page shows: rated ones only (owner,
 * 2026-11-14: boards with no play numbers are left off the page, "it's
 * filling room"). Rated variations of a left-off main board stand as boards
 * of their own; a main board keeps only its rated variations. The data files
 * keep every board. Pure.
 */
export function ratedBoards<T extends PageBoard>(boards: readonly T[]): T[] {
  const shown = new Set(boards.filter(isRated).map((b) => b.id));
  return boards
    .filter((b) => shown.has(b.id))
    .map((b) => {
      if (b.variantOf && !shown.has(b.variantOf)) return { ...b, variantOf: null, ...(b.variation !== undefined ? { variation: null } : {}) };
      return b.variants ? { ...b, variants: b.variants.filter((id) => shown.has(id)) } : b;
    });
}

/**
 * The boards page's sections: Strong, Playable, Niche, each with its main
 * rated boards (variations are left out: they show as versions on their main
 * board, which sets the section). Sections with no boards are left out. The
 * loading skeleton uses it for how many cards each section holds; the page
 * itself orders a section's cards by the chosen sort (strongest first by
 * default, lib/boards/filters `sortRecords`), never by popularity.
 */
export function strengthTiers(boards: readonly PageBoard[]): { strength: RatedStrength; boardIds: string[] }[] {
  const mains = ratedBoards(boards).filter((b) => !b.variantOf);
  return STRENGTH_ORDER.map((strength) => ({
    strength,
    boardIds: mains.filter((b) => b.strength === strength).map((b) => b.id),
  })).filter((tier) => tier.boardIds.length > 0);
}

/** One stats site's numbers for a board (meta-boards.json `stats`). */
export type BoardStats = { games: number; share: number; avgPlace: number; winRate?: number };

type Rule = { minGames: number; strongAvgPlace: number; strongWinRate: number; nicheAvgPlace: number };

/** A field's mean over the sites with at least `minGames` games that give it, weighted by games; null when none does. */
function weighted(stats: readonly BoardStats[] | undefined, field: "avgPlace" | "share" | "winRate", minGames: number): number | null {
  const counted = (stats ?? []).filter((s) => s.games >= minGames && typeof s[field] === "number");
  const games = counted.reduce((sum, s) => sum + s.games, 0);
  if (games === 0) return null;
  return counted.reduce((sum, s) => sum + (s[field] as number) * s.games, 0) / games;
}

/** The games-weighted average place, play share and 1st-place rate over the sites with enough games (null when none has). */
export function playNumbers(stats: readonly BoardStats[] | undefined, minGames: number = BOARD_STRENGTH.minGames) {
  return {
    avgPlace: weighted(stats, "avgPlace", minGames),
    share: weighted(stats, "share", minGames),
    winRate: weighted(stats, "winRate", minGames),
  };
}

/** Strong, Playable, Niche or Not rated yet by the rule in config/boards.ts. */
export function boardStrength(stats: readonly BoardStats[] | undefined, rule: Rule = BOARD_STRENGTH): Strength {
  const { avgPlace, winRate } = playNumbers(stats, rule.minGames);
  if (avgPlace === null) return "unrated";
  if (avgPlace <= rule.strongAvgPlace) return "strong";
  if (winRate !== null && winRate >= rule.strongWinRate && avgPlace < rule.nicheAvgPlace) return "strong";
  if (avgPlace >= rule.nicheAvgPlace) return "niche";
  return "playable";
}

import { BOARD_STRENGTH } from "@/config/boards";

/**
 * A board's strength label on the Recommended boards page, worked out from
 * the plain play facts meta-boards.json saves for the whole current patch
 * (games, play share, average place and 1st-place rate from the stats sites)
 * by the rule in config/boards.ts. Our own labels, never a site's tier
 * letter. Pure.
 */

export type Strength = "strong" | "playable" | "niche" | "unrated";

/** Display order: Strong boards first, boards with no numbers last. */
export const STRENGTH_ORDER: readonly Strength[] = ["strong", "playable", "niche", "unrated"];

export const STRENGTH_WORDS: Record<Strength, string> = { strong: "Strong", playable: "Playable", niche: "Niche", unrated: "Not rated yet" };

/** What each label means, in one plain line, true to the rule in config/boards.ts. */
export const STRENGTH_MEANING: Record<Strength, string> = {
  strong: "Finishes high on average this patch, or takes 1st place unusually often.",
  playable: "Does about average this patch.",
  niche: "Does worse than average this patch, or almost nobody plays it.",
  unrated: "Not enough games recorded this patch to rate it yet.",
};

/**
 * The boards page's sections: Strong, Playable, Niche, then Not rated yet,
 * each with its main boards most popular first (variations are left out:
 * they show as versions on their main board, which sets the section).
 * Sections with no boards are left out.
 */
export function strengthTiers(boards: readonly { id: string; strength: Strength; popularity: number; variantOf: string | null }[]): { strength: Strength; boardIds: string[] }[] {
  const mains = boards.filter((b) => !b.variantOf);
  return STRENGTH_ORDER.map((strength) => ({
    strength,
    boardIds: mains
      .filter((b) => b.strength === strength)
      .sort((a, b) => a.popularity - b.popularity)
      .map((b) => b.id),
  })).filter((tier) => tier.boardIds.length > 0);
}

/** One stats site's numbers for a board (meta-boards.json `stats`). */
export type BoardStats = { games: number; share: number; avgPlace: number; winRate?: number };

type Rule = { minGames: number; strongAvgPlace: number; strongWinRate: number; nicheAvgPlace: number; rareShare: number };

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
  const { avgPlace, share, winRate } = playNumbers(stats, rule.minGames);
  if (avgPlace === null) return "unrated";
  if (share !== null && share < rule.rareShare) return "niche";
  if (avgPlace <= rule.strongAvgPlace) return "strong";
  if (winRate !== null && winRate >= rule.strongWinRate && avgPlace < rule.nicheAvgPlace) return "strong";
  if (avgPlace >= rule.nicheAvgPlace) return "niche";
  return "playable";
}

import { BOARD_STRENGTH } from "@/config/boards";

/**
 * A board's strength label on the Recommended boards page, worked out from
 * the plain facts meta-boards.json saves (how many sites list it, games and
 * average place from the stats sites) by the rule in config/boards.ts. Our
 * own labels, never a site's tier letter. Pure.
 */

export type Strength = "strong" | "playable" | "niche";

/** Display order: Strong boards first. */
export const STRENGTH_ORDER: readonly Strength[] = ["strong", "playable", "niche"];

export const STRENGTH_WORDS: Record<Strength, string> = { strong: "Strong", playable: "Playable", niche: "Niche" };

export type StrengthFacts = {
  /** Sites that list the board. */
  seenOn: readonly string[];
  /** Play numbers from the stats sites that give them. */
  stats?: readonly { games: number; avgPlace: number }[];
};

type Rule = { minSites: number; minGames: number; strongAvgPlace: number; nicheAvgPlace: number };

/** The mean average place over the sites with enough games, or null when none has. */
export function meanAvgPlace(stats: StrengthFacts["stats"], minGames: number = BOARD_STRENGTH.minGames): number | null {
  const counted = (stats ?? []).filter((s) => s.games >= minGames);
  if (counted.length === 0) return null;
  return counted.reduce((sum, s) => sum + s.avgPlace, 0) / counted.length;
}

/** Strong, Playable or Niche by the rule in config/boards.ts. */
export function boardStrength(facts: StrengthFacts, rule: Rule = BOARD_STRENGTH): Strength {
  if (new Set(facts.seenOn).size < rule.minSites) return "niche";
  const place = meanAvgPlace(facts.stats, rule.minGames);
  if (place === null) return "niche";
  if (place <= rule.strongAvgPlace) return "strong";
  if (place >= rule.nicheAvgPlace) return "niche";
  return "playable";
}

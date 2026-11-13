/**
 * How the Recommended boards page labels a board Strong, Playable or Niche
 * (lib/boards/strength.ts). Our own labels, worked out only from plain facts
 * that `npm run fetch-meta-boards` saves in meta-boards.json: how many of the
 * three sites list the board (`seenOn`) and, from the stats sites that give
 * them, its games and average place (`stats`, 1 is best, 4.5 is the average
 * of every game). No site's tier letters or rankings are used.
 *
 * Rule, in order:
 * 1. Niche: listed by fewer than `minSites` sites, or no site gives numbers
 *    from at least `minGames` games (too rarely played to judge).
 * 2. Otherwise take the mean of those sites' average places.
 *    Strong: at most `strongAvgPlace`. Niche: at least `nicheAvgPlace`.
 *    Playable: anything between.
 */
export const BOARD_STRENGTH = {
  /** Sites (of the three) that must list a board before it can be Strong or Playable. */
  minSites: 2,
  /** A site's average place counts only with at least this many games behind it. */
  minGames: 1000,
  /** Mean average place at or below this is Strong (0.15 better than the 4.5 every game averages). */
  strongAvgPlace: 4.35,
  /** Mean average place at or above this is Niche (0.1 worse than 4.5). */
  nicheAvgPlace: 4.6,
} as const;

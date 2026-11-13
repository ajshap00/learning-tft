/**
 * How the Recommended boards page labels a board Strong, Playable, Niche or
 * Not rated yet (lib/boards/strength.ts). Our own labels, worked out only
 * from plain facts that `npm run fetch-meta-boards` saves in meta-boards.json
 * for the whole current patch: each stats site's games, play share, average
 * place (1 is best; every game averages 4.5) and 1st-place rate (every board
 * averages 12.5%, one in eight). No site's tier letters or rankings are used.
 *
 * Only sites with at least `minGames` games of the board count; when both
 * count, their numbers are weighted by games (MetaTFT's Platinum-and-up
 * sample is about 30 to 60 times tactics.tools', so it leads).
 *
 * Rule, in order:
 * 1. Not rated yet: no site counts (no play numbers to judge by: no comp
 *    matched, or too few games).
 * 2. Niche: play share under `rareShare` (too rarely played to recommend).
 * 3. Strong: average place at most `strongAvgPlace`, or a 1st-place rate of
 *    at least `strongWinRate` while the average place stays under
 *    `nicheAvgPlace` (a board that wins lobbies often but also finishes low
 *    often, like a fast 9 board, is strong; one that mostly finishes low is not).
 * 4. Niche: average place at least `nicheAvgPlace`.
 * 5. Playable: everything else.
 *
 * Patch 18.6 (16.22) on 2026-11-13, whole patch: average places fall into
 * 4.14-4.30, then 4.36-4.57, then 4.60-5.64, so 4.35 sits in a gap and 4.6
 * closes the middle group (Caitlyn reroll, at 4.6002, is on the line: Niche);
 * 1st-place rates are 6.8-13.8% except two fast 9 boards at 20.0% and 20.3%,
 * so 16% sits in that gap (about 1.3 times the 12.5% average); play shares
 * run from 0.75% to 10.6%, so 0.5% only catches boards almost nobody plays
 * (half MetaTFT's own 1% floor for listing a comp). Result: 9 Strong (Draven
 * Fast 9 by its 1st-place rate), 10 Playable, 3 Niche, 1 Not rated yet,
 * variations included.
 */
export const BOARD_STRENGTH = {
  /** A site's numbers count only with at least this many games behind them. */
  minGames: 1000,
  /** Average place at or below this is Strong (0.15 better than the 4.5 every game averages). */
  strongAvgPlace: 4.35,
  /** A 1st-place rate (0..1) at or above this is Strong too, while the average place stays under `nicheAvgPlace`. */
  strongWinRate: 0.16,
  /** Average place at or above this is Niche (0.1 worse than 4.5). */
  nicheAvgPlace: 4.6,
  /** A play share (0..1, share of the site's games) under this is Niche: too rarely played. */
  rareShare: 0.005,
} as const;

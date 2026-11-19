/**
 * How a board is labelled Strong, Playable, Niche or Not rated yet
 * (lib/boards/strength.ts). Owner, 2026-11-15: the Boards page shows the
 * labels as its tiers, names only; the numbers are never shown, and with
 * the labels they decide which boards show (rated ones), pivot targets and
 * viability lines. Our own labels, worked out only
 * from plain facts that `npm run fetch-meta-boards` saves for the whole
 * current patch: each stats site's games, average place (1 is best; every
 * game averages 4.5) and 1st-place rate (every board averages 12.5%, one in
 * eight). No site's tier letters or rankings are used. The same rule labels
 * a saved board (meta-boards.json `stats`) and a meta database comp
 * (meta-comps.json `numbers`); a saved board's numbers are its comp's, so
 * the two always agree.
 *
 * Only sites with at least `minGames` games of the board count (a sample
 * floor: reliability, not popularity); when both stats sites count, their
 * numbers are weighted by games (MetaTFT's Platinum-and-up sample is about
 * 30 to 60 times tactics.tools', so it leads).
 *
 * Rule, in order:
 * 1. Not rated yet: no site counts (no play numbers to judge by: no comp
 *    matched, or too few games). Never Niche: no data is not a verdict.
 * 2. Strong: average place at most `strongAvgPlace`, or a 1st-place rate of
 *    at least `strongWinRate` while the average place stays under
 *    `nicheAvgPlace` (a board that wins lobbies often but also finishes low
 *    often, like a fast 9 board, is strong; one that mostly finishes low is not).
 * 3. Niche: average place at least `nicheAvgPlace`.
 * 4. Playable: everything else.
 *
 * How often a board is played never decides its label (owner's brief,
 * 2026-11-13): the old "play share under 0.5% is Niche" step was dropped;
 * no saved board was under it, so no label changed.
 *
 * Patch 18.6 on 2026-11-13, whole patch: average places fall into
 * 4.14-4.30, then 4.36-4.57, then 4.60-5.69, so 4.35 sits in a gap and 4.6
 * closes the middle group (one reroll board, at 4.60, is on the line: Niche);
 * 1st-place rates are 6.8-13.8% except two fast 9 boards at 20.0% and 20.3%,
 * so 16% sits in that gap (about 1.3 times the 12.5% average).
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
} as const;

/**
 * The Boards page's Meta row (lib/boards/meta.ts; owner, 2026-11-19: "the
 * top 1-5 comps of the patch"): up to `size` Strong boards in order, 1 first,
 * shown above the tiers as a shortcut (they stay in their tier too). Our own
 * order from the same saved whole-patch facts the tiers use (average place
 * and 1st-place rate, games-weighted over the sites with at least
 * `BOARD_STRENGTH.minGames` games); never a site's tier list or order. Only
 * the order is shown, never the numbers or the score.
 *
 * Score = (4.5 - average place) + `winWeight` x (1st-place rate - 0.125):
 * places better than the 4.5 every game averages, plus 1st places above the
 * one-in-eight average. `winWeight` is the Strong rule's own exchange rate,
 * (4.5 - strongAvgPlace) / (strongWinRate - 0.125) = 0.15 / 0.035, about
 * 4.3, so a board right on the average-place line and one right on the
 * 1st-place-rate line score the same: no new judgment call. A missing
 * 1st-place rate counts as the 0.125 average (its term is 0). Ties: the
 * better average place, then the board id (games never decide: popularity is
 * not strength). Boards with no counted numbers, or not Strong, never
 * qualify; saved numbers from another patch than the current one show no
 * Meta row at all.
 *
 * Patch 18.7 on 2026-11-19: Vanguard Alune, Vanguard Morgana, Elderwood
 * Draven, Summoner Mama Beak, Elderwood Aphelios (scores 0.69, 0.65, 0.45,
 * 0.29, 0.28; next Adaptor Master Yi at 0.27, so places 4 to 6 are close).
 */
export const BOARD_META = {
  size: 5,
  winWeight: (4.5 - BOARD_STRENGTH.strongAvgPlace) / (BOARD_STRENGTH.strongWinRate - 0.125),
} as const;

/**
 * Which comps `npm run fetch-meta-boards` saves a board for although fewer
 * than two fetched sites list it (scripts/lib/meta-comps.mjs `playedComps`,
 * owner, 2026-11-15: "include a lot of the comps", folded into variants of
 * one board wherever they share a carry and plan). A comp with no saved
 * board gets one when it is played in at least `minShare` of the games of a
 * stats site whose whole comp list we have (MetaTFT: tactics.tools gives only
 * the head of its list, so its shares compare nothing), over at least
 * `BOARD_STRENGTH.minGames` games. The builder still decides how: a variant
 * of a saved board with the same carry and play style, a board of its own,
 * or nothing when it is the same board as a saved one.
 *
 * Why play share: the two-sites rule kept boards by the sites' editors'
 * picks, so comps people play a lot were missing (patch 18.6: 7th, 16th and
 * 18th by games had no card). Share, not games, so the line means the same on
 * day 2 and day 14 of a patch. Patch 18.6 on 2026-11-15: the comps with no
 * board ran 3.6%, 2.3%, 2.2%, 1.7%, 1.0%, 0.88%, 0.84%, 0.76%, 0.71%, 0.70%,
 * 0.67% and 0.65%, then 0.55%, so 0.6% (about one game in 170) sits in that
 * gap. Play share still never decides a board's tier (BOARD_STRENGTH).
 */
export const BOARD_PROMOTE = {
  minShare: 0.006,
} as const;

/**
 * The meta database's consensus ranking (lib/boards/consensus.ts) over every
 * comp in data/sets/<set>/meta-comps.json. Strong / Playable / Niche stay
 * the rule above; this decides the order (rank) and the agreement label.
 *
 * 1. Normalise within each source: only a stats site whose whole comp list
 *    we have (`completeList`: MetaTFT) is a population to compare against.
 *    For each of average place, top-4 rate and 1st-place rate, a comp's
 *    z-score is its distance from that site's games-weighted mean in that
 *    site's games-weighted standard deviations (better is positive), over
 *    the site's comps with at least `BOARD_STRENGTH.minGames` games. A site
 *    with only part of its list (tactics.tools: the head of its list, its 9
 *    best-played comps) is never normalised within itself; its numbers are
 *    shown per comp, flagged as not comparable, and used for the agreement
 *    check only.
 * 2. Reliability: each z-score is shrunk by games / (games + `shrinkGames`),
 *    so a small sample pulls toward average instead of to the top.
 * 3. Score, 0..1, a weighted sum in the owner's order of priorities:
 *    consistency across sources (`weights.consistency`) > average place and
 *    top 4 (`weights.placement`, the mean of the two z-scores) > win
 *    potential (`weights.win`) > reliability (`weights.reliability`, the
 *    shrink factor of the biggest sample) > accessibility
 *    (`weights.accessibility`: 1 with no emblem need, `optionalEmblem` when
 *    stronger with one, 0 when it needs one). z-scores enter through the
 *    normal curve (a z of 0 is 0.5). Consistency = coverage (sites listing
 *    the comp over the sites whose list is complete, plus any partial-list
 *    site that lists it: absence from a partial list says nothing) times 1,
 *    or `differFactor` when the two stats sites disagree. A site lists a
 *    comp when its record is on the site's list (MetaTFT: a cluster its
 *    comps page lists), or when a record pasted from the site's own page
 *    matched the comp by units (MetaTFT's page shows more comps than its
 *    API's list floor); name-only rows never count.
 * 4. Missing is not zero: a comp with no normalisable numbers has no score
 *    and ranks after every scored comp (most games first), labelled Not
 *    rated yet when no site has `minGames` games of it. A missing rate drops
 *    its term and the others are re-weighted.
 * 5. Popularity never decides alone: play share is not in the score at all;
 *    games enter only through the reliability shrink.
 *
 * Agreement label (from the same set of listing sites as the coverage): one
 * site or none lists it: "limited" (a limited cross-source
 * check); two stats sites' average places differ by more than
 * `differAvgPlace`, or their 1st-place rates by more than `differWinRate`:
 * "differ"; listed on `wideSites` sites or more: "wide"; else "partial".
 * tactics.tools and MetaTFT's average places for the 9 comps both show
 * differ by 0.01-0.13 (patch 18.6), so 0.3 marks a real disagreement.
 *
 * Emblem dependency: "required" when a site flags the emblem required
 * (MetaTFT's page) or tags the comp emblem-dependent (tactics.tools);
 * "optional" when a stats site sees an emblem in at least
 * `optionalEmblemShare` of its games or a guide's board holds one; else none.
 */
export const BOARD_CONSENSUS = {
  shrinkGames: 20_000,
  weights: { consistency: 0.35, placement: 0.3, win: 0.2, reliability: 0.1, accessibility: 0.05 },
  optionalEmblem: 0.5,
  differFactor: 0.5,
  differAvgPlace: 0.3,
  differWinRate: 0.06,
  wideSites: 3,
  optionalEmblemShare: 0.25,
} as const;

/**
 * The "Requires:" line on a Boards page tile (lib/boards/requirements.ts):
 * only what a board is built around and cannot realistically be played
 * without, never what it is merely stronger with (owner, 2026-11-14).
 *
 * Emblem: a site flags it required (MetaTFT's page) and a stats site sees
 * it in at least `emblemShare` of the comp's games. tactics.tools'
 * emblem-dependent tag never counts: it names no emblem and joins a comp by
 * name only. Patch 18.6: the flagged emblems' MetaTFT shares are 0.50, 0.58, 0.59,
 * 0.71, 0.82 and 0.98. 0.75 (three games in four) sits in the gap above
 * 0.71: a quarter of games or more without it is a real way to play the
 * board without it (the owner ruled the Master Yi board, flagged at 0.50,
 * does not need its emblem; the Tristana board, flagged and tagged at 0.58,
 * is left unlabelled for the same reason).
 *
 * Special item (`specialKinds`: Ornn artifacts and radiant items, which
 * cannot be crafted from parts): on the carry in at least `specialItemShare`
 * of the comp's records that list the carry's items, over at least
 * `specialItemBuilds` of them (one or two builds are one or two opinions,
 * not a consensus). Patch 18.6: no artifact or radiant item is in more than
 * one of a carry's builds (Dawncore on Veigar and Flickerblades on Kayle,
 * each one of three), so none is labelled. Augments: the data saves only
 * recommended augments, no dependency, so none is ever labelled.
 */
export const BOARD_REQUIRES = {
  emblemShare: 0.75,
  specialKinds: ["artifact", "radiant"],
  specialItemShare: 0.8,
  specialItemBuilds: 3,
} as const;

/**
 * Thresholds shared by the board card's rules.
 *
 * `holderSharedItems`: a unit that takes the item carry's place (lib/boards/derive.ts `takesItems`) must have at
 * least this many of the carry's items among its own recommended items (audit B-19).
 *
 * `contestSpare`: contest for a 2-star target (lib/boards/when.ts `contestFact`): the fewest rivals at which every
 * player's copies leave no more than this share of its pool spare. Patch 18.6: a 4-cost 2-star reaches it at two
 * rivals (9 of 10, 1 spare), a 5-cost 2-star at two (9 of 9). A 3-star target at any cost is not judged by this
 * share: one rival already makes it much harder (docs/rules/spending.md rule 3b).
 */
export const BOARD_FIT = {
  holderSharedItems: 2,
  contestSpare: 0.1,
} as const;

/**
 * Shop share for a big roll (lib/boards/tips.ts `bigRollLevel`): a level's shops must show the carry's cost in at
 * least `econMinShare` of 100 slots. Patch 18.6: level 8 shops are 30% 4-costs but 3% 5-costs, and level 9 shops
 * 15% 5-costs.
 */
export const BOARD_WHEN = {
  econMinShare: 10,
} as const;

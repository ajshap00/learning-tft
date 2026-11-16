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
 * The "Commit or pivot" lines in a board's When box (lib/boards/when.ts):
 * when the game has given you enough to go all in on the board, and which
 * other saved board to move to if its carry is contested. Both are built
 * only from facts we already save; nothing is typed in per board.
 *
 * Commit: "A few copies and no rival collecting: commit to the level 7 roll
 * at 4-1." / "You hold parts for {item} and {item}: commit to the level 8
 * roll at 4-2." The copies part is only for a carry the plan takes to 3
 * stars (a reroll carry shows up in shops well before its roll; a 4- or
 * 5-cost carry on a fast board mostly does not), and asks for a few copies
 * with fewer rivals than the skip line's contest threshold, never for a
 * 2-star: the plan's own roll is there to find it (owner's brief,
 * 2026-11-14). Then the emblem the board depends on, and, only when the
 * carry depends on an item part (its two most recommended items share it),
 * parts for the items the card shows on the carry built from that part, at
 * most `commitItems` (one beside the copies; audit B-6: every item a line
 * names is on the same card). Without that part the board is still played
 * when it is strong, the card's other item first (audit B-7). A
 * carry that can use a variety of items gets no item part (owner,
 * 2026-11-13: tips only for real item or emblem dependencies), and a board
 * with no copies, emblem or item part to name gets no commit line.
 *
 * Pivot: another saved main board (never a variation), rated Strong or
 * Playable (`pivotTargets`: no numbers is no recommendation, and a Niche
 * board is no rescue), whose carry is a different unit, that does not field
 * this board's carry either (it is the contested unit), that needs no emblem,
 * that does not reroll at a lower level than this board rolls at (you cannot
 * go back down a level to 3-star cheaper units), and, from a reroll board,
 * that does not reroll at all (owner's brief, 2026-11-14: once the gold is in
 * one reroll, starting another is no recovery). It must share at least
 * `pivotSharedItems` of the carry's `pivotTopItems` finished items as both
 * cards show them (audit B-6), or at least `pivotSharedUnits` units of the
 * final board. Patch 18.6:
 * item overlaps between different carries run 0 to 3 of 3, and at 2 of 3 a
 * carry's items already fit the other carry; unit overlaps between main
 * boards run 0 to 5. A fast board at this board's level or lower is a pivot
 * for now, taken if this board's roll misses and said at the higher of the
 * two boards' levels ("With two rivals on {carry}, pivot to {board} at level
 * 8 if the roll misses, keeping {items}."; docs/rules/spending.md rule 3b;
 * a carry no roll looks for says "if it stays 1-star"); one that needs more
 * levels, or any fast board from a reroll board, is long-term and says its condition ("Long-term, if you're
 * healthy with gold for level 9: pivot to {board}, ..."). Over the word
 * budget only the reason after the board shrinks (the shared items by name,
 * then how many, then none), never "pivot to" or the board (owner's lead,
 * 2026-11-14).
 *
 * Stop: unless the pivot is for now, a line says when to stop chasing the
 * carry and who takes its items: a unit whose own recommended items use
 * `holderSharedItems` of the items the card shows on the carry (lib/boards/when.ts
 * `holderFact`). A 3-star carry stops at two rivals whatever the copies, or
 * at one unless you hold clearly more copies (docs/rules/spending.md rule 3b:
 * "With two rivals on {carry}, or one close in copies, stop and
 * level: {holder} uses {items}."); with no holder, level and play the strongest board with
 * the items. A 2-star carry is rolled as usual at two rivals, with the holder
 * as the backup if the roll misses ("With two rivals on {carry}, {holder} is
 * your backup if the roll misses: ..."; docs/rules/spending.md rule 3b).
 */
export const BOARD_DECIDE = {
  commitItems: 2,
  /**
   * The stop line's holder (lib/boards/when.ts `holderFact`): a unit whose own recommended items include at least
   * this many of the carry's top `pivotTopItems` items. Patch 18.6: at 2 every main board but four (Kayle twice,
   * Warwick and one variant) has a holder its level can find; at 3 most boards would have none.
   */
  holderSharedItems: 2,
  /** An item holder bought off the board costs at least this: a 1- or 2-cost unit is a stopgap, not a home for finished items. */
  holderMinCost: 3,
  /**
   * A pivot may move to a board that fields this board's carry only when the carry costs less than this: a 1- or
   * 2-cost carry there is just a unit (coordinator, 2026-11-14: Karma to Ahri), a dearer one is the contested unit.
   */
  pivotFieldsCarryFromCost: 3,
  /**
   * Contest for a 2-star target (lib/boards/when.ts `contestFact`): the fewest rivals at which every player's copies
   * leave no more than this share of its pool spare. Patch 18.6: a 4-cost 2-star skips at two rivals (9 of 10, 1
   * spare) and a 5-cost 2-star at two (9 of 9); with one rival a 5-cost 2-star still leaves 3 of 9 (owner: 5-cost
   * carries tolerate a contester). A 3-star target at any cost is not judged by this share: one rival already makes
   * it much harder (docs/rules/spending.md rule 3b), so it skips at one.
   */
  contestSpare: 0.1,
  pivotTopItems: 3,
  pivotSharedItems: 2,
  pivotSharedUnits: 5,
  pivotTargets: ["strong", "playable"],
} as const;


/**
 * The "Play it when" box (lib/boards/when.ts). A fast board's gold line says
 * how often its level's shops show the cost it rolls for (shop odds from the
 * set data): the carry's cost, unless those shops show it in fewer than
 * `econMinShare` of 100 slots, when the line weighs the dearest roll target
 * they show more often (and says no share when none reaches it). Patch 18.6:
 * level 8 shops are 30% 4-costs but 3% 5-costs, and level 9 shops 15%
 * 5-costs, so 10 keeps a 5-cost carry rolled for at level 8 (a board that
 * finds its 4-costs there) from being sold on a 3% chance.
 */
export const BOARD_WHEN = {
  econMinShare: 10,
  /**
   * Words a commit, stop or pivot line (play and skip lines keep 16, lib/boards/when.ts `WHEN_LIMITS`). Owner's
   * brief, 2026-11-14: a stop line names its trigger (rivals, copies in hand), the holder and the items it uses, and a
   * pivot line its condition, the board and what carries over; board and item names alone run to four words each,
   * so 16 left no room for the reason.
   */
  decideWords: 20,
} as const;

/**
 * Every number the coaching grade uses (docs/rating-spec.md, version 4). This
 * is the only place they live. They are first guesses: plan a tuning pass once
 * 50 or more real games are stored.
 *
 * Change any number here, or the summary sentences in lib/rating/summary.ts
 * (they are stored with each grade) → bump RATING_CONFIG_VERSION, so stored
 * grades are recomputed the next time the player opens their games.
 */

/** Stored on each grade. Grades from an older version are recomputed. */
export const RATING_CONFIG_VERSION = 10;

/**
 * How much each subject counts toward the overall grade. Sums to 100.
 * Version 3 (2026-11-11): six "subjects", each matching one of our lessons, so
 * the grade reads like a report card and every grade points at the lesson
 * that teaches it. Placement is the outcome and is shown beside the grade.
 */
export const AREA_WEIGHTS = {
  gold: 15,
  levelling: 15,
  upgrades: 20,
  items: 20,
  positioning: 20,
  scouting: 10,
} as const;

/** Lowest overall (or subject) score for each letter, best first. Anything below the last is D. */
export const LETTER_CUTOFFS = [
  { min: 90, letter: "S" },
  { min: 75, letter: "A" },
  { min: 60, letter: "B" },
  { min: 45, letter: "C" },
] as const;

/**
 * A game where this many subjects had "not enough data" (or more) is graded on
 * too little to earn the top letter: the letter stops at highestLetter. The
 * number is still shown as calculated, with "Based on N of 6 subjects".
 */
export const PARTIAL_GRADE = {
  capFromMissingAreas: 2,
  highestLetter: "A",
} as const;

/** Players in a lobby. */
export const LOBBY_SIZE = 8;

/**
 * A final board with fewer units than (level − this) is not treated as a real
 * final board. Seen in live data for a few 1st and 2nd place games, where the
 * board was mostly empty in the last rounds. Subjects that need the board are
 * then "not enough data", and the board is left out of every lobby comparison.
 */
export const SPARSE_BOARD_SLACK = 2;

/** Team strength, used by Positioning: board value against the lobby. */
export const TEAM = {
  /** Unit value = cost × this, by star level (index 0 = 1 star). Higher stars use the last value. */
  starMultipliers: [1, 3, 9],
  /** Players whose boards make up the top-4 comparisons: placements 1 to this. */
  comparePlacements: 4,
} as const;

/** Gold: gold left unspent when the game ended. */
export const GOLD = {
  /** First band whose maxGold is not exceeded wins. */
  bands: [
    { maxGold: 9, score: 100 },
    { maxGold: 19, score: 80 },
    { maxGold: 29, score: 60 },
    { maxGold: 49, score: 35 },
  ],
  /** 50 gold or more. */
  overflowScore: 10,
  /** The winner is never penalised for leftover gold. */
  winnerScore: 100,
} as const;

/**
 * Board style, read from the final board alone (rating spec "Board words").
 * Reroll: a 3-star unit costing up to rerollMaxCost that holds rerollCarryItems
 * finished items, or rerollThreeStars such 3-stars. High-cost: not reroll, and
 * at least highCostShare of the units cost highCostFrom or more.
 */
export const BOARD_STYLE = {
  rerollMaxCost: 3,
  rerollCarryItems: 2,
  rerollThreeStars: 2,
  highCostFrom: 4,
  highCostShare: 0.5,
} as const;

/**
 * Levelling: final level against the level expected for the stage reached and
 * the board's style. Stage 1 has no expectation; later stages use the last
 * value. Sources: data/levelling.json (stay-at levels, level 9 at 5-2 to 5-5),
 * about one stage of slack, and the stored games for the later reroll columns.
 */
export const LEVELLING = {
  /** Standard boards (version 3's table). */
  expectedLevelByStage: { 2: 4, 3: 5, 4: 7, 5: 8, 6: 8 } as Readonly<Record<number, number>>,
  /** High-cost boards: level 9 from stage 6. */
  highCostByStage: { 2: 4, 3: 5, 4: 7, 5: 8, 6: 9 } as Readonly<Record<number, number>>,
  /** Reroll boards by reroll cost: the guide's stay-at levels (4, 6, 7), then one level a stage. */
  rerollByCost: {
    1: { 2: 4, 3: 4, 4: 6, 5: 7, 6: 8 },
    2: { 2: 4, 3: 5, 4: 6, 5: 7, 6: 8 },
    3: { 2: 4, 3: 5, 4: 7, 5: 7, 6: 7 },
  } as Readonly<Record<number, Readonly<Record<number, number>>>>,
  /** Score by levels below expected: index 0 = at or above, 1 = one below… Beyond the end scores 0. */
  scoreByLevelsBelow: [100, 65, 30],
} as const;

/**
 * Upgrades: upgrade value = sum of the unit's cost × a 2-star's or 3-star's
 * factor over the board (a 3-star is three 2-stars joined), against the median
 * of the lobby's top 4.
 */
export const UPGRADES = {
  /** Factor by star level: index 0 = 1 star (no upgrade). Higher stars use the last value. */
  starFactors: [0, 1, 3],
  /** Score for an upgrade value exactly equal to the top-4 median. */
  matchMedianScore: 75,
  /** When the top 4 had no upgrades at all: any upgrade scores the first, none the second. */
  noTopUpgrades: { some: 100, none: 75 },
} as const;

export const ITEMS = {
  startScore: 100,
  /** Taken off for each item part still unbuilt on a unit... */
  looseComponentPenalty: 15,
  /** ...when at least this many are (a single part had nothing to combine with). */
  looseComponentsFrom: 2,
  /** Finished items one unit needs to count as a full carry. */
  fullCarryItems: 3,
  /** Taken off when no unit is a full carry... */
  noFullCarryPenalty: 20,
  /** ...but only when the game reached this stage. The front-line rule starts here too. */
  fullCarryFromStage: 4,
  /** Defensive items one unit needs to count as an itemized front line (and the carry and tank need of their kind). */
  frontLineItems: 2,
  /** Taken off when no unit holds frontLineItems defensive items (from fullCarryFromStage). */
  noFrontLinePenalty: 10,
  /** Taken off for each caster or marksman holding frontLineItems defensive items and no offensive item. */
  wrongRolePenalty: 15,
} as const;

/**
 * Item kinds for roles: an item is offensive when it gives more of the
 * offensive stat kinds than the defensive ones, defensive the other way round,
 * otherwise flexible. Mana regeneration counts for neither. Keys are the saved
 * stat keys (lib/sets/catalog STAT_LABELS).
 */
export const ITEM_STATS = {
  offensive: ["AD", "AP", "AS", "CritChance", "DamageAmp", "Omnivamp"],
  defensive: ["Health", "Armor", "MagicResist"],
} as const;

/** An item whose text matches this equips random items each round: its holder's items are not judged. */
export const RANDOM_ITEMS_TEXT = /\bequip\b[^.]*\brandom\b[^.]*\bitems\b/i;

/**
 * Item IDs containing this are components. Data Dragon has no "component"
 * field; this pattern is the only signal (10 items in set 18). A test fails
 * if a new set matches fewer than MIN_COMPONENTS_PER_SET.
 */
export const ITEM_COMPONENT_ID_PATTERN = /_Component_/;
export const MIN_COMPONENTS_PER_SET = 8;

/**
 * Positioning: your team's strength ranked against the lobby's final boards
 * gives an expected place; finishing better than that means the fights went
 * your way (placement, scouting, saving health).
 * score = matchScore + (expected place − actual place) × perPlace.
 */
export const POSITIONING = {
  matchScore: 75,
  perPlace: 12.5,
  /** 1st place has no room to beat the prediction, so a win is full marks. */
  winnerScore: 100,
} as const;

/**
 * Scouting (one game): how many other players were building around your core
 * units. Your core is your coreSize most valuable distinct units; another
 * player contests you when their board holds at least contestedFrom of them.
 * Score by number of contesting players: index 0 = nobody, beyond the end the last value.
 */
export const SCOUTING = {
  coreSize: 3,
  contestedFrom: 2,
  scoreByContesters: [100, 75, 45, 20],
} as const;

export const SUMMARY = {
  /** When the weakest subject scores at least this, there is no "next time" line. */
  noNextTimeFrom: 90,
} as const;

/**
 * Team notes on the test results (display only, never part of a grade):
 * an idle unit is a 1-star unit costing up to idleMaxCost with no items that
 * adds to no active trait; a low-cost carry costs up to lowCarryMaxCost and is
 * below 3 stars. At most maxNotes are shown.
 */
export const TEAM_NOTES = {
  idleMaxCost: 3,
  lowCarryMaxCost: 3,
  maxNotes: 3,
} as const;

/**
 * The report card's "getting better?" line for each subject: the average of
 * the most recent trendRecentGames against the games before them. Needs
 * trendMinGames graded games; a change smaller than trendMinChange points
 * reads as steady. Display only: it never changes a grade.
 */
export const REPORT = {
  trendRecentGames: 5,
  trendMinGames: 8,
  trendMinChange: 5,
} as const;

/**
 * Every number the coaching grade uses (docs/rating-spec.md). This is the only
 * place they live. They are first guesses: plan a tuning pass once 50 or more
 * real games are stored.
 *
 * Change any number here, or the summary sentences in lib/rating/summary.ts
 * (they are stored with each grade) → bump RATING_CONFIG_VERSION, so stored
 * grades are recomputed the next time the player opens their games.
 */

/** Stored on each grade. Grades from an older version are recomputed. */
export const RATING_CONFIG_VERSION = 4;

/** How much each area counts toward the overall grade. Sums to 100. */
export const AREA_WEIGHTS = {
  result: 40,
  // Raised from 15 and Traits lowered from 10 (owner, 2026-11-11): some strong
  // comps run few traits on purpose. Milestone 4b grades traits against the comp.
  board: 20,
  items: 15,
  traits: 5,
  economy: 10,
  levelling: 10,
} as const;

/** Lowest overall (or area) score for each letter, best first. Anything below the last is D. */
export const LETTER_CUTOFFS = [
  { min: 90, letter: "S" },
  { min: 75, letter: "A" },
  { min: 60, letter: "B" },
  { min: 45, letter: "C" },
] as const;

/**
 * A game where this many areas had "not enough data" (or more) is graded on
 * too little to earn the top letter: the letter stops at highestLetter. The
 * number is still shown as calculated, with "Based on N of 6 areas".
 */
export const PARTIAL_GRADE = {
  capFromMissingAreas: 3,
  highestLetter: "A",
} as const;

/** Players in a lobby. Result: 1st = 100, last = 0. */
export const LOBBY_SIZE = 8;

/**
 * A final board with fewer units than (level − this) is not treated as a real
 * final board. Seen in live data for a few 1st and 2nd place games, where the
 * board was mostly empty in the last rounds. Board, Items and Traits are then
 * "not enough data", and the board is left out of the lobby top-4 median.
 */
export const SPARSE_BOARD_SLACK = 2;

export const BOARD = {
  /** Unit value = cost × this, by star level (index 0 = 1 star). Higher stars use the last value. */
  starMultipliers: [1, 3, 9],
  /** Players whose boards make up the comparison: placements 1 to this. */
  comparePlacements: 4,
  /** Score for a board exactly equal to the top-4 median. */
  matchMedianScore: 75,
} as const;

export const ITEMS = {
  startScore: 100,
  /** Taken off for each item component still unbuilt on a unit. */
  looseComponentPenalty: 15,
  /** Finished items one unit needs to count as a full carry. */
  fullCarryItems: 3,
  /** Taken off when no unit is a full carry... */
  noFullCarryPenalty: 20,
  /** ...but only when the game reached this stage. */
  fullCarryFromStage: 4,
  /** Taken off when finished items are spread over more units than spreadLimit. */
  spreadPenalty: 10,
  spreadLimit: 4,
} as const;

/**
 * Item IDs containing this are components. Data Dragon has no "component"
 * field; this pattern is the only signal (10 items in set 18). A test fails
 * if a new set matches fewer than MIN_COMPONENTS_PER_SET.
 */
export const ITEM_COMPONENT_ID_PATTERN = /_Component_/;
export const MIN_COMPONENTS_PER_SET = 8;

export const TRAITS = {
  /**
   * Points per Riot trait style. Checked against stored games on 2026-11-11:
   * 1 bronze, 2 silver, 3 a one-unit trait that is always on (first guess: 1),
   * 4 gold, 5 presumably chromatic. Any other style (0 off, 6 no units) is 0.
   */
  stylePoints: { 1: 1, 2: 2, 3: 1, 4: 3, 5: 4 } as Readonly<Record<number, number>>,
  /** Expected trait points by final level. */
  expectedPointsByLevel: { 5: 3, 6: 4, 7: 5, 8: 6, 9: 7, 10: 8 } as Readonly<Record<number, number>>,
  /** Used below the lowest level in the table. Above the highest, the highest is used. */
  expectedPointsBelowTable: 3,
  /** Score for trait points exactly at the expected number. */
  matchExpectedScore: 75,
  /** Inactive traits (units on the board, trait not switched on) allowed before the penalty. */
  freeInactiveTraits: 2,
  inactiveTraitPenalty: 5,
} as const;

export const ECONOMY = {
  /** The winner is never penalised for leftover gold. */
  winnerScore: 100,
  /** Gold left at the end → score. First band whose maxGold is not exceeded wins. */
  bands: [
    { maxGold: 9, score: 100 },
    { maxGold: 19, score: 80 },
    { maxGold: 29, score: 60 },
    { maxGold: 49, score: 35 },
  ],
  /** 50 gold or more. */
  overflowScore: 10,
} as const;

export const LEVELLING = {
  /** Expected final level by stage reached. Stage 1 has no expectation. Later stages use the last value. */
  expectedLevelByStage: { 2: 4, 3: 5, 4: 7, 5: 8, 6: 8 } as Readonly<Record<number, number>>,
  /** Score by levels below expected: index 0 = at or above, 1 = one below… Beyond the end scores 0. */
  scoreByLevelsBelow: [100, 65, 30],
} as const;

export const SUMMARY = {
  /** When the weakest area (ignoring Result) scores at least this, there is no "next time" line. */
  noNextTimeFrom: 90,
} as const;

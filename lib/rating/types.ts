/**
 * Shapes used by the coaching grade (docs/rating-spec.md). Everything here is
 * plain data: unit cost and item kind are already resolved from set data, so
 * the grading functions never read files, the database or the network.
 */

/** The five skill areas (rating spec version 2), in the order the screen uses. */
export const AREA_KEYS = ["team", "economy", "items", "execution", "flexibility"] as const;
export type AreaKey = (typeof AREA_KEYS)[number];

export type GradeLetter = "S" | "A" | "B" | "C" | "D";

export type GradeItem = {
  id: string;
  /** True for an item component (an unbuilt part), false for a finished item. */
  isComponent: boolean;
};

export type GradeUnit = {
  characterId: string;
  /** Gold cost from set data. 0 when the set data does not know the unit. */
  cost: number;
  /** Star level, 1 to 3. */
  stars: number;
  items: GradeItem[];
};

export type GradeTrait = {
  name: string;
  numUnits: number;
  /** Riot's style number. Points per style live in config/rating.ts. */
  style: number;
  tierCurrent: number;
};

/** One player's end-of-game board, as the lobby comparison needs it. */
export type LobbyBoard = {
  placement: number;
  level: number;
  units: GradeUnit[];
};

/** The graded player's full end-of-game data. */
export type PlayerBoard = LobbyBoard & {
  /** Riot's last_round: rounds counted from the start of the game. */
  lastRound: number;
  goldLeft: number;
  traits: GradeTrait[];
};

export type GradeInput = {
  player: PlayerBoard;
  /** Every player in the match, the graded player included. Names are never needed. */
  lobby: LobbyBoard[];
};

/** Numbers behind each area's score. The summary sentences quote them. */
export type AreaFacts = {
  team: { boardValue: number; top4Median: number };
  economy: {
    goldLeft: number;
    placement: number;
    level: number;
    /** Null in stage 1, where there is no expected level. */
    expectedLevel: number | null;
    stage: number;
    /** Star points on the board (2-star = 1, 3-star = 2), or null for a sparse board. */
    starPoints: number | null;
    top4MedianStarPoints: number | null;
    /** Each part's score, or null when it had no data. */
    parts: { gold: number; level: number | null; upgrades: number | null };
  };
  items: {
    looseComponents: number;
    unitsWithFinishedItems: number;
    /** True when one unit holds the full number of finished items. */
    hasFullCarry: boolean;
    /** False in short games, where the full-carry rule is skipped. */
    carryRuleApplies: boolean;
    penalties: { looseComponents: number; noFullCarry: number; spread: number };
  };
  execution: {
    placement: number;
    /** Where your team's strength ranked among the lobby's final boards (1 = strongest). */
    expectedPlacement: number;
    /** How many boards were ranked (sparse boards are left out). */
    boardsRanked: number;
  };
  flexibility: {
    /** Other players whose board held at least FLEXIBILITY.contestedFrom of your core units. */
    contesters: number;
    /** Unit IDs of your core (most valuable units). */
    coreUnitIds: string[];
  };
};

export type GradedArea = {
  [K in AreaKey]: {
    area: K;
    status: "graded";
    /** 0 to 100, rounded to one decimal. */
    score: number;
    letter: GradeLetter;
    facts: AreaFacts[K];
  };
}[AreaKey];

export type NotEnoughDataReason =
  /** The final board had fewer units than the level allows, so it was not a real final board. */
  | "sparse-board"
  /** No usable top-4 boards in the lobby to compare with. */
  | "no-lobby-data"
  /** The game ended too early for this area to mean anything. */
  | "too-short";

export type UngradedArea = {
  area: AreaKey;
  status: "not-enough-data";
  reason: NotEnoughDataReason;
};

export type AreaResult = GradedArea | UngradedArea;

export type SummaryLine = { area: AreaKey | null; text: string };

export type GradeSummary = {
  /** One thing that went well. */
  praise: SummaryLine;
  /** One "next time, try" sentence, or null when nothing stood out. */
  nextTime: SummaryLine | null;
  /** Quick-start lesson for the next-time area, or null. */
  lessonId: string | null;
};

export type GameGrade = {
  /** 0 to 100, rounded to one decimal. Weighted over the graded areas only. */
  overall: number;
  letter: GradeLetter;
  /** All five areas, in AREA_KEYS order. */
  areas: AreaResult[];
  summary: GradeSummary;
  configVersion: number;
};

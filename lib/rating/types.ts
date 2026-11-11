/**
 * Shapes used by the coaching grade (docs/rating-spec.md). Everything here is
 * plain data: unit cost and item kind are already resolved from set data, so
 * the grading functions never read files, the database or the network.
 */

/** The six skill areas, in the order the screen and the summary use. */
export const AREA_KEYS = ["result", "board", "items", "traits", "economy", "levelling"] as const;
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
  result: { placement: number };
  board: { boardValue: number; top4Median: number };
  items: {
    looseComponents: number;
    unitsWithFinishedItems: number;
    /** True when one unit holds the full number of finished items. */
    hasFullCarry: boolean;
    /** False in short games, where the full-carry rule is skipped. */
    carryRuleApplies: boolean;
    penalties: { looseComponents: number; noFullCarry: number; spread: number };
  };
  traits: {
    level: number;
    points: number;
    expectedPoints: number;
    inactiveTraits: number;
    inactivePenalty: number;
  };
  economy: { goldLeft: number; placement: number };
  levelling: { level: number; expectedLevel: number; stage: number };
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
  /** All six areas, in AREA_KEYS order. */
  areas: AreaResult[];
  summary: GradeSummary;
  configVersion: number;
};

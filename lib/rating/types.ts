import type { RoleDamage, RoleJob } from "@/lib/sets/roles";

/**
 * Shapes used by the coaching grade (docs/rating-spec.md). Everything here is
 * plain data: unit cost and item kind are already resolved from set data, so
 * the grading functions never read files, the database or the network.
 */

/**
 * The six subjects of the coaching grade (rating spec version 3 and later), in report
 * card order. Each matches one lesson.
 */
export const AREA_KEYS = ["gold", "levelling", "upgrades", "items", "positioning", "scouting"] as const;
export type AreaKey = (typeof AREA_KEYS)[number];

export type GradeLetter = "S" | "A" | "B" | "C" | "D";

/**
 * What an item does for a unit's role (rating spec "Board words"): offensive,
 * defensive or flexible by its saved stats; "random" for an item that equips
 * random items each round (its holder's items are not judged).
 */
export type ItemRoleKind = "offensive" | "defensive" | "flexible" | "random";

export type GradeItem = {
  id: string;
  /** True for an item component (an unbuilt part), false for a finished item. */
  isComponent: boolean;
  /** Display name from set data. Falls back to the ID. */
  name?: string;
  /** For finished items. Missing means flexible. */
  kind?: ItemRoleKind;
  /** For an emblem: the trait its holder also counts as. */
  trait?: string;
  /** For an offensive item: the damage type it feeds (ITEM_STATS). Missing when it suits any carry. */
  damage?: ItemDamage;
};

/** Which kind of damage an offensive item feeds (rating spec "Board words"). */
export type ItemDamage = "attack" | "magic" | "mixed";

/** Where a unit's role plays (rating spec "Board words"): tanks in front, casters and marksmen behind, the rest either. */
export type RoleSide = "front" | "back" | "either";

export type GradeUnit = {
  characterId: string;
  /** Display name from set data. Falls back to the ID. */
  name?: string;
  /** Gold cost from set data. 0 when the set data does not know the unit. */
  cost: number;
  /** Star level, 1 to 3. */
  stars: number;
  items: GradeItem[];
  /** Front, back or either, from the unit's role in set data. Missing means either. */
  side?: RoleSide;
  /** Trait IDs from set data (emblem traits are on the items). */
  traits?: string[];
  /** How the unit deals damage, from its role in set data. Missing when unknown. */
  damage?: RoleDamage;
  /** The unit's job, from its role in set data. Missing when unknown. */
  job?: RoleJob;
};

export type GradeTrait = {
  name: string;
  numUnits: number;
  /** Riot's style number. Points per style live in config/rating.ts. */
  style: number;
  tierCurrent: number;
  /** Display name from set data. */
  label?: string;
  /** Unit counts at which the trait switches on or grows, smallest first, from set data. */
  breakpoints?: number[];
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
  /** Gold left when the game ended; null when Riot's record has no number for it. */
  goldLeft: number | null;
  traits: GradeTrait[];
};

export type GradeInput = {
  player: PlayerBoard;
  /** Every player in the match, the graded player included. Names are never needed. */
  lobby: LobbyBoard[];
};

/** Reroll, high-cost or standard, from the final board (rating spec "Board words"). */
export type BoardStyleKind = "reroll" | "high-cost" | "standard";
export type BoardStyle = { kind: BoardStyleKind; /** The reroll cost (1 to 3) for a reroll board, else null. */ rerollCost: number | null };

/** A unit named in a subject's line. */
export type NamedUnit = { name: string; cost: number; stars: number };

/** Points Items took off, by rule (rating spec "Items"). */
export type ItemPenalties = {
  fewItems: number;
  noFullCarry: number;
  wrongDamage: number;
  noFrontLine: number;
  lowValue: number;
  looseComponents: number;
  wrongRole: number;
};

/** Numbers behind each subject's score. The summary sentences quote them. */
export type AreaFacts = {
  gold: { goldLeft: number; placement: number };
  levelling: { level: number; expectedLevel: number; stage: number; style: BoardStyle };
  upgrades: {
    /** Upgrade value: each 2-star counts its cost, each 3-star three times its cost. */
    upgradeValue: number;
    top4MedianUpgradeValue: number;
    /** The most valuable upgraded unit, or null without upgrades. */
    best: NamedUnit | null;
  };
  items: {
    looseComponents: number;
    /** Names of the units holding unbuilt parts. */
    looseOn: string[];
    unitsWithFinishedItems: number;
    /** Finished items on the final board (item slots used). */
    finishedItems: number;
    /** Median finished items on the lobby's usable top-4 boards. */
    top4MedianFinishedItems: number;
    /** The main carry: the unit, not a tank, holding the most finished items. Null when no unit holds one. */
    carry: NamedUnit | null;
    /** Finished items on the main carry. */
    carryItems: number;
    /** True when the main carry holds ITEMS.fullCarryItems finished items. */
    hasFullCarry: boolean;
    /** False in short games, where the carry, front-line and low-value rules are skipped. */
    carryRuleApplies: boolean;
    /** The main carry's damage items of the other damage type, when they count against it. */
    wrongDamage: { unit: string; damage: "attack" | "magic"; items: string[] } | null;
    /** Defensive items on the front line (units not in the back line, other than the main carry). */
    frontLineDefensive: number;
    /** True when the front line holds ITEMS.frontLineItems defensive items. */
    hasFrontLine: boolean;
    /** The unit holding the most defensive items (at least ITEMS.kindHolderItems), or null. */
    tank: NamedUnit | null;
    /** 1-star low-cost units (not the main carry) holding finished items, with those items' names. */
    lowValue: { unit: string; items: string[] }[];
    /** Casters and marksmen holding defensive items and nothing offensive, with those items' names. */
    wrongRole: { unit: string; items: string[] }[];
    penalties: ItemPenalties;
  };
  /** Shown as "Making the most of your team"; the key stays "positioning" so stored grades keep working. */
  positioning: {
    placement: number;
    /** Where your team's strength ranked among the lobby's final boards (1 = strongest). */
    expectedPlacement: number;
    /** How many boards were ranked (sparse boards are left out). */
    boardsRanked: number;
  };
  /** Shown as "Contested units"; the key stays "scouting" so stored grades keep working. */
  scouting: {
    /** Other players whose usable final board held at least SCOUTING.contestedFrom of your core units. */
    contesters: number;
    /** Unit IDs of your core (most valuable units). */
    coreUnitIds: string[];
    /** Names of the core units, same order. */
    coreNames: string[];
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
  | "too-short"
  /** Riot's record of the game has no number for what this area needs (gold left at the end). */
  | "not-recorded";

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
  /** Id of the lesson for the next-time area (any track), or null. */
  lessonId: string | null;
  /** Display-only notes on the team (idle units, a low-cost carry not at 3 stars). Never part of the grade. */
  teamNotes?: string[];
  /** Display-only line on the lobby: its level and your team against the top 4. Never names a player. */
  lobby?: string | null;
};

export type GameGrade = {
  /** 0 to 100, rounded to one decimal. Weighted over the graded areas only. */
  overall: number;
  letter: GradeLetter;
  /** All six subjects, in AREA_KEYS order. */
  areas: AreaResult[];
  summary: GradeSummary;
  configVersion: number;
};

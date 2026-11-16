// Words shown with the coaching grade. Numbers live in config/rating.ts.
// Each area points at the lesson that teaches it best, in any track (lesson
// ids are unique across tracks; lib/lessons lessonLink adds the track).
import type { AreaKey, GradeLetter } from "@/lib/rating/types";

export type AreaInfo = {
  /** Short name shown on the screen. */
  name: string;
  /** One line on what the area measures. */
  measures: string;
  /** Id of the lesson that teaches this area (any track), or null. */
  lessonId: string | null;
};

export const AREA_INFO: Record<AreaKey, AreaInfo> = {
  gold: {
    name: "Gold",
    measures:
      "How much gold you still held when your game ended: gold left over at the end buys nothing. Riot's record shows only that last number, not when you spent.",
    lessonId: "gold",
  },
  levelling: {
    name: "Leveling",
    measures:
      "Whether your final level matches how long you lasted, for the kind of board you played: reroll boards stay lower on purpose, boards made mostly of 4-cost and 5-cost units aim for level 9 late in the game. Riot's record shows only your final level, not when you leveled.",
    lessonId: "level-or-reroll",
  },
  upgrades: {
    name: "Upgrades",
    measures:
      "How much the 2-star and 3-star units on your final team were worth, next to the top-4 teams in your game. Each upgrade counts its unit's cost (a 3-star three times), so upgrading a 4-cost unit counts for more than a 1-cost.",
    lessonId: "shop-and-upgrades",
  },
  items: {
    name: "Items",
    measures:
      "The items on your final team: how many finished items it held next to the top-4 teams in your game, whether your main damage dealer (the unit holding the most damage items) ended with 3 that suit its damage type, whether your front line held defensive items, and whether components sat unbuilt or items sat on cheap 1-star units. It sees the items at the end, not when you built them.",
    lessonId: "items",
  },
  positioning: {
    name: "Making the most of your team",
    measures:
      "Where you finished, against where your final team's strength said you would. Strength adds up each unit's cost and star level, next to the other final teams in your game. It can't see where units stood or how fights went, and players knocked out early leave earlier teams, so it's a rough guide.",
    // The lesson on reading lost fights and strengthening the side that gives way: what lifts a team above its strength.
    lessonId: "frontline-or-backline",
  },
  scouting: {
    name: "Contested units",
    measures:
      "How many other players' final teams held 2 or more of your 3 strongest units. Units in more than one team share the same copies. It compares final teams only: it can't see whose boards you looked at or what your shops offered.",
    lessonId: "scouting-and-pivoting",
  },
};

/**
 * Teacher's comments for the report card, by subject and how the average
 * went: strong (S or A), steady (B), practice (C or D). Kind and specific,
 * never "bad" or "wrong".
 */
export const REPORT_COMMENTS: Record<AreaKey, { strong: string; steady: string; practice: string }> = {
  gold: {
    strong: "Rarely ends a game with gold left over.",
    steady: "Usually ends with little gold, but some games end with gold left over.",
    practice: "Often ends with gold left over. Spend it before your last fights.",
  },
  levelling: {
    strong: "Usually reaches a level that matches how long the game lasted.",
    steady: "Mostly reaches that level, but sometimes ends a level short.",
    practice: "Often ends a level or two short for how long the game lasted and the board played. Check the pace for your kind of board.",
  },
  upgrades: {
    strong: "Builds well-upgraded teams with plenty of 2-stars.",
    steady: "Upgrades a fair number of units.",
    practice: "Few 2-star units. Buy copies of units you'll keep, and finish the set of three.",
  },
  items: {
    strong: "Ends games with items finished: three on one strong unit and defensive ones on the tank.",
    steady: "Ends with most items finished, but sometimes with fewer items than the top 4, a carry short of a full set of items or a front line without defensive items.",
    practice: "Often ends with components unbuilt. Combine them once they make an item a unit on your team can use.",
  },
  positioning: {
    strong: "Often finishes higher than the team's strength suggests.",
    steady: "Finishes about where the team's strength suggests.",
    practice: "Often finishes below the team's strength. Watch how you lose fights and fix the side that gives way first.",
  },
  scouting: {
    strong: "Usually the only one in the game ending with their main units.",
    steady: "Sometimes ends sharing main units with another player.",
    practice: "Often ends sharing main units with other players. Look at other boards early.",
  },
};

/**
 * One thing to practise for each subject, shown in the full report. Plain
 * advice from the lesson; numbers stay in the lesson itself.
 */
export const REPORT_TIPS: Record<AreaKey, string> = {
  gold: "It depends on your health, the stage and your board. In stages 2 and 3, save toward full interest. Spend then on levels that keep you on pace, units that make your board stronger now, and a roll or two with a purpose, like a win streak worth keeping. A reroll board instead rolls the gold above full interest at its level. Once your health runs low, or from stage 5, spend: gold you hold when you're knocked out buys nothing. Keep it only for a level you'll buy next round.",
  levelling: "It depends on your board. A board built on a 4-cost carry keeps on pace for its big roll at level 8 in stage 4, then levels to 9 in stage 5, sooner when its units are 2-star and gold is spare. One built on a 5-cost carry reaches 8 on pace, then goes on to level 9 before its big roll. A reroll board stays at its level until its 3-stars are done, it settles for 2-stars or its plan's round to level comes. It levels sooner if health gets low. The lesson gives a pace for each.",
  upgrades: "Buy copies of units you'll keep. Three copies join into a 2-star, which is far stronger than three separate units.",
  items: "Combine components as soon as they make an item a unit on your team can use; hold one back only while you're healthy and winning. Give damage items to one strong unit until it holds three.",
  positioning: "After a lost fight, check which side gave way first. If your front line fell fast, strengthen it; if it held but the enemy never fell, add damage.",
  scouting: "Early on, look at every other board once. If two players are already collecting the units you want, pick a different team before you commit.",
};

/**
 * The game summary's leveling advice, by what the board needed (lib/rating/summary.ts picks one from the
 * board's style and the level it was short of): it depends on the board (docs/rules/spending.md).
 */
export const LEVEL_ADVICE = {
  /** A board that levels up, short of its level. */
  onPace: "try keeping your levels on pace for your board's big roll",
  /** A board of 4-cost and 5-cost units, short of level 9 late in the game. */
  toNine: "try pushing on to level 9 in stage 5, sooner once your carry and main tank are upgraded and gold is spare; a board built on a 5-cost carry gets there before its big roll, since 5-cost units are rare below 9",
  /** A reroll board, short of the level it rolls at. */
  rerollLevel: "try reaching the level your reroll board rolls at on time",
  /** A reroll board, short of the levels that come after its rolling. */
  afterReroll: "try leveling again once your reroll units are 3-star or you settle for 2-stars, or on your plan's own rounds to level",
} as const;

/** Lesson for a near-empty final board: it teaches that your level is how many units you can field. */
export const SPARSE_BOARD_LESSON_ID = "level-or-reroll";

/** Word shown next to each letter, so the grade never relies on colour or letter alone. */
export const LETTER_LABELS: Record<GradeLetter, string> = {
  S: "Excellent",
  A: "Strong",
  B: "Solid",
  C: "Getting there",
  D: "Room to grow",
};

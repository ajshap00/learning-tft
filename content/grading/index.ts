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
    measures: "How much gold was left unspent when your game ended. Gold you still hold at the end buys nothing.",
    lessonId: "gold",
  },
  levelling: {
    name: "Levelling",
    measures: "Whether your level kept up with how long your game lasted, so your board had room for enough units.",
    lessonId: "level-or-reroll",
  },
  upgrades: {
    name: "Upgrades",
    measures: "How many of your units were 2-star or 3-star, next to the top 4 teams in your game.",
    lessonId: "shop-and-upgrades",
  },
  items: {
    name: "Items",
    measures: "Whether item parts were combined into finished items and given to a strong unit.",
    lessonId: "items",
  },
  positioning: {
    name: "Positioning",
    measures:
      "Where your team's strength said you would finish, against where you did. Finishing higher means your fights went well: where you placed units, and how you saved health.",
    lessonId: "positioning",
  },
  scouting: {
    name: "Scouting",
    measures:
      "How many other players were building around the same main units as you. Looking at other boards early helps you pick units nobody else wants.",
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
    strong: "Spends gold well and rarely ends a game holding any.",
    steady: "Usually spends gold, but some games end with gold left over.",
    practice: "Often finishes with gold unspent. Spend it before the end.",
  },
  levelling: {
    strong: "Keeps their level on pace with the game.",
    steady: "Mostly on pace, sometimes a level behind.",
    practice: "Often a level or two behind. Level up a little sooner.",
  },
  upgrades: {
    strong: "Builds well-upgraded teams with plenty of 2-stars.",
    steady: "Upgrades a fair number of units.",
    practice: "Few 2-star units. Buy pairs early and finish the set of three.",
  },
  items: {
    strong: "Builds items quickly and stacks them on one strong unit.",
    steady: "Builds most items; sometimes spreads them thin.",
    practice: "Leaves item parts unbuilt. Combine them early.",
  },
  positioning: {
    strong: "Wins more fights than the team's strength suggests.",
    steady: "Finishes about where the team's strength suggests.",
    practice: "Finishes below the team's strength. Watch other boards and move units between rounds.",
  },
  scouting: {
    strong: "Usually has their main units to themselves.",
    steady: "Sometimes shares main units with another player.",
    practice: "Often fights others for the same units. Look at other boards early.",
  },
};

/**
 * One thing to practise for each subject, shown in the full report. Plain
 * advice from the lesson; numbers stay in the lesson itself.
 */
export const REPORT_TIPS: Record<AreaKey, string> = {
  gold: "Save while it pays interest, then spend what you hold before your last fights: refresh the shop for upgrades or buy experience.",
  levelling: "Buy experience a little earlier each stage, so your board always has room for one more unit. The lesson gives a pace to follow.",
  upgrades: "Buy a unit whenever you already own a copy of it. Three copies join into a 2-star, which is far stronger than three separate units.",
  items: "Combine two item parts as soon as you hold them, and give finished items to one strong unit until it holds three.",
  positioning: "Between rounds, look at the board you will fight next. Keep tough units in front and move your main damage dealer away from their strongest side.",
  scouting: "Early on, look at every other board once. If two players already hold the units you want, pick a different team before you commit.",
};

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

/** "What this grade can't see": the known limits from docs/rating-spec.md, in plain words. */
export const GRADE_LIMITS: string[] = [
  "It only sees how the game ended. It can't see what you did during the game: when you spent gold, when you rerolled (paid to refresh the shop), where you placed units, or what you looked at on other boards. Positioning and Scouting are worked out from the end of the game, not watched.",
  "Your place is shown beside the grade, not inside it. Positioning compares your place with your team's strength instead, so a strong game can still earn a good grade without a win.",
  "Players knocked out early leave their teams from earlier in the game, so team comparisons and Positioning are a rough guide, not an exact measure.",
  "It doesn't yet know which team plans are strong this patch or which items suit each unit. That comes later.",
  "The numbers behind each grade are first guesses. They will be tuned once more games are stored.",
];

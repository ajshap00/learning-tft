// Words shown with the coaching grade. Numbers live in config/rating.ts.
// Until advanced lessons exist (milestone 5), each area points at the
// quick-start lesson that teaches it.
import type { AreaKey, GradeLetter } from "@/lib/rating/types";

export type AreaInfo = {
  /** Short name shown on the screen. */
  name: string;
  /** One line on what the area measures. */
  measures: string;
  /** Quick-start lesson that teaches this area, or null. */
  lessonId: string | null;
};

export const AREA_INFO: Record<AreaKey, AreaInfo> = {
  result: {
    name: "Result",
    measures: "Where you finished out of 8 players.",
    lessonId: "how-you-win",
  },
  board: {
    name: "Team strength",
    measures:
      "How strong your final team was, next to the top 4 teams in your game. Expensive units and upgraded (2-star and 3-star) units count for much more.",
    lessonId: "shop-and-upgrades",
  },
  items: {
    name: "Items",
    measures: "Whether item parts were combined into finished items and given to a strong unit.",
    lessonId: "items",
  },
  traits: {
    name: "Traits",
    measures:
      "How many trait bonuses your final team had switched on for its level. Each switched-on bonus adds points, and higher tiers add more.",
    lessonId: "traits",
  },
  economy: {
    name: "Gold",
    measures: "How much gold was left unspent when your game ended.",
    lessonId: "gold",
  },
  levelling: {
    name: "Levelling",
    measures: "Whether your level kept up with how long your game lasted.",
    lessonId: "level-or-reroll",
  },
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
  "It only sees how the game ended. It can't see what you did during the game: when you spent gold, when you rerolled (paid to refresh the shop), where you placed units, or what you looked at on other boards.",
  "Result and team strength move together. A weaker final team is often the effect of earlier choices, not the cause.",
  "Games that end early give it less to go on, so their grades are rougher.",
  "The numbers behind each grade are first guesses. They will be tuned once more games are stored.",
];

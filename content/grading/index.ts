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
  team: {
    name: "Team strength",
    measures:
      "How strong your final team was, next to the top 4 teams in your game. Expensive units and upgraded (2-star and 3-star) units count for much more.",
    lessonId: "shop-and-upgrades",
  },
  economy: {
    name: "Economy",
    measures:
      "How well you used your gold: how much was left unspent, whether your level kept up with the game, and how many units you upgraded, next to the top 4.",
    lessonId: "gold",
  },
  items: {
    name: "Items",
    measures: "Whether item parts were combined into finished items and given to a strong unit.",
    lessonId: "items",
  },
  execution: {
    name: "Execution",
    measures:
      "Where your team's strength said you would finish, against where you did. Finishing higher means the little things went well: positioning, looking at other boards, saving health.",
    lessonId: "positioning",
  },
  flexibility: {
    name: "Flexibility",
    measures:
      "How many other players were building around the same main units as you. Fewer means more copies for you, so it pays to look at other boards and adapt.",
    lessonId: "first-game-plan",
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
  "Your place is shown beside the grade, not inside it. Execution compares your place with your team's strength instead, so a strong game can still earn a good grade without a win.",
  "Players knocked out early leave their teams from earlier in the game, so team comparisons and Execution are a rough guide, not an exact measure.",
  "It doesn't yet know which team plans are strong this patch or which items suit each unit. That comes later.",
  "The numbers behind each grade are first guesses. They will be tuned once more games are stored.",
];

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
      "How strong your final team was (unit cost times star level), next to the top 4 teams in your game.",
    lessonId: "shop-and-upgrades",
  },
  items: {
    name: "Items",
    measures: "Whether item parts were combined into finished items and given to a strong unit.",
    lessonId: "items",
  },
  traits: {
    name: "Traits",
    measures: "How many trait bonuses your final team had switched on for its level.",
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

/** Word shown next to each letter, so the grade never relies on colour or letter alone. */
export const LETTER_LABELS: Record<GradeLetter, string> = {
  S: "Excellent",
  A: "Strong",
  B: "Solid",
  C: "Getting there",
  D: "Room to grow",
};

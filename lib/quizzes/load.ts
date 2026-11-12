import "server-only";

import levelOrRoll from "@/content/quizzes/level-or-roll.json";
import rules from "@/data/rules.json";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { toQuizKit, validateScenarios } from "./kit";
import type { QuizKit } from "./types";

/** The quiz kit for the current set, or null when its data was never downloaded. */
export function getQuizKit(): QuizKit | null {
  const lookup = getSetLookup(currentSetNumber());
  if (!lookup) return null;
  return toQuizKit(getCatalog(lookup), validateScenarios(levelOrRoll, rules), rules);
}

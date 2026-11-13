import "server-only";

import levelOrRoll from "@/content/quizzes/level-or-roll.json";
import rules from "@/data/rules.json";
import { getRecommendedBoards } from "@/lib/boards";
import { getLesson } from "@/lib/lessons";
import { augmentChoiceView } from "@/lib/lessons/augment-examples";
import { currentSetNumber, getSetLookup, loadSetFile } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { toQuizKit, validateScenarios, variantBoardIds } from "./kit";
import { KIND_LESSON, type QuizKind, type QuizKit } from "./types";

/** Each kind's lesson title and link, for those whose lesson exists. */
export function quizLessons(): QuizKit["lessons"] {
  const out: QuizKit["lessons"] = {};
  for (const [kind, { track, id }] of Object.entries(KIND_LESSON) as [QuizKind, { track: (typeof KIND_LESSON)[QuizKind]["track"]; id: string }][]) {
    const lesson = getLesson(track, id);
    if (lesson) out[kind] = { title: lesson.title, href: `/lessons/${track}/${id}` };
  }
  return out;
}

/** The quiz kit for the current set, or null when its data was never downloaded. */
export function getQuizKit(): QuizKit | null {
  const setNumber = currentSetNumber();
  const lookup = getSetLookup(setNumber);
  if (!lookup) return null;
  const boards = getRecommendedBoards(setNumber)?.boards ?? [];
  return toQuizKit(getCatalog(lookup), validateScenarios(levelOrRoll, rules), rules, {
    shopOdds: lookup.shopOdds(),
    augments: augmentChoiceView(setNumber, lookup),
    boards,
    variantIds: boards.length > 0 ? variantBoardIds(loadSetFile<unknown>("meta-boards.json", setNumber)) : new Set(),
    lessons: quizLessons(),
  });
}

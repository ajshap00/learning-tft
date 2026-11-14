import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { FINAL_QUIZ } from "@/config/quiz";
import { getLessons, lessonValues } from "@/lib/lessons";
import type { TrackId } from "@/lib/lessons/types";
import type { FinalQuestion } from "./final";
import { finalBankProblems, resolveFinalBank } from "./final-bank";

/** Where a track's final quiz bank lives. */
export const finalBankPath = (track: TrackId, root: string = process.cwd()) => path.join(root, "content", "quizzes", "final", `${track}.json`);

/**
 * A track's final quiz questions, checked and with placeholders filled, or
 * null when the bank is missing or has problems (logged; the tests fail on
 * them). Read fresh on each call, like the advanced quiz bank, so an edit
 * shows without restarting the dev server; the final quiz pages are
 * prerendered, so in production this runs at build time.
 */
export function loadFinalBank(track: TrackId): FinalQuestion[] | null {
  const where = finalBankPath(track);
  if (!existsSync(where)) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(where, "utf8"));
  } catch (error) {
    console.error(`content/quizzes/final/${track}.json is not valid JSON and is not used: ${(error as Error).message}`);
    return null;
  }
  const values = lessonValues();
  const problems = finalBankProblems(raw, track, {
    lessonIds: getLessons(track).map((l) => l.id),
    values,
    minPool: FINAL_QUIZ.minPool[track],
    count: FINAL_QUIZ.questions[track],
  });
  if (problems.length > 0) {
    console.error(`content/quizzes/final/${track}.json has problems and is not used:\n${problems.join("\n")}`);
    return null;
  }
  return resolveFinalBank(raw, values);
}

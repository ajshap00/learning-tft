import { seededRng } from "@/lib/game/sandbox";
import { shuffle } from "@/lib/util/rng";
import type { CheckOption, LessonCheck } from "./types";

/** A 32-bit FNV-1a hash of the text, used as a seed. */
function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * The order a check question's options are shown in. Lesson files tend to list
 * the right answer first, so the options are shuffled, seeded from the question
 * text: the same order on every visit and on the server and the client.
 */
export function orderedOptions(check: Pick<LessonCheck, "question" | "options">): CheckOption[] {
  return shuffle(seededRng(hashText(check.question)), check.options);
}

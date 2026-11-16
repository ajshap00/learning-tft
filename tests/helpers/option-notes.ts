import { TRACK_IDS, getLessons, type LessonCheck } from "@/lib/lessons";
import { getReplays } from "@/lib/lessons/replays";

/** The wrong options of these checks that have no "why not" note, as "<where> checks[n] <option id>". */
function missingIn(where: string, checks: LessonCheck[]): string[] {
  return checks.flatMap((check, n) =>
    check.options.filter((o) => o.id !== check.correctOptionId && !check.optionNotes?.[o.id]).map((o) => `${where} checks[${n}] ${o.id}`),
  );
}

/**
 * Every lesson and replay Quick check option that is wrong and still has no
 * optionNotes entry ("<lesson id>[/<replay id>] checks[n] <option id>"), so a
 * wrong pick there falls back to the plain "Not quite" text.
 */
export function missingOptionNotes(): string[] {
  return TRACK_IDS.flatMap((track) =>
    getLessons(track).flatMap((lesson) => [
      ...missingIn(lesson.id, lesson.checks),
      ...getReplays(lesson.id).flatMap((replay) => missingIn(`${lesson.id}/${replay.id}`, replay.checks)),
    ]),
  );
}

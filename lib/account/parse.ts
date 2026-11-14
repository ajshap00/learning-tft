import { FINAL_QUIZ, QUIZ } from "@/config/quiz";
import { TRACK_IDS, type TrackId } from "@/lib/lessons/types";
import type { AttemptResult } from "@/lib/quizzes/history";
import { emptyProgress, type LessonResult, type Progress } from "@/lib/lessons/progress";
import { emptyGradebook, type Gradebook } from "@/lib/quizzes/gradebook";
import { QUIZ_SUBJECTS, type QuizSubject } from "@/lib/quizzes/types";
import type { TimedAnswer } from "./learning";

/**
 * Checks the JSON bodies the browser sends to the account routes. Only known
 * lesson IDs and quiz subjects pass, every time must be a plausible one (not
 * before times were kept, not in the future), lists are capped, and anything
 * else in the body is ignored. A malformed body gives null (a 400).
 */

/** Earliest time accepted (times were first recorded in November 2026; a little slack before). */
export const EARLIEST_TIME = Date.UTC(2026, 0, 1);
/** How far ahead of the server's clock a browser's clock may run. */
export const CLOCK_SLACK_MS = 24 * 60 * 60 * 1000;
/** More lessons than the course has is never a real upload. */
const MAX_LESSONS = 500;

const SUBJECTS = new Set<string>(QUIZ_SUBJECTS.map((s) => s.id));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTime(value: unknown, now: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= EARLIEST_TIME && value <= now + CLOCK_SLACK_MS;
}

export function isQuizSubject(value: unknown): value is QuizSubject {
  return typeof value === "string" && SUBJECTS.has(value);
}

type Known = { lessonIds: ReadonlySet<string>; now: number };

/** A progress object from the browser: known lessons only; a lesson's time is kept only when plausible. */
function parseProgressBody(value: unknown, { lessonIds, now }: Known): Progress | null {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.completed)) return null;
  const entries = Object.entries(value.completed);
  if (entries.length > MAX_LESSONS) return null;
  const progress = emptyProgress();
  for (const [id, entry] of entries) {
    if (!lessonIds.has(id) || !isRecord(entry) || typeof entry.firstTryCorrect !== "boolean") continue;
    const result: LessonResult = { firstTryCorrect: entry.firstTryCorrect };
    if (isTime(entry.at, now)) result.at = entry.at;
    progress.completed[id] = result;
  }
  return progress;
}

/** A gradebook from the browser (version 2, every answer timed; stampUntimed runs before an upload). */
function parseGradebookBody(value: unknown, now: number): Gradebook | null {
  if (!isRecord(value) || value.version !== 2 || !isRecord(value.answers)) return null;
  const book = emptyGradebook();
  for (const { id } of QUIZ_SUBJECTS) {
    const list = value.answers[id];
    if (list === undefined) continue;
    if (!Array.isArray(list) || list.length > QUIZ.windowSize * 5) return null;
    book.answers[id] = list
      .filter((a): a is { correct: boolean; at: number } => isRecord(a) && typeof a.correct === "boolean" && isTime(a.at, now))
      .map((a) => ({ correct: a.correct, at: a.at }))
      .slice(-QUIZ.windowSize);
  }
  return book;
}

/** POST /api/account/import: `{ progress, gradebook }`. */
export function parseImportBody(body: unknown, known: Known): { progress: Progress; gradebook: Gradebook } | null {
  if (!isRecord(body)) return null;
  const progress = parseProgressBody(body.progress, known);
  const gradebook = parseGradebookBody(body.gradebook, known.now);
  return progress && gradebook ? { progress, gradebook } : null;
}

/** POST /api/lessons/[id]/complete: `{ firstTryCorrect, at? }`. A missing time means now. */
export function parseCompleteBody(body: unknown, now: number): Required<LessonResult> | null {
  if (!isRecord(body) || typeof body.firstTryCorrect !== "boolean") return null;
  if (body.at === undefined) return { firstTryCorrect: body.firstTryCorrect, at: now };
  return isTime(body.at, now) ? { firstTryCorrect: body.firstTryCorrect, at: body.at } : null;
}

/** DELETE /api/lessons/progress: `{ lessonIds }`, known lessons only, each once. */
export function parseForgetBody(body: unknown, lessonIds: ReadonlySet<string>): string[] | null {
  if (!isRecord(body) || !Array.isArray(body.lessonIds) || body.lessonIds.length > MAX_LESSONS) return null;
  const ids = body.lessonIds.filter((id): id is string => typeof id === "string" && lessonIds.has(id));
  return [...new Set(ids)];
}

/** POST /api/quizzes/answers: `{ subject, correct, at? }`. A missing time means now. */
export function parseAnswerBody(body: unknown, now: number): { subject: QuizSubject; answer: TimedAnswer } | null {
  if (!isRecord(body) || !isQuizSubject(body.subject) || typeof body.correct !== "boolean") return null;
  if (body.at === undefined) return { subject: body.subject, answer: { correct: body.correct, at: now } };
  return isTime(body.at, now) ? { subject: body.subject, answer: { correct: body.correct, at: body.at } } : null;
}

const isTrackId = (v: unknown): v is TrackId => typeof v === "string" && (TRACK_IDS as readonly string[]).includes(v);

/** One final quiz result from the browser: a known track, the configured number of questions, a plausible time. */
function parseFinalResult(value: unknown, now: number): { trackId: TrackId; result: AttemptResult } | null {
  if (!isRecord(value) || !isTrackId(value.trackId)) return null;
  const { right, total } = value;
  const trackId = value.trackId;
  if (total !== FINAL_QUIZ.questions[trackId] || typeof right !== "number" || !Number.isInteger(right) || right < 0 || right > total) return null;
  if (value.at === undefined) return { trackId, result: { right, total, at: now } };
  return isTime(value.at, now) ? { trackId, result: { right, total, at: value.at } } : null;
}

/** POST /api/quizzes/final: `{ trackId, right, total, at? }`. A missing time means now. */
export function parseFinalResultBody(body: unknown, now: number): { trackId: TrackId; result: AttemptResult } | null {
  return parseFinalResult(body, now);
}

/**
 * The import's optional `finalResults` (a browser from before final quizzes
 * sends none): `{ [trackId]: [{ right, total, at }] }`, bad entries dropped.
 * A malformed value counts as none rather than failing the whole import.
 */
export function parseFinalResultsBody(value: unknown, now: number): { trackId: TrackId; result: AttemptResult }[] {
  if (!isRecord(value)) return [];
  return Object.entries(value).flatMap(([trackId, list]) =>
    Array.isArray(list)
      ? list.slice(0, FINAL_QUIZ.resultsKept * 5).flatMap((r) => {
          const parsed = parseFinalResult(isRecord(r) ? { ...r, trackId } : null, now);
          return parsed ? [parsed] : [];
        })
      : [],
  );
}

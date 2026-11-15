// A quiz attempt: made once when a quiz starts (never on render), saved on
// this device, resumed after a refresh at the same question, cleared when it
// finishes. It holds the questions themselves (options already arranged), so
// a resumed attempt shows exactly what it showed before. Pure functions:
// storage is passed in.
import { QUIZ, QUIZ_SELECTION } from "@/config/quiz";
import type { Rng } from "@/lib/game/sandbox";
import type { StorageLike } from "@/lib/lessons/progress";
import type { RunChoice, SeenKeys } from "./bank";
import { parseGradebook, type Gradebook } from "./gradebook";
import { buildRun } from "./select";
import { KIND_SUBJECT, PICTURE_TYPES, MIX_CHOICES, QUIZ_SUBJECTS, type QuizKit, type QuizQuestion } from "./types";

export const ATTEMPT_KEY = "learning-tft:quiz-attempt";

/** Bump when QuizQuestion, QuizPicture or this shape changes: older saved attempts are then dropped. */
export const ATTEMPT_VERSION = 3;

export type QuizAttempt = {
  version: typeof ATTEMPT_VERSION;
  /** Tells attempts apart (React keys, two tabs). */
  id: string;
  choice: RunChoice;
  questions: QuizQuestion[];
  /** The option picked for each question answered so far, in order. */
  picks: string[];
  /** The question on screen: equal to picks.length, or one less while the answer's feedback shows. */
  index: number;
  /** When the attempt was made (ms since 1970). */
  startedAt: number;
  /** The gradebook when it started, to show how each letter moved. */
  before: Gradebook;
};

/**
 * A new attempt of `choice`, or null when the kit cannot ask it. `seen` are
 * the device's recent keys (lib/quizzes/history.ts), steering it to new
 * questions.
 */
export function makeAttempt(
  kit: QuizKit,
  choice: RunChoice,
  { rng, seen = {}, now, before, count = QUIZ.questionsPerRun }: { rng: Rng; seen?: SeenKeys; now: number; before: Gradebook; count?: number },
): QuizAttempt | null {
  const questions = buildRun(kit, choice, { rng, seen, count });
  if (questions.length === 0) return null;
  const id = `${now.toString(36)}-${Math.floor(rng() * 2 ** 31).toString(36)}`;
  return { version: ATTEMPT_VERSION, id, choice, questions, picks: [], index: 0, startedAt: now, before };
}

/** What answering needs from an attempt; quiz attempts and final quiz attempts (lib/quizzes/final.ts) both have it. */
type Answerable = { index: number; picks: string[]; questions: { options: { id: string }[]; correctOptionId: string }[] };

/** The attempt with `optionId` picked for the question on screen, or null when it was already answered (a second tab, a double click). */
export function withPick<A extends Answerable>(attempt: A, index: number, optionId: string): A | null {
  if (index !== attempt.index || attempt.picks.length !== index) return null;
  if (!attempt.questions[index]?.options.some((o) => o.id === optionId)) return null;
  return { ...attempt, picks: [...attempt.picks, optionId] };
}

/** The attempt moved to the next question, or null when the answered one was the last (the attempt is finished). */
export function advance<A extends Answerable>(attempt: A): A | null {
  if (attempt.picks.length <= attempt.index) return attempt;
  return attempt.index + 1 >= attempt.questions.length ? null : { ...attempt, index: attempt.index + 1 };
}

/** Right answers so far, of the questions in the attempt. */
export function attemptScore(attempt: Pick<Answerable, "questions" | "picks">): { right: number; answered: number; total: number } {
  const right = attempt.picks.filter((p, i) => attempt.questions[i]?.correctOptionId === p).length;
  return { right, answered: attempt.picks.length, total: attempt.questions.length };
}

// Checking a saved attempt: anything off and the whole attempt is dropped.

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const CHOICES = new Set<string>([...QUIZ_SUBJECTS.map((s) => s.id), ...MIX_CHOICES]);
const PICTURES = new Set<string>(PICTURE_TYPES);

function isQuestion(q: unknown): q is QuizQuestion {
  if (!isRecord(q) || !text(q.key) || !text(q.kind) || !(q.kind in KIND_SUBJECT) || !text(q.prompt) || !text(q.explanation)) return false;
  if (!QUIZ_SUBJECTS.some((s) => s.id === q.subject)) return false;
  if (q.picture !== undefined && (!isRecord(q.picture) || !PICTURES.has(q.picture.type as string))) return false;
  if (!Array.isArray(q.options) || q.options.length < 2) return false;
  const ids = q.options.map((o) => (isRecord(o) && text(o.id) && text(o.text) ? o.id : null));
  if (ids.includes(null) || new Set(ids).size !== ids.length) return false;
  if (!ids.includes(q.correctOptionId as string)) return false;
  if (q.optionNotes !== undefined && (!isRecord(q.optionNotes) || !Object.values(q.optionNotes).every((n) => typeof n === "string"))) return false;
  return true;
}

/**
 * Read a saved attempt. Null when there is none, it is malformed, saved in an
 * older shape (ATTEMPT_VERSION), or older than `QUIZ_SELECTION.attemptMaxAgeDays`
 * at `now` (null skips the age check, for a pure render).
 */
export function parseAttempt(raw: string | null | undefined, now: number | null): QuizAttempt | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data) || data.version !== ATTEMPT_VERSION || !text(data.id) || !CHOICES.has(data.choice as string)) return null;
  const { questions, picks, index, startedAt } = data;
  if (typeof startedAt !== "number" || !Number.isFinite(startedAt)) return null;
  if (now !== null && (startedAt > now + 60_000 || now - startedAt > QUIZ_SELECTION.attemptMaxAgeDays * 86_400_000)) return null;
  if (!Array.isArray(questions) || questions.length === 0 || !questions.every(isQuestion)) return null;
  if (new Set(questions.map((q) => q.key)).size !== questions.length) return null;
  if (!Array.isArray(picks) || picks.length > questions.length) return null;
  if (!picks.every((p, i) => typeof p === "string" && questions[i].options.some((o) => o.id === p))) return null;
  if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= questions.length) return null;
  if (picks.length !== index && picks.length !== index + 1) return null;
  return {
    version: ATTEMPT_VERSION,
    id: data.id,
    choice: data.choice as RunChoice,
    questions,
    picks: picks as string[],
    index,
    startedAt,
    before: parseGradebook(JSON.stringify(data.before ?? null)),
  };
}

export function serializeAttempt(attempt: QuizAttempt): string {
  return JSON.stringify(attempt);
}

// Storage wrappers: every access is guarded, so blocked storage never breaks a quiz.

export function loadAttempt(storage: StorageLike | null | undefined, now: number): QuizAttempt | null {
  if (!storage) return null;
  try {
    return parseAttempt(storage.getItem(ATTEMPT_KEY), now);
  } catch {
    return null;
  }
}

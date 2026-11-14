// What this device remembers between quiz attempts: the question keys seen
// lately per subject (so the next attempt asks new ones) and the last few
// finished scores per quiz (for "last time" on the results). Device only, no
// server copy; the gradebook (lib/quizzes/gradebook.ts) is untouched by it.
// Pure functions: storage is passed in.
import { QUIZ_SELECTION } from "@/config/quiz";
import type { StorageLike } from "@/lib/lessons/progress";
import type { RunChoice } from "./bank";
import { MIX_CHOICES, QUIZ_SUBJECTS, type QuizSubject } from "./types";

export const HISTORY_KEY = "learning-tft:quiz-history:v1";

/** One finished attempt: how many right of how many, and when (ms since 1970). */
export type AttemptResult = { right: number; total: number; at: number };

export type QuizHistory = {
  version: 1;
  /** Per subject, question keys answered lately, most recent first, at most `QUIZ_SELECTION.recentPerSubject`. */
  seen: Partial<Record<QuizSubject, string[]>>;
  /** Per quiz (a subject or a track's mix, lib/quizzes/bank.ts TRACK_MIX), the last finished attempts, most recent first. */
  results: Partial<Record<RunChoice, AttemptResult[]>>;
};

const SUBJECT_IDS = new Set<string>(QUIZ_SUBJECTS.map((s) => s.id));
const CHOICES = new Set<string>([...SUBJECT_IDS, ...MIX_CHOICES]);

export function emptyHistory(): QuizHistory {
  return { version: 1, seen: {}, results: {} };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;

function isResult(value: unknown): value is AttemptResult {
  return isRecord(value) && whole(value.right) && whole(value.total) && value.total > 0 && value.right <= value.total && typeof value.at === "number" && Number.isFinite(value.at);
}

/** Read stored history; anything malformed is dropped piece by piece (a bad file gives an empty history). */
export function parseHistory(raw: string | null | undefined): QuizHistory {
  const out = emptyHistory();
  if (!raw) return out;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return out;
  }
  if (!isRecord(data) || data.version !== 1) return out;
  if (isRecord(data.seen)) {
    for (const [id, list] of Object.entries(data.seen)) {
      if (!SUBJECT_IDS.has(id) || !Array.isArray(list)) continue;
      const keys = [...new Set(list.filter((k): k is string => typeof k === "string" && k.length > 0))];
      out.seen[id as QuizSubject] = keys.slice(0, QUIZ_SELECTION.recentPerSubject);
    }
  }
  if (isRecord(data.results)) {
    for (const [id, list] of Object.entries(data.results)) {
      if (!CHOICES.has(id) || !Array.isArray(list)) continue;
      out.results[id as RunChoice] = list.filter(isResult).map((r) => ({ right: r.right, total: r.total, at: r.at })).slice(0, QUIZ_SELECTION.resultsKept);
    }
  }
  return out;
}

export function serializeHistory(history: QuizHistory): string {
  return JSON.stringify(history);
}

/** Count a question as seen: its key moves to the front of its subject's list. */
export function markSeen(history: QuizHistory, subject: QuizSubject, key: string, cap: number = QUIZ_SELECTION.recentPerSubject): QuizHistory {
  const list = [key, ...(history.seen[subject] ?? []).filter((k) => k !== key)].slice(0, cap);
  return { ...history, seen: { ...history.seen, [subject]: list } };
}

/** Add a finished attempt to its quiz, most recent first, keeping the last `cap`. Earlier results stay. */
export function addResult(history: QuizHistory, choice: RunChoice, result: AttemptResult, cap: number = QUIZ_SELECTION.resultsKept): QuizHistory {
  const list = [result, ...(history.results[choice] ?? [])].slice(0, cap);
  return { ...history, results: { ...history.results, [choice]: list } };
}

/** How a score compares with the one before it, by share right (runs can differ in length). */
export function compareResults(now: AttemptResult, last: AttemptResult | undefined): "first" | "better" | "same" | "lower" {
  if (!last) return "first";
  const a = now.right / now.total;
  const b = last.right / last.total;
  return a > b ? "better" : a < b ? "lower" : "same";
}

// Storage wrappers: every access is guarded, so blocked storage never breaks a quiz.

export function loadHistory(storage: StorageLike | null | undefined): QuizHistory {
  if (!storage) return emptyHistory();
  try {
    return parseHistory(storage.getItem(HISTORY_KEY));
  } catch {
    return emptyHistory();
  }
}

/** Returns false when the value could not be saved. */
export function saveHistory(storage: StorageLike | null | undefined, history: QuizHistory): boolean {
  if (!storage) return false;
  try {
    storage.setItem(HISTORY_KEY, serializeHistory(history));
    return true;
  } catch {
    return false;
  }
}

// The quiz gradebook, kept on this device only (no accounts yet), like lesson
// progress. Pure functions: storage is passed in, so this file never touches
// `window` and can be tested in node. Quiz grades are separate from the
// coaching grade on games: private, never a rank, never compared.
import { QUIZ } from "@/config/quiz";
import type { GradeLetter } from "@/lib/rating/types";
import type { StorageLike } from "@/lib/lessons/progress";
import { QUIZ_SUBJECTS, type QuizSubject } from "./types";

export const GRADEBOOK_KEY = "learning-tft:quiz-gradebook:v1";

/** One quiz answer: right or not, and when (ms since 1970; null for answers saved before times were kept). */
export type GradebookAnswer = { correct: boolean; at: number | null };

/**
 * Version 2 adds a time to each answer. A version 1 book (plain true/false
 * lists, same storage key) still reads, with every time null.
 */
export type Gradebook = {
  version: 2;
  /** Most recent answers per subject, oldest first, at most QUIZ.windowSize. */
  answers: Record<QuizSubject, GradebookAnswer[]>;
};

export type SubjectGrade = {
  subject: QuizSubject;
  /** Answers counted (up to the window). */
  answered: number;
  correct: number;
  /** Share right, 0 to 1, or null with no answers. */
  share: number | null;
  /** Null until the subject has QUIZ.minAnswers answers. */
  letter: GradeLetter | null;
};

const SUBJECT_IDS = QUIZ_SUBJECTS.map((s) => s.id);

export function emptyGradebook(): Gradebook {
  const answers = {} as Record<QuizSubject, GradebookAnswer[]>;
  for (const id of SUBJECT_IDS) answers[id] = [];
  return { version: 2, answers };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAnswer(value: unknown): value is GradebookAnswer {
  return (
    isRecord(value) &&
    typeof value.correct === "boolean" &&
    (value.at === null || (typeof value.at === "number" && Number.isFinite(value.at)))
  );
}

/** The well-formed answers in a list (anything else, or a non-list, gives none), as fresh objects. */
function cleanAnswers(list: unknown): GradebookAnswer[] {
  if (!Array.isArray(list)) return [];
  return list.filter(isAnswer).map((a) => ({ correct: a.correct, at: a.at }));
}

/**
 * Read a stored gradebook. Anything malformed becomes empty. In a version 1
 * book a subject with any bad value is dropped; in version 2 bad answers are
 * dropped one by one.
 */
export function parseGradebook(raw: string | null | undefined, windowSize: number = QUIZ.windowSize): Gradebook {
  const book = emptyGradebook();
  if (!raw) return book;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return book;
  }
  if (!isRecord(data) || !isRecord(data.answers)) return book;
  for (const id of SUBJECT_IDS) {
    const list = data.answers[id];
    if (data.version === 1) {
      if (Array.isArray(list) && list.every((v) => typeof v === "boolean")) {
        book.answers[id] = list.slice(-windowSize).map((correct) => ({ correct, at: null }));
      }
    } else if (data.version === 2) {
      book.answers[id] = cleanAnswers(list).slice(-windowSize);
    }
  }
  return book;
}

export function serializeGradebook(book: Gradebook): string {
  return JSON.stringify(book);
}

/** Add one answer given at time `at` (ms) to a subject, keeping only the most recent `windowSize`. */
export function recordAnswer(
  book: Gradebook,
  subject: QuizSubject,
  correct: boolean,
  windowSize: number = QUIZ.windowSize,
  at: number = Date.now(),
): Gradebook {
  return {
    version: 2,
    answers: { ...book.answers, [subject]: [...book.answers[subject], { correct, at }].slice(-windowSize) },
  };
}

/** Oldest first; untimed answers count as oldest and keep their order (Array sort is stable). */
function byTime(a: GradebookAnswer, b: GradebookAnswer): number {
  if (a.at === null) return b.at === null ? 0 : -1;
  if (b.at === null) return 1;
  return a.at - b.at;
}

/**
 * The server's and this device's gradebooks put together, per subject: both
 * sides' answers, minus duplicates (the same time and result, which is how a
 * retried upload shows up), in time order, keeping the last `windowSize`.
 * Untimed answers cannot be told apart, so they are never treated as
 * duplicates (stampUntimed gives them times before an upload). Malformed
 * answers are dropped; neither input is changed.
 */
export function mergeGradebooks(server: Gradebook, device: Gradebook, windowSize: number = QUIZ.windowSize): Gradebook {
  const book = emptyGradebook();
  for (const id of SUBJECT_IDS) {
    const seen = new Set<string>();
    const all = [...cleanAnswers(server.answers?.[id]), ...cleanAnswers(device.answers?.[id])].filter((a) => {
      if (a.at === null) return true;
      const key = `${a.at}:${a.correct}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    book.answers[id] = all.sort(byTime).slice(-windowSize);
  }
  return book;
}

/**
 * Give every untimed answer a time, keeping the book's order: each run of
 * untimed answers ends 1 ms apart just before the next timed answer, or just
 * before `now` (a subject with n untimed answers only gets now - n + i).
 * Done before an upload, so a retried upload can spot its duplicates.
 */
export function stampUntimed(book: Gradebook, now: number): Gradebook {
  const out = emptyGradebook();
  for (const id of SUBJECT_IDS) {
    const list = book.answers[id] ?? [];
    const stamped: GradebookAnswer[] = new Array(list.length);
    let next = now;
    for (let i = list.length - 1; i >= 0; i--) {
      const { correct, at } = list[i];
      if (at === null) {
        next -= 1;
        stamped[i] = { correct, at: next };
      } else {
        next = Math.min(next, at);
        stamped[i] = { correct, at };
      }
    }
    out.answers[id] = stamped;
  }
  return out;
}

/** The letter for a share right (0 to 1), from QUIZ.letterCutoffs. */
export function letterForShare(share: number): GradeLetter {
  return QUIZ.letterCutoffs.find((c) => share >= c.min)?.letter ?? QUIZ.lowestLetter;
}

export function subjectGrade(book: Gradebook, subject: QuizSubject, minAnswers: number = QUIZ.minAnswers): SubjectGrade {
  const list = book.answers[subject];
  const correct = list.filter((a) => a.correct).length;
  const share = list.length === 0 ? null : correct / list.length;
  return {
    subject,
    answered: list.length,
    correct,
    share,
    letter: share !== null && list.length >= minAnswers ? letterForShare(share) : null,
  };
}

/**
 * A grade low enough that its lesson is worth reading again: "Getting there"
 * (C) or "Room to grow" (D). The gradebook row and the Profile highlight then
 * link that lesson, and a practice quiz scored this low leads with "Try again".
 */
export function needsReview(letter: GradeLetter | null): boolean {
  return letter === "C" || letter === "D";
}

/**
 * How full a subject's gradebook bar is, 0 to 100: its share right once it has
 * a letter, before that its answers toward one (1 of 5 answers is 20), so a
 * subject with no grade never shows a full bar. Null with no answers.
 */
export function gradeBarScore(grade: SubjectGrade, minAnswers: number = QUIZ.minAnswers): number | null {
  if (grade.answered === 0) return null;
  if (grade.letter === null) return Math.min(1, grade.answered / minAnswers) * 100;
  return (grade.share ?? 0) * 100;
}

export function allGrades(book: Gradebook): SubjectGrade[] {
  return SUBJECT_IDS.map((id) => subjectGrade(book, id));
}

/**
 * The strongest and lowest graded subjects, one rule for every sheet (the
 * quizzes gradebook and the learning report on Profile): only subjects with a
 * letter count, by share right (more answers first on a tie), and only with
 * two or more graded subjects and a real gap between the top and the bottom.
 */
export function strongestAndLowest<G extends SubjectGrade>(grades: readonly G[]): { strongest?: G; lowest?: G } {
  const graded = grades.filter((g) => g.letter !== null);
  if (graded.length < 2) return {};
  const byShare = [...graded].sort((a, b) => (b.share ?? 0) - (a.share ?? 0) || b.answered - a.answered);
  const top = byShare[0];
  const bottom = byShare[byShare.length - 1];
  return (top.share ?? 0) > (bottom.share ?? 0) ? { strongest: top, lowest: bottom } : {};
}

/**
 * The subject to practise next: the first (in gradebook order) that still
 * needs answers for a letter; otherwise the one with the lowest share right.
 * `among` limits it to subjects that can ask questions now; `exclude` skips
 * one (the subject just played), unless it is the only one left.
 */
export function practiseNext(
  book: Gradebook,
  { among = SUBJECT_IDS, exclude }: { among?: readonly QuizSubject[]; exclude?: QuizSubject } = {},
): QuizSubject {
  const pool = among.filter((id) => id !== exclude);
  const ids = new Set(pool.length > 0 ? pool : among.length > 0 ? among : SUBJECT_IDS);
  const grades = allGrades(book).filter((g) => ids.has(g.subject));
  const unfinished = grades.find((g) => g.letter === null);
  if (unfinished) return unfinished.subject;
  return grades.reduce((low, g) => ((g.share ?? 0) < (low.share ?? 0) ? g : low)).subject;
}

/**
 * Subjects whose answers changed between two gradebooks, with the grade before
 * and after. Only right-or-wrong counts, not the times.
 */
export function gradebookChanges(before: Gradebook, after: Gradebook): { before: SubjectGrade; after: SubjectGrade }[] {
  return SUBJECT_IDS.flatMap((id) => {
    const a = before.answers[id];
    const b = after.answers[id];
    const same = a.length === b.length && a.every((v, i) => v.correct === b[i].correct);
    return same ? [] : [{ before: subjectGrade(before, id), after: subjectGrade(after, id) }];
  });
}

// Storage wrappers: every access is guarded, so blocked storage never breaks a quiz.

export function loadGradebook(storage: StorageLike | null | undefined): Gradebook {
  if (!storage) return emptyGradebook();
  try {
    return parseGradebook(storage.getItem(GRADEBOOK_KEY));
  } catch {
    return emptyGradebook();
  }
}

/** Returns false when the value could not be saved. */
export function saveGradebook(storage: StorageLike | null | undefined, book: Gradebook): boolean {
  if (!storage) return false;
  try {
    storage.setItem(GRADEBOOK_KEY, serializeGradebook(book));
    return true;
  } catch {
    return false;
  }
}

// The quiz gradebook, kept on this device only (no accounts yet), like lesson
// progress. Pure functions: storage is passed in, so this file never touches
// `window` and can be tested in node. Quiz grades are separate from the
// coaching grade on games: private, never a rank, never compared.
import { QUIZ } from "@/config/quiz";
import type { GradeLetter } from "@/lib/rating/types";
import type { StorageLike } from "@/lib/lessons/progress";
import { QUIZ_SUBJECTS, type QuizSubject } from "./types";

export const GRADEBOOK_KEY = "learning-tft:quiz-gradebook:v1";

export type Gradebook = {
  version: 1;
  /** Most recent answers per subject, oldest first (true = right), at most QUIZ.windowSize. */
  answers: Record<QuizSubject, boolean[]>;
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
  const answers = {} as Record<QuizSubject, boolean[]>;
  for (const id of SUBJECT_IDS) answers[id] = [];
  return { version: 1, answers };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Read a stored gradebook. Anything malformed becomes empty; bad subjects are dropped. */
export function parseGradebook(raw: string | null | undefined, windowSize: number = QUIZ.windowSize): Gradebook {
  const book = emptyGradebook();
  if (!raw) return book;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return book;
  }
  if (!isRecord(data) || data.version !== 1 || !isRecord(data.answers)) return book;
  for (const id of SUBJECT_IDS) {
    const list = data.answers[id];
    if (Array.isArray(list) && list.every((v) => typeof v === "boolean")) book.answers[id] = list.slice(-windowSize);
  }
  return book;
}

export function serializeGradebook(book: Gradebook): string {
  return JSON.stringify(book);
}

/** Add one answer to a subject, keeping only the most recent `windowSize`. */
export function recordAnswer(
  book: Gradebook,
  subject: QuizSubject,
  correct: boolean,
  windowSize: number = QUIZ.windowSize,
): Gradebook {
  return {
    version: 1,
    answers: { ...book.answers, [subject]: [...book.answers[subject], correct].slice(-windowSize) },
  };
}

/** The letter for a share right (0 to 1), from QUIZ.letterCutoffs. */
export function letterForShare(share: number): GradeLetter {
  return QUIZ.letterCutoffs.find((c) => share >= c.min)?.letter ?? QUIZ.lowestLetter;
}

export function subjectGrade(book: Gradebook, subject: QuizSubject, minAnswers: number = QUIZ.minAnswers): SubjectGrade {
  const list = book.answers[subject];
  const correct = list.filter(Boolean).length;
  const share = list.length === 0 ? null : correct / list.length;
  return {
    subject,
    answered: list.length,
    correct,
    share,
    letter: share !== null && list.length >= minAnswers ? letterForShare(share) : null,
  };
}

export function allGrades(book: Gradebook): SubjectGrade[] {
  return SUBJECT_IDS.map((id) => subjectGrade(book, id));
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

/** Subjects whose answers changed between two gradebooks, with the grade before and after. */
export function gradebookChanges(before: Gradebook, after: Gradebook): { before: SubjectGrade; after: SubjectGrade }[] {
  return SUBJECT_IDS.flatMap((id) => {
    const a = before.answers[id];
    const b = after.answers[id];
    const same = a.length === b.length && a.every((v, i) => v === b[i]);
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

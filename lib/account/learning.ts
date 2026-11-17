import { QUIZ } from "@/config/quiz";
import { mergeProgress, type LessonResult, type Progress } from "@/lib/lessons/progress";
import { emptyGradebook, mergeGradebooks, type Gradebook, type GradebookAnswer } from "@/lib/quizzes/gradebook";
import { QUIZ_SUBJECTS, type QuizSubject } from "@/lib/quizzes/types";

/**
 * Lesson progress and the quiz gradebook kept on the server for a signed-in
 * player (docs/archive/milestone-4-plan.md, section 5). The browser shapes are the
 * source of truth (lib/lessons/progress.ts, lib/quizzes/gradebook.ts); the
 * server stores the same facts as rows, every one with a time.
 */

/** Storage these need, inside one transaction (the database in lib/db/store.ts, Maps in tests). */
export interface LearningTx {
  /** Locks this user's learning rows until the transaction ends, so two saves run one after the other. */
  lockUser(userId: string): Promise<void>;
  getProgress(userId: string): Promise<Progress>;
  /** Writes these lessons (insert, or replace one already there). */
  putLessons(userId: string, lessons: Record<string, Required<LessonResult>>): Promise<void>;
  deleteLessons(userId: string, lessonIds: readonly string[]): Promise<void>;
  getGradebook(userId: string): Promise<Gradebook>;
  /** Replaces one subject's stored answers with these (all timed). */
  replaceAnswers(userId: string, subject: QuizSubject, answers: TimedAnswer[]): Promise<void>;
}

export interface LearningStore {
  transaction<T>(work: (tx: LearningTx) => Promise<T>): Promise<T>;
}

export type TimedAnswer = { correct: boolean; at: number };

/** Lessons in `next` that are new or different from `before`, all with a time (a lesson without one gets `now`). */
function changedLessons(before: Progress, next: Progress, now: number): Record<string, Required<LessonResult>> {
  const out: Record<string, Required<LessonResult>> = {};
  for (const [id, result] of Object.entries(next.completed)) {
    const old = before.completed[id];
    if (old && old.firstTryCorrect === result.firstTryCorrect && old.at === result.at) continue;
    out[id] = { firstTryCorrect: result.firstTryCorrect, at: result.at ?? now };
  }
  return out;
}

function sameAnswers(a: GradebookAnswer[], b: GradebookAnswer[]): boolean {
  return a.length === b.length && a.every((x, i) => x.correct === b[i].correct && x.at === b[i].at);
}

/** Writes the subjects whose merged answers differ from what is stored. */
async function saveGradebook(tx: LearningTx, userId: string, before: Gradebook, next: Gradebook, now: number) {
  for (const { id } of QUIZ_SUBJECTS) {
    if (sameAnswers(before.answers[id], next.answers[id])) continue;
    await tx.replaceAnswers(
      userId,
      id,
      next.answers[id].map((a) => ({ correct: a.correct, at: a.at ?? now })),
    );
  }
}

/**
 * The once-only upload after signing in: the browser's progress and
 * gradebook are merged into the account's (lessons: union, earliest result
 * wins; answers: union without duplicates, last 20 per subject). Safe to
 * repeat with the same upload. Returns the merged copies for the browser.
 */
export async function importLearning(
  store: LearningStore,
  userId: string,
  device: { progress: Progress; gradebook: Gradebook },
  now: number,
): Promise<{ progress: Progress; gradebook: Gradebook }> {
  return store.transaction(async (tx) => {
    await tx.lockUser(userId);
    const [progress, gradebook] = await Promise.all([tx.getProgress(userId), tx.getGradebook(userId)]);
    const mergedProgress = mergeProgress(progress, device.progress);
    const mergedBook = mergeGradebooks(gradebook, device.gradebook, QUIZ.windowSize);
    const lessons = changedLessons(progress, mergedProgress, now);
    if (Object.keys(lessons).length > 0) await tx.putLessons(userId, lessons);
    await saveGradebook(tx, userId, gradebook, mergedBook, now);
    return { progress: mergedProgress, gradebook: mergedBook };
  });
}

/** One finished lesson. The first result counts: a lesson already stored is left as it is. */
export async function completeLesson(
  store: LearningStore,
  userId: string,
  lessonId: string,
  result: Required<LessonResult>,
): Promise<LessonResult> {
  return store.transaction(async (tx) => {
    await tx.lockUser(userId);
    const progress = await tx.getProgress(userId);
    const existing = progress.completed[lessonId];
    if (existing) return existing;
    await tx.putLessons(userId, { [lessonId]: result });
    return result;
  });
}

/** "Start again": forgets these lessons. */
export async function forgetLessonProgress(store: LearningStore, userId: string, lessonIds: readonly string[]): Promise<void> {
  if (lessonIds.length === 0) return;
  await store.transaction(async (tx) => {
    await tx.lockUser(userId);
    await tx.deleteLessons(userId, lessonIds);
  });
}

/** One quiz answer, kept with the subject's last 20. Sending the same answer twice stores it once. */
export async function addQuizAnswer(
  store: LearningStore,
  userId: string,
  subject: QuizSubject,
  answer: TimedAnswer,
  now: number,
): Promise<Gradebook> {
  return store.transaction(async (tx) => {
    await tx.lockUser(userId);
    const book = await tx.getGradebook(userId);
    const one = emptyGradebook();
    one.answers[subject] = [answer];
    const merged = mergeGradebooks(book, one, QUIZ.windowSize);
    await saveGradebook(tx, userId, book, merged, now);
    return merged;
  });
}

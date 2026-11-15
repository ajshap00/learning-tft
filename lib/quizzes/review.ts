// What the results screens show about one finished attempt (a practice quiz or
// a final quiz): every question in a review order, the lessons its misses
// point to, and how a quiz's latest score compares with the one before. Pure:
// it reads an attempt's questions and picks and the device's stored results,
// and stores or scores nothing new.
import { letterForShare, needsReview } from "./gradebook";
import { compareResults, type AttemptResult } from "./history";
import type { QuizLesson } from "./types";

type Reviewable = { correctOptionId: string };

/** One question of a finished attempt: where it was asked (0-based), the option picked, and whether it was right. */
export type ReviewItem<Q extends Reviewable> = { question: Q; index: number; picked: string | null; correct: boolean };

/**
 * Every question of an attempt for its review, misses first (so the ones to
 * learn from lead), each group in the order asked. `index` keeps the
 * question's place in the attempt, so "Question 3" still names it. A question
 * left unanswered (never on a finished attempt) counts as a miss with no pick.
 */
export function reviewItems<Q extends Reviewable>(questions: readonly Q[], picks: readonly string[]): ReviewItem<Q>[] {
  const items = questions.map((question, index) => {
    const picked = picks[index] ?? null;
    return { question, index, picked, correct: picked === question.correctOptionId };
  });
  return [...items.filter((i) => !i.correct), ...items.filter((i) => i.correct)];
}

/**
 * The lessons a practice attempt's misses link to (each question's own
 * `lesson`), most missed first, ties in the order asked, one entry per
 * lesson. Empty when nothing was missed or no missed question has a lesson.
 */
/** The most lessons the results' "What next" lists for the misses (a quiz has 5 questions, so every missed lesson fits). */
export const MAX_MISSED_LESSONS = 5;

export function missedLessons(
  questions: readonly (Reviewable & { lesson?: QuizLesson })[],
  picks: readonly string[],
  max: number = MAX_MISSED_LESSONS,
): QuizLesson[] {
  const tally = new Map<string, { lesson: QuizLesson; count: number }>();
  questions.forEach((q, i) => {
    if (picks[i] === q.correctOptionId || !q.lesson) return;
    const seen = tally.get(q.lesson.href);
    if (seen) seen.count += 1;
    else tally.set(q.lesson.href, { lesson: { title: q.lesson.title, href: q.lesson.href }, count: 1 });
  });
  // Array sort is stable, so equal counts keep the order they were met.
  return [...tally.values()].sort((a, b) => b.count - a.count).slice(0, max).map((e) => e.lesson);
}

/**
 * How a quiz's latest finished score compares with the one before it
 * (results newest first, as lib/quizzes/history.ts keeps them), by share
 * right: null with fewer than two results, so nothing is claimed from one.
 */
export function recentTrend(results: readonly AttemptResult[] | undefined): "better" | "same" | "lower" | null {
  if (!results || results.length < 2) return null;
  const how = compareResults(results[0], results[1]);
  return how === "first" ? null : how;
}

/** The trend in a few quiet words for the gradebook ("improving", "same as before", "lower than before"), or null. */
export function trendWords(trend: ReturnType<typeof recentTrend>): string | null {
  if (trend === "better") return "improving";
  if (trend === "same") return "same as before";
  if (trend === "lower") return "lower than before";
  return null;
}

/**
 * A practice quiz score low enough ("Getting there" or "Room to grow" as a
 * share right) that the results lead with "Try again" over the next subject.
 */
export function isLowScore(right: number, total: number): boolean {
  return total > 0 && needsReview(letterForShare(right / total));
}

/**
 * The explanation without the answer's name in front, for screens that have
 * just named the answer ("Not quite. The answer: X", the review's "Answer: X"):
 * some explanations open with the answer as a sentence of its own ("X. Why it
 * wins."). Only that whole first sentence goes; "X has …" stays as written.
 */
export function explanationAfterAnswer(explanation: string, answer: string): string {
  const name = answer.trim();
  if (!name || !explanation.startsWith(name)) return explanation;
  const rest = explanation.slice(name.length);
  const after = /[.!?]$/.test(name) ? rest.match(/^\s+(\S[\s\S]*)$/) : rest.match(/^[.!?]\s+(\S[\s\S]*)$/);
  return after ? after[1] : explanation;
}

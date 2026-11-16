// The quizzes page's progress picture, from the one quiz gradebook
// (lib/quizzes/gradebook.ts): each lesson track as a lane of the subjects
// practiced under it (SUBJECT_TRACK) with their grades and when each was last
// answered, the counts, and the subject to practise next. Pure: the subjects that can ask questions
// come from the kit and the book from useGradebook, so nothing new is stored
// or scored. Also, on the server, which lessons each subject comes from.
import { allGrades, practiseNext, strongestAndLowest, type Gradebook, type SubjectGrade } from "./gradebook";
import { TRACK_IDS, type TrackId } from "@/lib/lessons/types";
import type { RunChoice } from "./bank";
import { KIND_LESSON, KIND_SUBJECT, MIX_CHOICES, QUIZ_SUBJECTS, SUBJECT_TRACK, type GeneratedKind, type QuizKit, type QuizLesson, type QuizSubject } from "./types";

export interface HubSubject {
  id: QuizSubject;
  grade: SubjectGrade;
  /** When the subject was last answered (ms), or null: never, or only answers saved before times were kept. */
  lastAt: number | null;
}

export interface HubLane {
  track: TrackId;
  subjects: HubSubject[];
  /** Subjects with a letter. */
  graded: number;
  total: number;
}

export interface QuizHubState {
  lanes: HubLane[];
  graded: number;
  total: number;
  /** Answers counted across the offered subjects (each subject's rolling window). */
  answered: number;
  /** How many of those were right. */
  correct: number;
  /** The subject to practise next (practiseNext, so it matches the results screen's "Next subject") and where it sits. */
  next: { lane: number; index: number; subject: QuizSubject };
  /** Every offered subject has a letter: next is then the weakest. */
  allGraded: boolean;
  /** The strongest and lowest graded subjects (gradebook.ts `strongestAndLowest`, the learning report's rule), when there is a real gap. */
  strongest?: QuizSubject;
  lowest?: QuizSubject;
}

/** The newest timed answer in a subject, or null. */
export function lastAnswered(book: Gradebook, subject: QuizSubject): number | null {
  return book.answers[subject].reduce<number | null>((latest, a) => (a.at !== null && (latest === null || a.at > latest) ? a.at : latest), null);
}

/**
 * The hub for the subjects that can ask questions now (`subjects`, in
 * gradebook order): one lane per lesson track that has any, in course order.
 */
export function quizHubState(subjects: readonly QuizSubject[], book: Gradebook): QuizHubState {
  const grades = new Map(allGrades(book).map((g) => [g.subject, g]));
  const lanes = TRACK_IDS.flatMap((track) => {
    const ids = subjects.filter((id) => SUBJECT_TRACK[id] === track);
    if (ids.length === 0) return [];
    const list = ids.map((id) => ({ id, grade: grades.get(id)!, lastAt: lastAnswered(book, id) }));
    return [{ track, subjects: list, graded: list.filter((s) => s.grade.letter !== null).length, total: list.length }];
  });
  const subject = practiseNext(book, { among: subjects });
  const lane = Math.max(0, lanes.findIndex((l) => l.subjects.some((s) => s.id === subject)));
  const graded = lanes.reduce((sum, l) => sum + l.graded, 0);
  const total = lanes.reduce((sum, l) => sum + l.total, 0);
  const { strongest, lowest } = strongestAndLowest(lanes.flatMap((l) => l.subjects.map((s) => s.grade)));
  return {
    lanes,
    graded,
    total,
    answered: lanes.reduce((sum, l) => sum + l.subjects.reduce((n, s) => n + s.grade.answered, 0), 0),
    correct: lanes.reduce((sum, l) => sum + l.subjects.reduce((n, s) => n + s.grade.correct, 0), 0),
    next: { lane, index: Math.max(0, lanes[lane]?.subjects.findIndex((s) => s.id === subject) ?? 0), subject },
    allGraded: total > 0 && graded === total,
    ...(strongest && lowest ? { strongest: strongest.subject, lowest: lowest.subject } : {}),
  };
}

/** The gradebook's folded line: share of recent answers right and subjects graded, from the hub's own counts. */
export interface GradebookSummary {
  /** Whole percent of recent answers right, or null before any answer (never a made-up 0%). */
  accuracy: number | null;
  graded: number;
  total: number;
  /** Subjects graded as a share, 0 to 1, for the bar. */
  gradedShare: number;
}

export function gradebookSummary(hub: Pick<QuizHubState, "answered" | "correct" | "graded" | "total">): GradebookSummary {
  return {
    accuracy: hub.answered > 0 ? Math.round((hub.correct / hub.answered) * 100) : null,
    graded: hub.graded,
    total: hub.total,
    gradedShare: hub.total > 0 ? hub.graded / hub.total : 0,
  };
}

/**
 * The lessons each subject's questions link to, most linked first (ties in
 * the order first met: generated kinds in KIND_LESSON order, then the authored
 * scenarios), one entry per lesson. Server side, from the full kit, so the
 * advanced banks the page loads later count too.
 */
export function subjectLessons(kit: Pick<QuizKit, "lessons" | "advanced">): Partial<Record<QuizSubject, QuizLesson[]>> {
  const tally = new Map<QuizSubject, Map<string, { lesson: QuizLesson; count: number }>>();
  const add = (subject: QuizSubject, lesson: QuizLesson | undefined) => {
    if (!lesson) return;
    const byHref = tally.get(subject) ?? new Map();
    tally.set(subject, byHref);
    const seen = byHref.get(lesson.href);
    if (seen) seen.count += 1;
    else byHref.set(lesson.href, { lesson: { title: lesson.title, href: lesson.href }, count: 1 });
  };
  for (const kind of Object.keys(KIND_LESSON) as GeneratedKind[]) add(KIND_SUBJECT[kind], kit.lessons[kind]);
  for (const scenario of kit.advanced) add(scenario.subject, scenario.lesson);
  const out: Partial<Record<QuizSubject, QuizLesson[]>> = {};
  for (const [subject, byHref] of tally) {
    // Array sort is stable, so equal counts keep the order they were met.
    out[subject] = [...byHref.values()].sort((a, b) => b.count - a.count).map((e) => e.lesson);
  }
  return out;
}

/** Each subject's lesson to read again: the one its questions link to most (subjectLessons' first). */
export type ReviewLessons = Partial<Record<QuizSubject, QuizLesson>>;

export function reviewLessons(kit: Pick<QuizKit, "lessons" | "advanced">): ReviewLessons {
  const out: ReviewLessons = {};
  for (const [subject, list] of Object.entries(subjectLessons(kit)) as [QuizSubject, QuizLesson[]][]) if (list[0]) out[subject] = list[0];
  return out;
}

/**
 * The /quizzes hash that starts one subject's quiz (the lesson recap's "Practice it in the … quiz"). Not
 * "quiz-<id>": the track sections already use those ids, and "decisions" is both a subject and a track.
 */
const PRACTICE_HASH = "practice-";

/** The link that opens a subject's quiz on /quizzes. */
export function practiceHref(subject: QuizSubject): string {
  return `/quizzes#${PRACTICE_HASH}${subject}`;
}

/** The subject a /quizzes hash (without the "#") asks to practice, or undefined when it names none. */
export function practiceFromHash(hash: string): QuizSubject | undefined {
  if (!hash.startsWith(PRACTICE_HASH)) return undefined;
  const id = hash.slice(PRACTICE_HASH.length);
  return QUIZ_SUBJECTS.some((s) => s.id === id) ? (id as QuizSubject) : undefined;
}

/**
 * The /quizzes hash while a quiz (or its results) is in front of the hub: "quiz=<subject or mix>". Starting or
 * carrying on pushes it as a history entry, so Back closes the quiz to the hub and Forward opens it again. The
 * "=" keeps it apart from the track sections' "quiz-<track>" ids and the "practice-" links.
 */
const RUN_HASH = "quiz=";

export function runHash(choice: RunChoice): string {
  return `${RUN_HASH}${choice}`;
}

/** The quiz a /quizzes hash (without the "#") has in front, or undefined when it names none. */
export function runFromHash(hash: string): RunChoice | undefined {
  if (!hash.startsWith(RUN_HASH)) return undefined;
  const id = hash.slice(RUN_HASH.length);
  return QUIZ_SUBJECTS.some((s) => s.id === id) || (MIX_CHOICES as readonly string[]).includes(id) ? (id as RunChoice) : undefined;
}

/**
 * The quiz to point to at the end of a lesson: a subject whose questions link to this lesson
 * (`bySubject`, from subjectLessons), and only once every lesson they link to comes at or before
 * this one in course order (`courseOrder`: every lesson's href, track by track). A player who reads
 * the course in order has then met everything the quiz asks. The first such subject among `offered`
 * (gradebook order), or undefined.
 */
export function lessonQuizPointer(
  href: string,
  bySubject: Partial<Record<QuizSubject, QuizLesson[]>>,
  courseOrder: readonly string[],
  offered: readonly QuizSubject[],
): QuizSubject | undefined {
  const at = courseOrder.indexOf(href);
  if (at < 0) return undefined;
  const upTo = (l: QuizLesson) => {
    const i = courseOrder.indexOf(l.href);
    return i >= 0 && i <= at;
  };
  return offered.find((s) => {
    const list = bySubject[s] ?? [];
    return list.some((l) => l.href === href) && list.every(upTo);
  });
}

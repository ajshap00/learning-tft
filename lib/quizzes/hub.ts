// The quizzes page's progress picture, from the one quiz gradebook
// (lib/quizzes/gradebook.ts): each section as a lane of its subjects with
// their grades and when each was last answered, the counts the meter shows,
// and the subject to practise next. Pure: the subjects that can ask questions
// come from the kit and the book from useGradebook, so nothing new is stored
// or scored. Also, on the server, which lessons each subject comes from.
import { allGrades, practiseNext, type Gradebook, type SubjectGrade } from "./gradebook";
import { KIND_LESSON, KIND_SUBJECT, QUIZ_SECTIONS, sectionOf, type GeneratedKind, type QuizKit, type QuizLesson, type QuizSection, type QuizSubject } from "./types";

export interface HubSubject {
  id: QuizSubject;
  grade: SubjectGrade;
  /** When the subject was last answered (ms), or null: never, or only answers saved before times were kept. */
  lastAt: number | null;
}

export interface HubLane {
  section: QuizSection;
  subjects: HubSubject[];
  /** Subjects with a letter. */
  graded: number;
  total: number;
}

export interface QuizHubState {
  lanes: HubLane[];
  graded: number;
  total: number;
  /** Answers counted across the offered subjects. */
  answered: number;
  /** The subject to practise next (practiseNext, so it matches the results screen's "Next subject") and where it sits. */
  next: { lane: number; index: number; subject: QuizSubject };
  /** Every offered subject has a letter: next is then the weakest. */
  allGraded: boolean;
}

/** The newest timed answer in a subject, or null. */
export function lastAnswered(book: Gradebook, subject: QuizSubject): number | null {
  return book.answers[subject].reduce<number | null>((latest, a) => (a.at !== null && (latest === null || a.at > latest) ? a.at : latest), null);
}

/**
 * The hub for the subjects that can ask questions now (`subjects`, in
 * gradebook order): one lane per section that has any, in section order.
 */
export function quizHubState(subjects: readonly QuizSubject[], book: Gradebook): QuizHubState {
  const grades = new Map(allGrades(book).map((g) => [g.subject, g]));
  const lanes = QUIZ_SECTIONS.flatMap(({ id: section }) => {
    const ids = subjects.filter((id) => sectionOf(id) === section);
    if (ids.length === 0) return [];
    const list = ids.map((id) => ({ id, grade: grades.get(id)!, lastAt: lastAnswered(book, id) }));
    return [{ section, subjects: list, graded: list.filter((s) => s.grade.letter !== null).length, total: list.length }];
  });
  const subject = practiseNext(book, { among: subjects });
  const lane = Math.max(0, lanes.findIndex((l) => l.subjects.some((s) => s.id === subject)));
  const graded = lanes.reduce((sum, l) => sum + l.graded, 0);
  const total = lanes.reduce((sum, l) => sum + l.total, 0);
  return {
    lanes,
    graded,
    total,
    answered: lanes.reduce((sum, l) => sum + l.subjects.reduce((n, s) => n + s.grade.answered, 0), 0),
    next: { lane, index: Math.max(0, lanes[lane]?.subjects.findIndex((s) => s.id === subject) ?? 0), subject },
    allGraded: total > 0 && graded === total,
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

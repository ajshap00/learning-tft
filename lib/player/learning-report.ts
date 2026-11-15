// The learning report card on Profile: the whole course's progress in one
// picture, from the stores that already exist (lesson progress, the quiz
// gradebook, final quiz results). Pure: everything is passed in, so nothing
// new is stored or scored. No overall grade: the site has none for lessons
// and quizzes, so the summary is real counts. Practice quiz grades and final
// quiz results stay apart: a final quiz never gets a letter here.
import { hubState } from "@/lib/lessons/hub";
import type { Progress } from "@/lib/lessons/progress";
import type { TrackId } from "@/lib/lessons/types";
import { finalStatus, type FinalResults, type FinalStatus } from "@/lib/quizzes/final";
import { allGrades, practiseNext, strongestAndLowest, type Gradebook, type SubjectGrade } from "@/lib/quizzes/gradebook";
import { QUIZ_SUBJECTS, SUBJECT_TRACK, type QuizSubject } from "@/lib/quizzes/types";

export type ReportLesson = { id: string; title: string; goal: string };
export type ReportTrack = { id: TrackId; level: string; title: string; lessons: ReportLesson[] };

export type ReportSubject = SubjectGrade & { name: string; track: TrackId };

export type ReportTrackState = {
  id: TrackId;
  level: string;
  title: string;
  done: number;
  total: number;
  /** The track's first unfinished lesson, or undefined when every lesson is done. */
  nextLesson?: ReportLesson;
  /**
   * A quiet "Continue: <lesson>" link for this level: its next lesson, only once the level is started and only when
   * it is not the teacher's note's one next step (so the page never recommends two different lessons as loudly).
   */
  continueLesson?: ReportLesson;
  final: FinalStatus;
  /** Practice quiz subjects practiced under this track (SUBJECT_TRACK) with a letter, of how many. */
  graded: number;
  subjects: number;
};

export type NextStep =
  | { kind: "final"; track: TrackId; level: string }
  | { kind: "lesson"; track: TrackId; lesson: ReportLesson; first: boolean }
  | { kind: "quiz"; subject: ReportSubject };

export type LearningReport = {
  /** Anything stored at all: a finished lesson, a quiz answer or a final quiz result. */
  started: boolean;
  lessons: { done: number; total: number };
  finals: { passed: number; total: number };
  subjects: { graded: number; total: number; answered: number };
  tracks: ReportTrackState[];
  /** Best graded subject: only with 2 or more graded subjects, and only when it is clearly ahead of the lowest. */
  strongest?: ReportSubject;
  /** Lowest graded subject, under the same rule. */
  lowest?: ReportSubject;
  /** The one graded subject, while only one has a letter (no strongest or lowest yet), so the highlights can still name it. */
  onlyGraded?: ReportSubject;
  /** The quiz subject to practice next, as the quizzes page picks it (practiseNext). */
  practice: ReportSubject;
  /** The most recently finished lessons (newest first), at most `learnedCount`. */
  learned: (ReportLesson & { track: TrackId; level: string })[];
  next: NextStep | null;
};

const NAMES = new Map(QUIZ_SUBJECTS.map((s) => [s.id, s.name]));

function named(grade: SubjectGrade): ReportSubject {
  return { ...grade, name: NAMES.get(grade.subject) ?? grade.subject, track: SUBJECT_TRACK[grade.subject] };
}

/**
 * The report from the course's tracks (in course order, lessons in order),
 * this device's progress, gradebook and final quiz results.
 */
export function learningReport(
  tracks: readonly ReportTrack[],
  progress: Progress,
  book: Gradebook,
  finals: FinalResults,
  { learnedCount = 3, subjects = QUIZ_SUBJECTS.map((s) => s.id) }: { learnedCount?: number; subjects?: readonly QuizSubject[] } = {},
): LearningReport {
  const hub = hubState(
    tracks.map((t) => ({ id: t.id, lessonIds: t.lessons.map((l) => l.id) })),
    progress,
  );
  const grades = allGrades(book).filter((g) => subjects.includes(g.subject)).map(named);

  const trackStates: ReportTrackState[] = tracks.map((track, i) => {
    const state = hub.tracks[i];
    const own = grades.filter((g) => g.track === track.id);
    return {
      id: track.id,
      level: track.level,
      title: track.title,
      done: state.done,
      total: state.total,
      ...(state.nextId ? { nextLesson: track.lessons.find((l) => l.id === state.nextId) } : {}),
      final: finalStatus(
        track.lessons.map((l) => l.id),
        progress,
        finals[track.id] ?? [],
      ),
      graded: own.filter((g) => g.letter !== null).length,
      subjects: own.length,
    };
  });

  // Strongest and lowest only among subjects with a letter, and only when there is a real gap between them (the gradebook's rule too).
  const graded = grades.filter((g) => g.letter !== null);
  const { strongest, lowest } = strongestAndLowest(grades);

  const practice = named(allGrades(book).find((g) => g.subject === practiseNext(book, { among: subjects }))!);

  const learned = tracks
    .flatMap((track) =>
      track.lessons.flatMap((lesson) => {
        const result = progress.completed[lesson.id];
        return result ? [{ ...lesson, track: track.id, level: track.level, at: result.at ?? null }] : [];
      }),
    )
    // Newest first; lessons saved before times were kept go last, the latest in the course first.
    .map((l, i) => ({ ...l, i }))
    .sort((a, b) => (b.at ?? -1) - (a.at ?? -1) || b.i - a.i)
    .slice(0, learnedCount)
    .map(({ id, title, goal, track, level }) => ({ id, title, goal, track, level }));

  // The one next step, the same pick as the lessons page's Continue panel (hubState: the first unfinished lesson of
  // the first unfinished level), unless a level's final quiz is ready first.
  const ready = trackStates.find((t) => t.final.state === "ready");
  const nextTrack = hub.next ? trackStates[hub.next.track] : undefined;
  let next: NextStep | null = null;
  if (ready) next = { kind: "final", track: ready.id, level: ready.level };
  else if (nextTrack?.nextLesson) next = { kind: "lesson", track: nextTrack.id, lesson: nextTrack.nextLesson, first: hub.done === 0 };
  else if (grades.length > 0) next = { kind: "quiz", subject: practice };
  const nextLessonId = next?.kind === "lesson" ? next.lesson.id : undefined;
  for (const track of trackStates) {
    if (track.nextLesson && track.done > 0 && track.nextLesson.id !== nextLessonId) track.continueLesson = track.nextLesson;
  }

  const answered = grades.reduce((n, g) => n + g.answered, 0);
  const finalResults = Object.values(finals).reduce((n, list) => n + (list?.length ?? 0), 0);

  return {
    started: hub.done > 0 || answered > 0 || finalResults > 0,
    lessons: { done: hub.done, total: hub.total },
    finals: { passed: trackStates.filter((t) => t.final.passed).length, total: trackStates.length },
    subjects: { graded: graded.length, total: grades.length, answered },
    tracks: trackStates,
    ...(strongest && lowest ? { strongest, lowest } : {}),
    ...(graded.length === 1 ? { onlyGraded: graded[0] } : {}),
    practice,
    learned,
    next,
  };
}

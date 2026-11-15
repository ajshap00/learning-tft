import { describe, expect, it } from "vitest";
import { hubState } from "@/lib/lessons/hub";
import { emptyProgress, type Progress } from "@/lib/lessons/progress";
import { emptyFinalDevice, finalStatus, type FinalResults } from "@/lib/quizzes/final";
import { emptyGradebook, practiseNext, recordAnswer, subjectGrade, type Gradebook } from "@/lib/quizzes/gradebook";
import type { QuizSubject } from "@/lib/quizzes/types";
import { TRACK_IDS, getLessons, getTrack } from "@/lib/lessons";
import { learningReport, type ReportTrack } from "@/lib/player/learning-report";

/** The real course, as the Profile page passes it. */
const TRACKS: ReportTrack[] = TRACK_IDS.map((id) => ({
  id,
  level: getTrack(id).level,
  title: getTrack(id).title,
  lessons: getLessons(id).map(({ id: lessonId, title, goal }) => ({ id: lessonId, title, goal })),
}));
const ids = (t: number) => TRACKS[t].lessons.map((l) => l.id);
const hubInput = TRACKS.map((t) => ({ id: t.id, lessonIds: t.lessons.map((l) => l.id) }));

function book(answers: Partial<Record<QuizSubject, string>>): Gradebook {
  let b = emptyGradebook();
  for (const [subject, pattern] of Object.entries(answers) as [QuizSubject, string][]) {
    [...pattern].forEach((c, i) => {
      b = recordAnswer(b, subject, c === "1", undefined, 1_000_000 + i * 1000);
    });
  }
  return b;
}

/** Progress with these lessons finished in this order, one millisecond apart. */
function finish(lessonIds: string[]): Progress {
  return { version: 1, completed: Object.fromEntries(lessonIds.map((id, i) => [id, { firstTryCorrect: true, at: 1_000 + i }])) };
}

describe("learningReport", () => {
  it("has nothing started for a new visitor and points at lesson 1", () => {
    const r = learningReport(TRACKS, emptyProgress(), emptyGradebook(), emptyFinalDevice().results);
    expect(r.started).toBe(false);
    expect(r.lessons).toEqual({ done: 0, total: hubState(hubInput, emptyProgress()).total });
    expect(r.finals).toEqual({ passed: 0, total: TRACKS.length });
    expect(r.strongest).toBeUndefined();
    expect(r.lowest).toBeUndefined();
    expect(r.learned).toEqual([]);
    expect(r.next).toMatchObject({ kind: "lesson", track: TRACKS[0].id, first: true, lesson: { id: ids(0)[0] } });
  });

  it("counts lessons, final quizzes and graded subjects the same way their own pages do", () => {
    const progress = finish([...ids(0), ...ids(1).slice(0, 2)]);
    const quiz = book({ items: "1111111110", traits: "11000", gold: "111" });
    const finals: FinalResults = { [TRACKS[0].id]: [{ right: 11, total: 12, at: 5 }] };
    const r = learningReport(TRACKS, progress, quiz, finals);
    const hub = hubState(hubInput, progress);

    expect(r.lessons).toEqual({ done: hub.done, total: hub.total });
    r.tracks.forEach((t, i) => {
      expect([t.done, t.total]).toEqual([hub.tracks[i].done, hub.tracks[i].total]);
      expect(t.final).toEqual(finalStatus(ids(i), progress, finals[TRACKS[i].id] ?? []));
    });
    expect(r.finals.passed).toBe(1);
    expect(r.subjects.graded).toBe(2);
    expect(r.subjects.answered).toBe(18);
    // Grades are the gradebook's own.
    expect(r.strongest).toMatchObject(subjectGrade(quiz, "items"));
    expect(r.lowest).toMatchObject(subjectGrade(quiz, "traits"));
    expect(r.practice.subject).toBe(practiseNext(quiz));
    // Fundamentals is finished, so its final is passed; the next lesson is Intermediate's third.
    expect(r.next).toMatchObject({ kind: "lesson", track: TRACKS[1].id, lesson: { id: ids(1)[2] }, first: false });
  });

  it("names no strongest or lowest with one graded subject, or with all graded subjects level", () => {
    expect(learningReport(TRACKS, emptyProgress(), book({ items: "11111" }), {}).strongest).toBeUndefined();
    const level = learningReport(TRACKS, emptyProgress(), book({ items: "11110", traits: "11110" }), {});
    expect(level.strongest).toBeUndefined();
    expect(level.lowest).toBeUndefined();
    expect(level.onlyGraded).toBeUndefined();
  });

  it("names the one graded subject while it is the only one with a letter", () => {
    const r = learningReport(TRACKS, emptyProgress(), book({ gold: "10000", items: "11" }), {});
    expect(r.onlyGraded).toMatchObject({ subject: "gold", letter: "D", name: "Gold" });
    expect(learningReport(TRACKS, emptyProgress(), book({ items: "11" }), {}).onlyGraded).toBeUndefined();
  });

  it("sends the player to a final quiz once its lessons are done and it is not passed", () => {
    const progress = finish(ids(0));
    const r = learningReport(TRACKS, progress, emptyGradebook(), { [TRACKS[0].id]: [{ right: 6, total: 12, at: 9 }] });
    expect(r.tracks[0].final.state).toBe("ready");
    expect(r.next).toEqual({ kind: "final", track: TRACKS[0].id, level: TRACKS[0].level });
  });

  it("lists the newest finished lessons first, with their goals", () => {
    const progress = finish(ids(0).slice(0, 5));
    const r = learningReport(TRACKS, progress, emptyGradebook(), {});
    expect(r.learned.map((l) => l.id)).toEqual([ids(0)[4], ids(0)[3], ids(0)[2]]);
    expect(r.learned[0].goal).toBe(TRACKS[0].lessons[4].goal);
  });

  it("ignores stored lesson ids that are no longer lessons", () => {
    const progress = finish(["not-a-lesson", ids(0)[0]]);
    const r = learningReport(TRACKS, progress, emptyGradebook(), {});
    expect(r.lessons.done).toBe(1);
    expect(r.learned.map((l) => l.id)).toEqual([ids(0)[0]]);
  });

  it("picks one next lesson for the teacher's note, the lessons page's pick, and never repeats it as a level's link", () => {
    // Started in two levels with a gap in the first: lesson 3 of Fundamentals skipped, two Intermediate lessons done.
    const fundamentals = ids(0).filter((_, i) => i !== 2);
    const progress = finish([...fundamentals, ...ids(1).slice(0, 2)]);
    const r = learningReport(TRACKS, progress, emptyGradebook(), {});
    const hub = hubState(hubInput, progress);
    expect(r.next).toMatchObject({ kind: "lesson", track: TRACKS[0].id, first: false, lesson: { id: ids(0)[2] } });
    expect(hub.next?.lessonId).toBe(ids(0)[2]);
    // The first level's next lesson is the teacher's note: no second link to it. The other started level keeps a quiet one.
    expect(r.tracks[0].continueLesson).toBeUndefined();
    expect(r.tracks[1].continueLesson?.id).toBe(ids(1)[2]);
    // A level not started yet gets no link at all.
    expect(r.tracks[2].continueLesson).toBeUndefined();
    const links = r.tracks.flatMap((t) => (t.continueLesson ? [t.continueLesson.id] : []));
    expect(links).not.toContain(ids(0)[2]);
  });

  it("keeps each started level's link while a final quiz is the next step", () => {
    const progress = finish([...ids(0), ids(1)[0]]);
    const r = learningReport(TRACKS, progress, emptyGradebook(), {});
    expect(r.next).toMatchObject({ kind: "final", track: TRACKS[0].id });
    expect(r.tracks[1].continueLesson?.id).toBe(ids(1)[1]);
  });
});

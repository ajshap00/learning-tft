import { describe, expect, it } from "vitest";
import { QUIZ } from "@/config/quiz";
import {
  addQuizAnswer,
  completeLesson,
  forgetLessonProgress,
  importLearning,
  type LearningStore,
  type LearningTx,
  type TimedAnswer,
} from "@/lib/account/learning";
import { emptyProgress, type Progress } from "@/lib/lessons/progress";
import { emptyGradebook, type Gradebook } from "@/lib/quizzes/gradebook";
import type { QuizSubject } from "@/lib/quizzes/types";

type Rows = {
  lessons: Map<string, { firstTryCorrect: boolean; at: number }>;
  answers: { subject: QuizSubject; correct: boolean; at: number }[];
};

/** One user's rows in Maps, with the writes recorded. */
function fakeStore(rows: Rows = { lessons: new Map(), answers: [] }) {
  const writes: string[] = [];
  const tx: LearningTx = {
    async lockUser() {},
    async getProgress() {
      const p = emptyProgress();
      for (const [id, r] of rows.lessons) p.completed[id] = { ...r };
      return p;
    },
    async putLessons(_userId, lessons) {
      for (const [id, r] of Object.entries(lessons)) {
        writes.push(`lesson ${id}`);
        rows.lessons.set(id, { ...r });
      }
    },
    async deleteLessons(_userId, ids) {
      for (const id of ids) rows.lessons.delete(id);
    },
    async getGradebook() {
      const book = emptyGradebook();
      for (const a of [...rows.answers].sort((x, y) => x.at - y.at)) book.answers[a.subject].push({ correct: a.correct, at: a.at });
      return book;
    },
    async replaceAnswers(_userId, subject, answers) {
      writes.push(`answers ${subject}`);
      rows.answers = rows.answers.filter((a) => a.subject !== subject).concat(answers.map((a) => ({ subject, ...a })));
    },
  };
  const store: LearningStore = { transaction: (work) => work(tx) };
  return { store, rows, writes };
}

const NOW = Date.UTC(2026, 10, 20);
const T = (minutes: number) => Date.UTC(2026, 10, 14) + minutes * 60_000;

function progress(entries: Record<string, { firstTryCorrect: boolean; at?: number }>): Progress {
  return { version: 1, completed: entries };
}

function book(subject: QuizSubject, answers: TimedAnswer[]): Gradebook {
  const b = emptyGradebook();
  b.answers[subject] = answers;
  return b;
}

describe("importLearning", () => {
  it("merges the upload into the account: union of lessons, earliest result wins", async () => {
    const fake = fakeStore();
    fake.rows.lessons.set("gold", { firstTryCorrect: false, at: T(10) });
    fake.rows.lessons.set("items", { firstTryCorrect: true, at: T(5) });
    const device = progress({ gold: { firstTryCorrect: true, at: T(1) }, levels: { firstTryCorrect: true, at: T(2) }, items: { firstTryCorrect: false, at: T(9) } });

    const result = await importLearning(fake.store, "u", { progress: device, gradebook: emptyGradebook() }, NOW);

    expect(result.progress.completed).toEqual({
      gold: { firstTryCorrect: true, at: T(1) },
      levels: { firstTryCorrect: true, at: T(2) },
      items: { firstTryCorrect: true, at: T(5) },
    });
    expect([...fake.rows.lessons.keys()].sort()).toEqual(["gold", "items", "levels"]);
    expect(fake.writes.sort()).toEqual(["lesson gold", "lesson levels"]);
  });

  it("gives a lesson without a time the import's time, so every stored lesson has one", async () => {
    const fake = fakeStore();
    await importLearning(fake.store, "u", { progress: progress({ gold: { firstTryCorrect: true } }), gradebook: emptyGradebook() }, NOW);
    expect(fake.rows.lessons.get("gold")).toEqual({ firstTryCorrect: true, at: NOW });
  });

  it("is safe to repeat: the same upload twice stores each answer once and writes nothing the second time", async () => {
    const fake = fakeStore();
    const device = {
      progress: progress({ gold: { firstTryCorrect: true, at: T(1) } }),
      gradebook: book("items", [{ correct: true, at: T(1) }, { correct: false, at: T(2) }]),
    };
    await importLearning(fake.store, "u", device, NOW);
    fake.writes.length = 0;
    const again = await importLearning(fake.store, "u", device, NOW);
    expect(fake.writes).toEqual([]);
    expect(fake.rows.answers).toHaveLength(2);
    expect(again.gradebook.answers.items).toEqual([{ correct: true, at: T(1) }, { correct: false, at: T(2) }]);
  });

  it("keeps the union of two devices' answers in time order, last 20 per subject", async () => {
    const fake = fakeStore();
    const a = Array.from({ length: 15 }, (_, i) => ({ correct: true, at: T(i * 2) }));
    const b = Array.from({ length: 15 }, (_, i) => ({ correct: false, at: T(i * 2 + 1) }));
    await importLearning(fake.store, "u", { progress: emptyProgress(), gradebook: book("gold", a) }, NOW);
    const result = await importLearning(fake.store, "u", { progress: emptyProgress(), gradebook: book("gold", b) }, NOW);
    const answers = result.gradebook.answers.gold;
    expect(answers).toHaveLength(QUIZ.windowSize);
    const times = answers.map((x) => x.at as number);
    expect(times).toEqual([...times].sort((x, y) => x - y));
    expect(answers.at(-1)).toEqual({ correct: false, at: T(29) });
    expect(fake.rows.answers).toHaveLength(QUIZ.windowSize);
  });
});

describe("completeLesson", () => {
  it("records a new lesson and keeps the first result of one already done", async () => {
    const fake = fakeStore();
    expect(await completeLesson(fake.store, "u", "gold", { firstTryCorrect: false, at: T(1) })).toEqual({ firstTryCorrect: false, at: T(1) });
    expect(await completeLesson(fake.store, "u", "gold", { firstTryCorrect: true, at: T(5) })).toEqual({ firstTryCorrect: false, at: T(1) });
    expect(fake.rows.lessons.get("gold")).toEqual({ firstTryCorrect: false, at: T(1) });
  });
});

describe("forgetLessonProgress", () => {
  it("forgets only the given lessons", async () => {
    const fake = fakeStore();
    fake.rows.lessons.set("gold", { firstTryCorrect: true, at: T(1) });
    fake.rows.lessons.set("items", { firstTryCorrect: true, at: T(2) });
    await forgetLessonProgress(fake.store, "u", ["gold"]);
    expect([...fake.rows.lessons.keys()]).toEqual(["items"]);
  });
});

describe("addQuizAnswer", () => {
  it("adds one answer, stores a resent answer once, and prunes the subject to 20", async () => {
    const fake = fakeStore();
    for (let i = 0; i < 22; i++) await addQuizAnswer(fake.store, "u", "shop", { correct: i % 2 === 0, at: T(i) }, NOW);
    await addQuizAnswer(fake.store, "u", "shop", { correct: false, at: T(21) }, NOW);
    expect(fake.rows.answers).toHaveLength(QUIZ.windowSize);
    expect(fake.rows.answers.map((a) => a.at)[0]).toBe(T(2));
    await addQuizAnswer(fake.store, "u", "items", { correct: true, at: T(3) }, NOW);
    expect(fake.rows.answers.filter((a) => a.subject === "items")).toHaveLength(1);
  });
});

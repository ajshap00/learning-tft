import { describe, expect, it } from "vitest";
import { emptyGradebook, practiseNext, recordAnswer, type Gradebook } from "@/lib/quizzes/gradebook";
import { gradebookSummary, lastAnswered, quizHubState, reviewLessons, subjectLessons } from "@/lib/quizzes/hub";
import type { QuizKit, QuizScenarioData, QuizSubject } from "@/lib/quizzes/types";

// In QUIZ_SUBJECTS (course) order, as offeredSubjects gives them.
const OFFERED: QuizSubject[] = ["decisions", "gold", "shop", "traits", "items", "levelling", "positioning", "boards", "augments", "game-decisions", "item-decisions"];

/** A book with these answers ("1" right, "0" not) per subject, timed from `at` up, one second apart. */
function book(answers: Partial<Record<QuizSubject, string>>, at = 1_000_000): Gradebook {
  let b = emptyGradebook();
  for (const [subject, pattern] of Object.entries(answers) as [QuizSubject, string][]) {
    [...pattern].forEach((c, i) => {
      b = recordAnswer(b, subject, c === "1", undefined, at + i * 1000);
    });
  }
  return b;
}

describe("quizHubState", () => {
  it("starts a new visitor at the first subject, nothing graded", () => {
    const s = quizHubState(OFFERED, emptyGradebook());
    expect(s).toMatchObject({ graded: 0, total: 11, answered: 0, allGraded: false, next: { lane: 0, index: 0, subject: "decisions" } });
    expect(s.lanes.map((l) => [l.track, l.total])).toEqual([
      ["quick-start", 7],
      ["next-steps", 2],
      ["decisions", 2],
    ]);
  });

  it("suggests the first subject still short of a letter, in level order", () => {
    const s = quizHubState(OFFERED, book({ decisions: "11011", gold: "1111101111", shop: "101" }));
    expect(s.next).toEqual({ lane: 0, index: 2, subject: "shop" });
    expect(s.lanes[0].graded).toBe(2);
    expect(s.answered).toBe(18);
  });

  it("suggests the weakest subject once every one is graded, like the results screen", () => {
    const all = Object.fromEntries(OFFERED.map((id) => [id, id === "gold" ? "10100" : "11110"])) as Record<QuizSubject, string>;
    const b = book(all);
    const s = quizHubState(OFFERED, b);
    expect(s.allGraded).toBe(true);
    expect(s.next.subject).toBe("gold");
    expect(s.next.subject).toBe(practiseNext(b, { among: OFFERED }));
    expect(s.next).toMatchObject({ lane: 0, index: 1 });
  });

  it("lists only the subjects that can ask questions, dropping an empty track", () => {
    const s = quizHubState(["items", "gold"], book({ augments: "11111" }));
    expect(s.lanes).toHaveLength(1);
    expect(s.total).toBe(2);
    expect(s.graded).toBe(0);
    expect(s.answered).toBe(0);
  });

  it("puts a suggestion in its track's lane", () => {
    const fundamentals = Object.fromEntries(OFFERED.slice(0, 7).map((id) => [id, "11111"]));
    expect(quizHubState(OFFERED, book(fundamentals)).next).toEqual({ lane: 1, index: 0, subject: "boards" });
    const throughBoards = Object.fromEntries(OFFERED.slice(0, 9).map((id) => [id, "11111"]));
    expect(quizHubState(OFFERED, book(throughBoards)).next).toEqual({ lane: 2, index: 0, subject: "game-decisions" });
  });
});

describe("lastAnswered", () => {
  it("is the newest timed answer, or null", () => {
    expect(lastAnswered(book({ items: "101" }, 5000), "items")).toBe(7000);
    expect(lastAnswered(emptyGradebook(), "items")).toBeNull();
    const untimed: Gradebook = { ...emptyGradebook(), answers: { ...emptyGradebook().answers, gold: [{ correct: true, at: null }] } };
    expect(lastAnswered(untimed, "gold")).toBeNull();
  });
});

describe("subjectLessons", () => {
  const lesson = (id: string) => ({ title: id, href: `/lessons/t/${id}` });
  const scenario = (subject: QuizSubject, id: string) => ({ subject, lesson: lesson(id) }) as unknown as QuizScenarioData;

  it("collects each subject's lessons once, most linked first", () => {
    const kit: Pick<QuizKit, "lessons" | "advanced"> = {
      lessons: { "parts-make": lesson("items"), "who-holds-it": lesson("who-gets"), "carry-item": lesson("who-gets"), "board-carry": lesson("starter") },
      advanced: [scenario("game-decisions", "tempo"), scenario("game-decisions", "streaks"), scenario("game-decisions", "streaks")],
    };
    const out = subjectLessons(kit);
    expect(out.items?.map((l) => l.title)).toEqual(["items"]);
    // Two kinds link to "who-gets" (who-holds-it and carry-item), one to "starter".
    expect(out.boards?.map((l) => l.title)).toEqual(["who-gets", "starter"]);
    expect(out["game-decisions"]?.map((l) => l.title)).toEqual(["streaks", "tempo"]);
    expect(out.gold).toBeUndefined();
  });

  it("gives each subject's most linked lesson as its lesson to read again", () => {
    const kit: Pick<QuizKit, "lessons" | "advanced"> = {
      lessons: { "who-holds-it": lesson("who-gets"), "carry-item": lesson("who-gets"), "board-carry": lesson("starter") },
      advanced: [],
    };
    expect(reviewLessons(kit)).toEqual({ boards: lesson("who-gets") });
  });
});

describe("gradebookSummary", () => {
  it("has no accuracy before any answer", () => {
    expect(gradebookSummary(quizHubState(OFFERED, emptyGradebook()))).toEqual({ accuracy: null, graded: 0, total: 11, gradedShare: 0 });
  });

  it("rounds the share of recent answers right and counts graded subjects", () => {
    const s = gradebookSummary(quizHubState(OFFERED, book({ items: "11110", traits: "10" })));
    expect(s).toMatchObject({ accuracy: 71, graded: 1, total: 11 });
    expect(s.gradedShare).toBeCloseTo(1 / 11);
  });
});

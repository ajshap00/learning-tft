import { describe, expect, it } from "vitest";
import { TRACK_IDS, getLessons, getTrack } from "@/lib/lessons";
import { emptyProgress, type Progress } from "@/lib/lessons/progress";
import { learningReport, type ReportTrack } from "@/lib/player/learning-report";
import { offeredSubjects } from "@/lib/quizzes/bank";
import { emptyGradebook, recordAnswer, strongestAndLowest, subjectGrade, type Gradebook } from "@/lib/quizzes/gradebook";
import { quizHubState } from "@/lib/quizzes/hub";
import { splitQuizKit } from "@/lib/quizzes/kit";
import { getQuizKit } from "@/lib/quizzes/load";
import { seededRng } from "@/lib/game/sandbox";
import { allAugmentFit, makeSpendOrSave } from "@/lib/quizzes/makers";
import { MAX_MISSED_LESSONS, explanationAfterAnswer, isLowScore, missedLessons, recentTrend, reviewItems, trendWords } from "@/lib/quizzes/review";
import { QUIZ_SUBJECTS, type QuizSubject } from "@/lib/quizzes/types";

const q = (id: string, lesson?: string) => ({ id, correctOptionId: "a", ...(lesson ? { lesson: { title: lesson, href: `/lessons/x/${lesson}` } } : {}) });

function book(answers: Partial<Record<QuizSubject, string>>): Gradebook {
  let b = emptyGradebook();
  for (const [subject, pattern] of Object.entries(answers) as [QuizSubject, string][]) {
    [...pattern].forEach((c, i) => {
      b = recordAnswer(b, subject, c === "1", undefined, 1_000_000 + i * 1000);
    });
  }
  return b;
}

describe("reviewItems", () => {
  it("lists every question, misses first, each group in the order asked, keeping each one's place", () => {
    const items = reviewItems([q("1"), q("2"), q("3"), q("4")], ["a", "b", "a", "c"]);
    expect(items.map((i) => [i.question.id, i.index, i.correct, i.picked])).toEqual([
      ["2", 1, false, "b"],
      ["4", 3, false, "c"],
      ["1", 0, true, "a"],
      ["3", 2, true, "a"],
    ]);
  });

  it("keeps the order asked when everything is right or everything missed", () => {
    expect(reviewItems([q("1"), q("2")], ["a", "a"]).map((i) => i.index)).toEqual([0, 1]);
    expect(reviewItems([q("1"), q("2")], ["b", "b"]).map((i) => i.index)).toEqual([0, 1]);
  });

  it("counts an unanswered question as a miss with no pick", () => {
    expect(reviewItems([q("1"), q("2")], ["a"])[0]).toMatchObject({ index: 1, picked: null, correct: false });
  });
});

describe("missedLessons", () => {
  it("gives the missed questions' lessons, most missed first, ties in the order asked, once each", () => {
    const questions = [q("1", "gold"), q("2", "items"), q("3", "items"), q("4", "shop"), q("5", "gold")];
    expect(missedLessons(questions, ["b", "b", "b", "b", "a"]).map((l) => l.title)).toEqual(["items", "gold", "shop"]);
  });

  it("lists every missed lesson up to five", () => {
    const five = ["gold", "items", "shop", "traits", "roles"].map((l, i) => q(String(i), l));
    expect(missedLessons(five, ["b", "b", "b", "b", "b"]).map((l) => l.title)).toEqual(["gold", "items", "shop", "traits", "roles"]);
    expect(missedLessons([...five, q("6", "boards")], ["b", "b", "b", "b", "b", "b"])).toHaveLength(MAX_MISSED_LESSONS);
  });

  it("is empty when nothing was missed or the misses have no lesson", () => {
    expect(missedLessons([q("1", "gold")], ["a"])).toEqual([]);
    expect(missedLessons([q("1")], ["b"])).toEqual([]);
  });
});

describe("recentTrend", () => {
  const r = (right: number, total = 5) => ({ right, total, at: 1 });
  it("compares the newest result with the one before, by share right", () => {
    expect(recentTrend([r(4), r(3)])).toBe("better");
    expect(recentTrend([r(3), r(3), r(5)])).toBe("same");
    expect(recentTrend([r(2), r(4)])).toBe("lower");
    expect(recentTrend([r(4, 5), r(8, 10)])).toBe("same");
  });

  it("claims nothing from fewer than two results", () => {
    expect(recentTrend(undefined)).toBeNull();
    expect(recentTrend([r(5)])).toBeNull();
    expect(trendWords(null)).toBeNull();
    expect(trendWords("better")).toBe("improving");
  });
});

describe("strongestAndLowest", () => {
  it("needs two graded subjects with a real gap", () => {
    const g = (b: Gradebook) => QUIZ_SUBJECTS.map((s) => subjectGrade(b, s.id));
    expect(strongestAndLowest(g(book({ items: "11111" })))).toEqual({});
    expect(strongestAndLowest(g(book({ items: "11110", gold: "11110" })))).toEqual({});
    const both = strongestAndLowest(g(book({ items: "11111", gold: "11000", traits: "11" })));
    expect([both.strongest?.subject, both.lowest?.subject]).toEqual(["items", "gold"]);
  });

  it("is the same on the quizzes gradebook and the learning report", () => {
    const b = book({ items: "11111", gold: "11000", shop: "11100" });
    const all = QUIZ_SUBJECTS.map((s) => s.id);
    const hub = quizHubState(all, b);
    const tracks: ReportTrack[] = TRACK_IDS.map((id) => ({ id, level: getTrack(id).level, title: getTrack(id).title, lessons: getLessons(id).map(({ id: l, title, goal }) => ({ id: l, title, goal })) }));
    const report = learningReport(tracks, emptyProgress(), b, {});
    expect([hub.strongest, hub.lowest]).toEqual(["items", "gold"]);
    expect([report.strongest?.subject, report.lowest?.subject]).toEqual(["items", "gold"]);
  });
});

describe("offered subjects", () => {
  it("are the same from the page's split kit and the full kit, in gradebook order", () => {
    const kit = getQuizKit();
    if (!kit) return;
    const offered = offeredSubjects(kit);
    expect(offeredSubjects(splitQuizKit(kit).base)).toEqual(offered);
    const order = QUIZ_SUBJECTS.map((s) => s.id);
    expect([...offered].sort((a, b) => order.indexOf(a) - order.indexOf(b))).toEqual(offered);
  });

  it("keep the learning report's next step on a subject the quizzes page can start", () => {
    const tracks: ReportTrack[] = TRACK_IDS.map((id) => ({ id, level: getTrack(id).level, title: getTrack(id).title, lessons: getLessons(id).map(({ id: l, title, goal }) => ({ id: l, title, goal })) }));
    const everyLesson: Progress = { version: 1, completed: Object.fromEntries(tracks.flatMap((t) => t.lessons.map((l, i) => [l.id, { firstTryCorrect: true, at: i }]))) };
    const passed = Object.fromEntries(TRACK_IDS.map((id) => [id, [{ right: 12, total: 12, at: 1 }]]));
    // Health and losses would come first among all subjects (no answers yet); with only gold and shop offered, the step stays among them.
    const offered: QuizSubject[] = ["gold", "shop"];
    const r = learningReport(tracks, everyLesson, book({ gold: "11111", shop: "10" }), passed, { subjects: offered });
    expect(r.next).toMatchObject({ kind: "quiz", subject: { subject: "shop" } });
    expect(r.practice.subject).toBe("shop");
    expect(r.subjects.total).toBe(2);
    const all = learningReport(tracks, everyLesson, book({ gold: "11111", shop: "10" }), passed);
    expect(all.practice.subject).toBe("decisions");
  });
});

describe("isLowScore", () => {
  it("is a share right in the Getting there or Room to grow range", () => {
    expect(isLowScore(0, 5)).toBe(true);
    expect(isLowScore(2, 5)).toBe(true);
    expect(isLowScore(3, 5)).toBe(false);
    expect(isLowScore(5, 5)).toBe(false);
    expect(isLowScore(0, 0)).toBe(false);
  });
});

describe("explanationAfterAnswer", () => {
  it("drops the answer's name when it opens the explanation as its own sentence", () => {
    expect(explanationAfterAnswer("Rich Get Richer. You are healthy, so gold now pays later.", "Rich Get Richer")).toBe("You are healthy, so gold now pays later.");
    expect(explanationAfterAnswer("Pandora's Items? Only when you hold spare components.", "Pandora's Items?")).toBe("Only when you hold spare components.");
  });

  it("keeps an explanation where the name is part of a sentence, or missing", () => {
    expect(explanationAfterAnswer("Ahri has Arcanist. Put it on the board.", "Ahri")).toBe("Ahri has Arcanist. Put it on the board.");
    expect(explanationAfterAnswer("Gold above 50 earns nothing.", "Hold")).toBe("Gold above 50 earns nothing.");
    expect(explanationAfterAnswer("Hold.", "Hold")).toBe("Hold.");
  });

  it("names the answer once on augment and spend-or-save questions", () => {
    const kit = getQuizKit();
    if (!kit) return;
    const questions = [...allAugmentFit(kit, seededRng(3)), ...[1, 2, 3, 4, 5].flatMap((s) => makeSpendOrSave(kit, seededRng(s)) ?? [])];
    expect(questions.length).toBeGreaterThan(0);
    for (const q of questions) {
      const answer = q.options.find((o) => o.id === q.correctOptionId)!.text;
      const after = explanationAfterAnswer(q.explanation, answer);
      // When an explanation opens with the answer as a sentence, that sentence goes ("X pays 7 gold…" may follow).
      expect(after.startsWith(/[.!?]$/.test(answer) ? `${answer} ` : `${answer}.`)).toBe(false);
    }
  });
});

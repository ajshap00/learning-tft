import { describe, expect, it } from "vitest";
import { QUIZ } from "@/config/quiz";
import {
  GRADEBOOK_KEY,
  allGrades,
  emptyGradebook,
  gradeBarScore,
  gradebookChanges,
  letterForShare,
  needsReview,
  loadGradebook,
  mergeGradebooks,
  parseGradebook,
  practiseNext,
  recordAnswer,
  saveGradebook,
  serializeGradebook,
  stampUntimed,
  subjectGrade,
  type Gradebook,
  type GradebookAnswer,
} from "@/lib/quizzes/gradebook";
import { parseAnswerBody } from "@/lib/account/parse";
import type { StorageLike } from "@/lib/lessons/progress";
import { QUIZ_SUBJECTS, type QuizSubject } from "@/lib/quizzes/types";

function answers(book: Gradebook, subject: QuizSubject, list: boolean[]): Gradebook {
  return list.reduce((b, right) => recordAnswer(b, subject, right), book);
}

const rights = (list: GradebookAnswer[]) => list.map((a) => a.correct);

/** A gradebook with the given answers; subjects left out are empty. */
function bookOf(answers: Partial<Record<QuizSubject, GradebookAnswer[]>>): Gradebook {
  const book = emptyGradebook();
  return { version: 2, answers: { ...book.answers, ...answers } };
}

const at = (correct: boolean, time: number | null): GradebookAnswer => ({ correct, at: time });

describe("gradebook", () => {
  it("keeps only the last windowSize answers per subject", () => {
    const book = answers(emptyGradebook(), "gold", Array.from({ length: QUIZ.windowSize + 5 }, (_, i) => i < 5));
    expect(book.answers.gold).toHaveLength(QUIZ.windowSize);
    // The five early right answers have faded out.
    expect(book.answers.gold.every((v) => v.correct === false)).toBe(true);
    expect(book.answers.items).toEqual([]);
  });

  it("shows no letter before minAnswers, then the letter for the share right", () => {
    let book = answers(emptyGradebook(), "items", Array.from({ length: QUIZ.minAnswers - 1 }, () => true));
    expect(subjectGrade(book, "items").letter).toBeNull();
    expect(subjectGrade(book, "items").share).toBe(1);
    book = recordAnswer(book, "items", true);
    expect(subjectGrade(book, "items")).toMatchObject({ answered: QUIZ.minAnswers, correct: QUIZ.minAnswers, letter: "S" });
  });

  it("letters follow QUIZ.letterCutoffs", () => {
    for (const cutoff of QUIZ.letterCutoffs) expect(letterForShare(cutoff.min)).toBe(cutoff.letter);
    expect(letterForShare(0)).toBe(QUIZ.lowestLetter);
    expect(letterForShare(1)).toBe(QUIZ.letterCutoffs[0].letter);
  });

  it("practise next: the first subject still short of a letter, then the lowest share", () => {
    let book = emptyGradebook();
    const order = QUIZ_SUBJECTS.map((s) => s.id);
    expect(allGrades(book).map((g) => g.subject)).toEqual(order);
    expect(practiseNext(book)).toBe(order[0]);
    const full = (right: number) => Array.from({ length: QUIZ.minAnswers }, (_, i) => i < right);
    book = answers(book, order[0], full(5));
    expect(practiseNext(book)).toBe(order[1]);
    const rights = [5, 4, 2, 3, 4, 5, 4, 5, 5, 5, 5, 5, 4, 5];
    order.forEach((id, i) => (book = i === 0 ? book : answers(book, id, full(rights[i]))));
    expect(practiseNext(book)).toBe(order[2]);
  });

  it("old v1 and v2 books without the advanced subjects keep their grades; the new subjects start empty", () => {
    const oldIds = ["items", "traits", "positioning", "shop", "levelling", "gold", "decisions", "augments", "boards"] as const;
    const v1 = { version: 1, answers: Object.fromEntries(oldIds.map((id, i) => [id, Array.from({ length: 6 }, (_, k) => (k + i) % 3 !== 0)])) };
    const v2 = { version: 2, answers: Object.fromEntries(oldIds.map((id, i) => [id, v1.answers[id].map((correct, k) => ({ correct, at: 1_800_000_000_000 + i * 10 + k }))])) };
    for (const raw of [v1, v2]) {
      const book = parseGradebook(JSON.stringify(raw));
      for (const id of oldIds) {
        const list = v1.answers[id];
        const grade = subjectGrade(book, id);
        expect(grade.answered, id).toBe(list.length);
        expect(grade.correct, id).toBe(list.filter(Boolean).length);
        expect(grade.letter, id).toBe(letterForShare(list.filter(Boolean).length / list.length));
      }
      expect(book.answers["item-decisions"]).toEqual([]);
      expect(book.answers["game-decisions"]).toEqual([]);
    }
    // The account route takes answers in the new subjects (QuizAnswer.subject is a plain string).
    const at = Date.UTC(2026, 10, 19);
    for (const subject of ["item-decisions", "game-decisions"]) {
      expect(parseAnswerBody({ subject, correct: true, at }, at + 1000)).toEqual({ subject, answer: { correct: true, at } });
    }
  });

  it("practise next keeps to the subjects that can ask questions, and skips the one just played", () => {
    const book = emptyGradebook();
    expect(practiseNext(book, { among: ["gold", "boards"] })).toBe("gold");
    expect(practiseNext(book, { among: ["gold", "boards"], exclude: "gold" })).toBe("boards");
    expect(practiseNext(book, { exclude: "decisions" })).toBe("gold");
    // The only subject left is still suggested.
    expect(practiseNext(book, { among: ["gold"], exclude: "gold" })).toBe("gold");
  });

  it("reads a gradebook saved before the newer subjects: old answers kept, new subjects empty", () => {
    const old = JSON.stringify({ version: 1, answers: { items: [true, false], traits: [true], levelling: [], gold: [false], decisions: [true, true] } });
    const book = parseGradebook(old);
    expect(book.version).toBe(2);
    expect(book.answers.items).toEqual([at(true, null), at(false, null)]);
    expect(book.answers.decisions).toEqual([at(true, null), at(true, null)]);
    for (const id of ["positioning", "shop", "augments", "boards"] as const) expect(book.answers[id]).toEqual([]);
    expect(allGrades(book)).toHaveLength(QUIZ_SUBJECTS.length);
    // Health and losses comes first in course order, and two answers are short of a letter.
    expect(practiseNext(book)).toBe("decisions");
  });

  it("reports which subjects changed, with before and after", () => {
    const before = answers(emptyGradebook(), "gold", [true, true, true, true]);
    const after = recordAnswer(recordAnswer(before, "gold", true), "items", false);
    const changes = gradebookChanges(before, after);
    expect(changes.map((c) => c.after.subject)).toEqual(["gold", "items"]);
    expect(changes[0].before.letter).toBeNull();
    expect(changes[0].after.letter).toBe("S");
    expect(gradebookChanges(after, after)).toEqual([]);
  });

  it("parses safely and round-trips through storage", () => {
    expect(parseGradebook("not json")).toEqual(emptyGradebook());
    expect(parseGradebook(JSON.stringify({ version: 2, answers: {} }))).toEqual(emptyGradebook());
    expect(parseGradebook(JSON.stringify({ version: 3, answers: { gold: [at(true, 1)] } }))).toEqual(emptyGradebook());
    const mixed = parseGradebook(JSON.stringify({ version: 1, answers: { items: [true, "x"], gold: [false] } }));
    expect(mixed.answers.items).toEqual([]);
    expect(mixed.answers.gold).toEqual([at(false, null)]);

    const data: Record<string, string> = {};
    const storage: StorageLike = {
      getItem: (k) => data[k] ?? null,
      setItem: (k, v) => {
        data[k] = v;
      },
      removeItem: (k) => {
        delete data[k];
      },
    };
    const book = recordAnswer(emptyGradebook(), "traits", true, QUIZ.windowSize, 1234);
    expect(book.answers.traits).toEqual([at(true, 1234)]);
    expect(saveGradebook(storage, book)).toBe(true);
    expect(JSON.parse(data[GRADEBOOK_KEY]).version).toBe(2);
    expect(data[GRADEBOOK_KEY]).toBe(serializeGradebook(book));
    expect(loadGradebook(storage)).toEqual(book);
    expect(loadGradebook(null)).toEqual(emptyGradebook());
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {},
    };
    expect(loadGradebook(throwing)).toEqual(emptyGradebook());
    expect(saveGradebook(throwing, book)).toBe(false);
  });
});

describe("gradebook version 2 (answers with times)", () => {
  it("reads a v2 book, dropping bad answers one by one and keeping the window", () => {
    const raw = JSON.stringify({
      version: 2,
      answers: {
        gold: [at(true, 1), { correct: "yes", at: 2 }, at(false, null), { correct: true, at: "now" }, null, at(true, 3)],
        items: "nope",
        traits: Array.from({ length: QUIZ.windowSize + 3 }, (_, i) => at(i % 2 === 0, i)),
      },
    });
    const book = parseGradebook(raw);
    expect(book.answers.gold).toEqual([at(true, 1), at(false, null), at(true, 3)]);
    expect(book.answers.items).toEqual([]);
    expect(book.answers.traits).toHaveLength(QUIZ.windowSize);
    expect(book.answers.traits[0].at).toBe(3);
  });

  it("new answers carry their time; the current time when none is given", () => {
    const before = Date.now();
    const book = recordAnswer(parseGradebook(JSON.stringify({ version: 1, answers: { gold: [true] } })), "gold", false);
    expect(book.answers.gold[0]).toEqual(at(true, null));
    expect(book.answers.gold[1].correct).toBe(false);
    expect(book.answers.gold[1].at).toBeGreaterThanOrEqual(before);
    expect(book.answers.gold[1].at).toBeLessThanOrEqual(Date.now());
  });

  it("gradebookChanges works on v2 and counts right-or-wrong, not times", () => {
    const before = bookOf({ gold: [at(true, null), at(true, null), at(true, 1), at(false, 2)] });
    const after = recordAnswer(before, "gold", true, QUIZ.windowSize, 3);
    const changes = gradebookChanges(before, after);
    expect(changes).toHaveLength(1);
    expect(changes[0].before).toMatchObject({ subject: "gold", answered: 4, correct: 3, letter: null });
    expect(changes[0].after).toMatchObject({ subject: "gold", answered: 5, correct: 4, letter: "A" });
    // Same results with different times (for example after stamping) is no change.
    expect(gradebookChanges(before, stampUntimed(before, 10))).toEqual([]);
  });
});

describe("mergeGradebooks", () => {
  it("puts both sides together in time order, untimed first in their own order", () => {
    const server = bookOf({ gold: [at(true, 10), at(false, 30)] });
    const device = bookOf({ gold: [at(false, null), at(true, null), at(true, 20), at(false, 40)] });
    const merged = mergeGradebooks(server, device, QUIZ.windowSize);
    expect(merged.version).toBe(2);
    expect(merged.answers.gold).toEqual([at(false, null), at(true, null), at(true, 10), at(true, 20), at(false, 30), at(false, 40)]);
  });

  it("drops duplicates with the same time and result, but never untimed answers", () => {
    const server = bookOf({ items: [at(true, 5), at(false, 6), at(true, null)] });
    const device = bookOf({ items: [at(true, 5), at(true, 6), at(false, 6), at(true, null), at(true, null)] });
    const merged = mergeGradebooks(server, device, QUIZ.windowSize);
    expect(merged.answers.items).toEqual([at(true, null), at(true, null), at(true, null), at(true, 5), at(false, 6), at(true, 6)]);
  });

  it("merging the same book twice (a retried upload) changes nothing", () => {
    const book = bookOf({ gold: [at(true, 1), at(false, 2), at(true, 3)] });
    expect(mergeGradebooks(book, book, QUIZ.windowSize)).toEqual(book);
  });

  it("keeps only the last windowSize answers", () => {
    const server = bookOf({ gold: Array.from({ length: 15 }, (_, i) => at(false, i * 2)) });
    const device = bookOf({ gold: Array.from({ length: 15 }, (_, i) => at(true, i * 2 + 1)) });
    const merged = mergeGradebooks(server, device, QUIZ.windowSize);
    expect(merged.answers.gold).toHaveLength(QUIZ.windowSize);
    expect(merged.answers.gold[0].at).toBe(30 - QUIZ.windowSize);
    expect(merged.answers.gold.at(-1)!.at).toBe(29);
    expect(mergeGradebooks(server, device, 3).answers.gold.map((a) => a.at)).toEqual([27, 28, 29]);
  });

  it("keeps subjects found on one side only", () => {
    const merged = mergeGradebooks(bookOf({ gold: [at(true, 1)] }), bookOf({ items: [at(false, 2)] }), QUIZ.windowSize);
    expect(merged.answers.gold).toEqual([at(true, 1)]);
    expect(merged.answers.items).toEqual([at(false, 2)]);
    expect(Object.keys(merged.answers)).toEqual(QUIZ_SUBJECTS.map((s) => s.id));
  });

  it("drops malformed answers and survives missing lists", () => {
    const server = {
      version: 2,
      answers: { gold: [at(true, 1), { correct: 1, at: 2 }, { correct: true, at: Number.NaN }, "x", null] },
    } as unknown as Gradebook;
    const device = { version: 2, answers: { gold: "broken", items: [at(false, 3), { at: 4 }] } } as unknown as Gradebook;
    const merged = mergeGradebooks(server, device, QUIZ.windowSize);
    expect(merged.answers.gold).toEqual([at(true, 1)]);
    expect(merged.answers.items).toEqual([at(false, 3)]);
    expect(merged.answers.traits).toEqual([]);
  });

  it("leaves both inputs untouched", () => {
    const server = bookOf({ gold: [at(true, 30), at(false, 10)] });
    const device = bookOf({ gold: [at(true, 20)] });
    const copies = [structuredClone(server), structuredClone(device)];
    const merged = mergeGradebooks(server, device, QUIZ.windowSize);
    expect([server, device]).toEqual(copies);
    merged.answers.gold[0].correct = true;
    expect(server.answers.gold[1].correct).toBe(false);
  });
});

describe("stampUntimed", () => {
  it("gives untimed answers times just before now, in order", () => {
    const book = bookOf({ gold: [at(true, null), at(false, null), at(true, null)] });
    const stamped = stampUntimed(book, 1000);
    expect(stamped.answers.gold).toEqual([at(true, 997), at(false, 998), at(true, 999)]);
    expect(book.answers.gold[0].at).toBeNull();
  });

  it("an old untimed run stays before the newer timed answers, so a merge keeps the order", () => {
    const book = bookOf({
      items: [at(true, null), at(true, null), at(false, null), at(true, 500), at(false, 600)],
      traits: [at(true, 50), at(false, null)],
    });
    const stamped = stampUntimed(book, 10_000);
    expect(stamped.answers.items).toEqual([at(true, 497), at(true, 498), at(false, 499), at(true, 500), at(false, 600)]);
    expect(stamped.answers.traits).toEqual([at(true, 50), at(false, 9999)]);
    for (const id of ["items", "traits"] as const) {
      expect(rights(mergeGradebooks(emptyGradebook(), stamped, QUIZ.windowSize).answers[id])).toEqual(rights(book.answers[id]));
    }
    // Every answer now has a time, so uploading it twice keeps one copy.
    expect(mergeGradebooks(stamped, stamped, QUIZ.windowSize)).toEqual(stamped);
  });
});

describe("needsReview", () => {
  it("is true for Getting there (C) and Room to grow (D) only", () => {
    expect(["S", "A", "B", "C", "D"].map((l) => needsReview(l as never))).toEqual([false, false, false, true, true]);
    expect(needsReview(null)).toBe(false);
  });
});

describe("gradeBarScore", () => {
  it("fills by answers toward a grade until the letter, then by share right", () => {
    let b = emptyGradebook();
    expect(gradeBarScore(subjectGrade(b, "gold"))).toBeNull();
    b = recordAnswer(b, "gold", true, undefined, 1);
    // One right answer of the 5 a letter needs: a fifth of the bar, never a full one.
    expect(gradeBarScore(subjectGrade(b, "gold"))).toBe((1 / QUIZ.minAnswers) * 100);
    for (let i = 0; i < QUIZ.minAnswers - 1; i++) b = recordAnswer(b, "gold", i === 0, undefined, 2 + i);
    const g = subjectGrade(b, "gold");
    expect(g.letter).not.toBeNull();
    expect(gradeBarScore(g)).toBe(g.share! * 100);
  });
});

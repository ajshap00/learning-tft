import { describe, expect, it } from "vitest";
import { QUIZ } from "@/config/quiz";
import {
  GRADEBOOK_KEY,
  allGrades,
  emptyGradebook,
  gradebookChanges,
  letterForShare,
  loadGradebook,
  parseGradebook,
  practiseNext,
  recordAnswer,
  saveGradebook,
  serializeGradebook,
  subjectGrade,
  type Gradebook,
} from "@/lib/quizzes/gradebook";
import type { StorageLike } from "@/lib/lessons/progress";
import { QUIZ_SUBJECTS, type QuizSubject } from "@/lib/quizzes/types";

function answers(book: Gradebook, subject: QuizSubject, list: boolean[]): Gradebook {
  return list.reduce((b, right) => recordAnswer(b, subject, right), book);
}

describe("gradebook", () => {
  it("keeps only the last windowSize answers per subject", () => {
    const book = answers(emptyGradebook(), "gold", Array.from({ length: QUIZ.windowSize + 5 }, (_, i) => i < 5));
    expect(book.answers.gold).toHaveLength(QUIZ.windowSize);
    // The five early right answers have faded out.
    expect(book.answers.gold.every((v) => v === false)).toBe(true);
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
    const rights = [5, 4, 2, 3, 4, 5, 4, 5, 5];
    order.forEach((id, i) => (book = i === 0 ? book : answers(book, id, full(rights[i]))));
    expect(practiseNext(book)).toBe(order[2]);
  });

  it("practise next keeps to the subjects that can ask questions, and skips the one just played", () => {
    const book = emptyGradebook();
    expect(practiseNext(book, { among: ["gold", "boards"] })).toBe("gold");
    expect(practiseNext(book, { among: ["gold", "boards"], exclude: "gold" })).toBe("boards");
    expect(practiseNext(book, { exclude: "items" })).toBe("traits");
    // The only subject left is still suggested.
    expect(practiseNext(book, { among: ["gold"], exclude: "gold" })).toBe("gold");
  });

  it("reads a gradebook saved before the newer subjects: old answers kept, new subjects empty", () => {
    const old = JSON.stringify({ version: 1, answers: { items: [true, false], traits: [true], levelling: [], gold: [false], decisions: [true, true] } });
    const book = parseGradebook(old);
    expect(book.answers.items).toEqual([true, false]);
    expect(book.answers.decisions).toEqual([true, true]);
    for (const id of ["positioning", "shop", "augments", "boards"] as const) expect(book.answers[id]).toEqual([]);
    expect(allGrades(book)).toHaveLength(QUIZ_SUBJECTS.length);
    expect(practiseNext(book)).toBe("items");
  });

  it("reports which subjects changed, with before and after", () => {
    const before = answers(emptyGradebook(), "gold", [true, true, true, true]);
    const after = recordAnswer(recordAnswer(before, "gold", true), "items", false);
    const changes = gradebookChanges(before, after);
    expect(changes.map((c) => c.after.subject)).toEqual(["items", "gold"]);
    expect(changes[1].before.letter).toBeNull();
    expect(changes[1].after.letter).toBe("S");
    expect(gradebookChanges(after, after)).toEqual([]);
  });

  it("parses safely and round-trips through storage", () => {
    expect(parseGradebook("not json")).toEqual(emptyGradebook());
    expect(parseGradebook(JSON.stringify({ version: 2, answers: {} }))).toEqual(emptyGradebook());
    const mixed = parseGradebook(JSON.stringify({ version: 1, answers: { items: [true, "x"], gold: [false] } }));
    expect(mixed.answers.items).toEqual([]);
    expect(mixed.answers.gold).toEqual([false]);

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
    const book = recordAnswer(emptyGradebook(), "traits", true);
    expect(saveGradebook(storage, book)).toBe(true);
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

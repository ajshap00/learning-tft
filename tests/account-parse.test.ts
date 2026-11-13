import { describe, expect, it } from "vitest";
import { CLOCK_SLACK_MS, parseAnswerBody, parseCompleteBody, parseForgetBody, parseImportBody } from "@/lib/account/parse";

const NOW = Date.UTC(2026, 10, 20);
const AT = Date.UTC(2026, 10, 19);
const lessonIds = new Set(["gold", "items"]);

describe("parseImportBody", () => {
  it("keeps known lessons and subjects and drops everything else", () => {
    const body = {
      progress: {
        version: 1,
        completed: {
          gold: { firstTryCorrect: true, at: AT, extra: "x" },
          items: { firstTryCorrect: false, at: NOW + CLOCK_SLACK_MS * 2 },
          unknown: { firstTryCorrect: true, at: AT },
          bad: { firstTryCorrect: "yes" },
        },
      },
      gradebook: {
        version: 2,
        answers: { items: [{ correct: true, at: AT }, { correct: true, at: null }, { correct: "no", at: AT }], made_up: [{ correct: true, at: AT }] },
      },
      sneaky: { userId: "someone-else" },
    };
    const parsed = parseImportBody(body, { lessonIds, now: NOW })!;
    expect(parsed.progress.completed).toEqual({ gold: { firstTryCorrect: true, at: AT }, items: { firstTryCorrect: false } });
    expect(parsed.gradebook.answers.items).toEqual([{ correct: true, at: AT }]);
    expect(Object.keys(parsed.gradebook.answers)).not.toContain("made_up");
    expect(JSON.stringify(parsed)).not.toContain("someone-else");
  });

  it("refuses the wrong shapes", () => {
    const ok = { progress: { version: 1, completed: {} }, gradebook: { version: 2, answers: {} } };
    expect(parseImportBody(ok, { lessonIds, now: NOW })).not.toBeNull();
    for (const bad of [
      undefined,
      null,
      "text",
      { ...ok, progress: { version: 2, completed: {} } },
      { ...ok, gradebook: { version: 1, answers: {} } },
      { ...ok, gradebook: { version: 2, answers: { items: "not a list" } } },
      { ...ok, gradebook: { version: 2, answers: { items: Array.from({ length: 1000 }, () => ({ correct: true, at: AT })) } } },
      { progress: ok.progress },
    ]) {
      expect(parseImportBody(bad, { lessonIds, now: NOW })).toBeNull();
    }
  });
});

describe("parseCompleteBody", () => {
  it("takes the result and a plausible time, or now when the time is missing", () => {
    expect(parseCompleteBody({ firstTryCorrect: true, at: AT, userId: "x" }, NOW)).toEqual({ firstTryCorrect: true, at: AT });
    expect(parseCompleteBody({ firstTryCorrect: false }, NOW)).toEqual({ firstTryCorrect: false, at: NOW });
  });

  it("refuses bad types and impossible times", () => {
    for (const bad of [{}, { firstTryCorrect: "true" }, { firstTryCorrect: true, at: "soon" }, { firstTryCorrect: true, at: NOW + CLOCK_SLACK_MS + 1 }, { firstTryCorrect: true, at: 0 }, null]) {
      expect(parseCompleteBody(bad, NOW)).toBeNull();
    }
  });
});

describe("parseForgetBody", () => {
  it("keeps known lessons once each", () => {
    expect(parseForgetBody({ lessonIds: ["gold", "gold", "nope", 3, "items"] }, lessonIds)).toEqual(["gold", "items"]);
    expect(parseForgetBody({ lessonIds: "gold" }, lessonIds)).toBeNull();
    expect(parseForgetBody({}, lessonIds)).toBeNull();
  });
});

describe("parseAnswerBody", () => {
  it("takes a known subject and a boolean", () => {
    expect(parseAnswerBody({ subject: "items", correct: true, at: AT }, NOW)).toEqual({ subject: "items", answer: { correct: true, at: AT } });
    expect(parseAnswerBody({ subject: "items", correct: false }, NOW)).toEqual({ subject: "items", answer: { correct: false, at: NOW } });
    for (const bad of [{ subject: "toString", correct: true }, { subject: "items", correct: 1 }, { subject: "items", correct: true, at: -5 }, undefined]) {
      expect(parseAnswerBody(bad, NOW)).toBeNull();
    }
  });
});

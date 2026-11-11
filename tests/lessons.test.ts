import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import {
  getLesson,
  getLessons,
  getNextLesson,
  getTrack,
  isCorrect,
  resolvePlaceholders,
  validateLesson,
  validateLessons,
  type Lesson,
} from "@/lib/lessons";

const QUICK_START_IDS = [
  "how-you-win",
  "game-flow",
  "gold",
  "shop-and-upgrades",
  "traits",
  "items",
  "level-or-reroll",
  "positioning",
  "first-game-plan",
];

const VISUALS = [
  "health-bars",
  "stage-timeline",
  "gold-interest",
  "unit-merge",
  "trait-tracker",
  "item-combine",
  "level-bar",
  "board-rows",
  "game-plan",
];

function allText(lesson: Lesson): string[] {
  return [
    lesson.id,
    lesson.title,
    lesson.teaser,
    lesson.visual,
    lesson.visualAlt,
    ...lesson.lines,
    ...lesson.inGame,
    ...(lesson.mistake ? [lesson.mistake] : []),
    lesson.check.question,
    ...lesson.check.options.map((o) => o.text),
    lesson.check.explanation,
  ];
}

function validRawLesson() {
  return {
    id: "sample",
    track: "quick-start",
    order: 1,
    title: "Sample",
    teaser: "A sample hook.",
    visual: "health-bars",
    visualAlt: "A sample visual.",
    lines: ["Start with {{startingHealth}} health.", "Line two.", "Line three."],
    inGame: ["In stage 2, this happens."],
    check: {
      question: "Pick one",
      options: [
        { id: "a", text: "A" },
        { id: "b", text: "B" },
      ],
      correctOptionId: "a",
      explanation: "Because A.",
    },
  };
}

describe("quick-start lessons", () => {
  const lessons = getLessons("quick-start");

  it("loads 9 lessons in order 1..9 with the expected ids and visuals", () => {
    expect(lessons.map((l) => l.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(lessons.map((l) => l.id)).toEqual(QUICK_START_IDS);
    expect(lessons.map((l) => l.visual)).toEqual(VISUALS);
    expect(lessons.every((l) => l.track === "quick-start")).toBe(true);
  });

  it("has no unresolved placeholders in any returned text", () => {
    for (const lesson of lessons) {
      for (const text of allText(lesson)) {
        expect(text, lesson.id).not.toContain("{{");
        expect(text, lesson.id).not.toContain("}}");
      }
    }
    const track = getTrack("quick-start");
    for (const text of Object.values(track)) expect(text).not.toContain("{{");
  });

  it("gives every lesson 3-4 lines and a valid check", () => {
    for (const lesson of lessons) {
      expect(lesson.lines.length, lesson.id).toBeGreaterThanOrEqual(3);
      expect(lesson.lines.length, lesson.id).toBeLessThanOrEqual(4);
      const ids = lesson.check.options.map((o) => o.id);
      expect(ids.length, lesson.id).toBeGreaterThanOrEqual(2);
      expect(ids.length, lesson.id).toBeLessThanOrEqual(4);
      expect(new Set(ids).size, lesson.id).toBe(ids.length);
      expect(ids, lesson.id).toContain(lesson.check.correctOptionId);
      expect(lesson.check.explanation.length, lesson.id).toBeGreaterThan(0);
    }
  });

  it("fills rule values into the text", () => {
    const first = getLesson("quick-start", "how-you-win")!;
    expect(first.lines.join(" ")).toContain(String(rules.startingHealth));
    expect(first.lines.join(" ")).toContain("100");
    const gold = getLesson("quick-start", "gold")!;
    expect(gold.lines.join(" ")).toContain(`(${rules.rerollCost} gold)`);
    expect(getTrack("quick-start").finishMessage).toContain(
      `play ${rules.practiceGames} games`,
    );
  });

  it("returns undefined for an unknown lesson id", () => {
    expect(getLesson("quick-start", "nope")).toBeUndefined();
  });
});

describe("hard-coded answers match data/rules.json", () => {
  const correctText = (id: string) => {
    const lesson = getLesson("quick-start", id)!;
    return lesson.check.options.find((o) => o.id === lesson.check.correctOptionId)!.text;
  };

  it("gold: 34 gold pays 3 interest", () => {
    const interest = Math.min(
      Math.floor(34 / rules.interestPerGold) * rules.interestPerStep,
      rules.maxInterest,
    );
    expect(interest).toBe(3);
    expect(correctText("gold")).toBe("3");
  });

  it("shop-and-upgrades: copies for a 3-star", () => {
    expect(rules.copiesForThreeStar).toBe(rules.copiesToUpgrade ** 2);
    expect(correctText("shop-and-upgrades")).toBe(String(rules.copiesForThreeStar));
  });

  it("level-or-reroll: level 5 fields 5 units", () => {
    expect(correctText("level-or-reroll")).toBe("5");
  });
});

describe("resolvePlaceholders", () => {
  it("replaces known keys", () => {
    expect(resolvePlaceholders("Cost {{ a }} and {{b}}", { a: 2, b: "x" })).toBe(
      "Cost 2 and x",
    );
  });

  it("throws on an unknown key", () => {
    expect(() => resolvePlaceholders("{{missing}}", { a: 1 })).toThrow(/missing/);
  });

  it("throws on a malformed placeholder", () => {
    expect(() => resolvePlaceholders("{{bad-key}}", { a: 1 })).toThrow();
  });
});

describe("navigation and answers", () => {
  it("getNextLesson returns the following lesson, then undefined after the last", () => {
    expect(getNextLesson("quick-start", "how-you-win")?.id).toBe("game-flow");
    expect(getNextLesson("quick-start", "level-or-reroll")?.id).toBe("positioning");
    expect(getNextLesson("quick-start", "positioning")?.id).toBe("first-game-plan");
    expect(getNextLesson("quick-start", "first-game-plan")).toBeUndefined();
    expect(getNextLesson("quick-start", "nope")).toBeUndefined();
  });

  it("isCorrect matches only the correct option", () => {
    const lesson = getLesson("quick-start", "how-you-win")!;
    expect(isCorrect(lesson, lesson.check.correctOptionId)).toBe(true);
    const wrong = lesson.check.options.find((o) => o.id !== lesson.check.correctOptionId)!;
    expect(isCorrect(lesson, wrong.id)).toBe(false);
    expect(isCorrect(lesson, "zzz")).toBe(false);
  });

  it("returns copies so callers cannot mutate the cache", () => {
    const a = getLesson("quick-start", "gold")!;
    a.lines.push("extra");
    expect(getLesson("quick-start", "gold")!.lines).not.toContain("extra");
  });
});

describe("validator", () => {
  it("accepts a valid lesson and resolves its placeholders", () => {
    const lesson = validateLesson(validRawLesson(), rules);
    expect(lesson.lines[0]).toBe(`Start with ${rules.startingHealth} health.`);
  });

  const broken: Array<[string, (raw: ReturnType<typeof validRawLesson>) => unknown]> = [
    ["missing title", (r) => ({ ...r, title: undefined })],
    ["empty title", (r) => ({ ...r, title: "  " })],
    ["empty lines", (r) => ({ ...r, lines: [] })],
    ["bad track", (r) => ({ ...r, track: "advanced" })],
    ["correctOptionId not in options", (r) => ({ ...r, check: { ...r.check, correctOptionId: "z" } })],
    [
      "duplicate option ids",
      (r) => ({ ...r, check: { ...r.check, options: [{ id: "a", text: "A" }, { id: "a", text: "B" }] } }),
    ],
    ["fewer than 2 options", (r) => ({ ...r, check: { ...r.check, options: [{ id: "a", text: "A" }] } })],
    ["unknown placeholder", (r) => ({ ...r, lines: ["{{notARule}}", "b", "c"] })],
    ["missing check", (r) => ({ ...r, check: undefined })],
  ];

  for (const [name, breakIt] of broken) {
    it(`rejects a lesson with ${name}, naming the lesson id`, () => {
      expect(() => validateLesson(breakIt(validRawLesson()), rules)).toThrow(/sample/);
    });
  }

  it("rejects duplicate lesson ids", () => {
    const a = validRawLesson();
    const b = { ...validRawLesson(), order: 2 };
    expect(() => validateLessons([a, b], rules)).toThrow(/sample.*duplicate lesson id/);
  });

  it("rejects duplicate order within a track", () => {
    const a = validRawLesson();
    const b = { ...validRawLesson(), id: "other" };
    expect(() => validateLessons([a, b], rules)).toThrow(/other.*duplicate order/);
  });
});

import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { rawLessons } from "@/content/lessons";
import { LESSON_ICONS, LESSON_LIMITS, TRACK_SHAPE } from "@/lib/lessons/types";
import { figureText } from "@/lib/lessons/figures";
import { SITUATIONS_VISUAL } from "@/lib/lessons/scenarios";
import { missingOptionNotes } from "./helpers/option-notes";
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
    lesson.subtitle,
    lesson.goal,
    lesson.visual,
    lesson.visualAlt,
    lesson.pictureTask,
    ...lesson.sections.flatMap((s) => [s.heading, ...s.lines, ...figureText(s.figure)]),
    ...(lesson.terms ?? []).flatMap((t) => [t.term, t.meaning]),
    ...lesson.inGame,
    ...(lesson.mistake ? [lesson.mistake] : []),
    ...(lesson.recap ?? []),
    ...lesson.checks.flatMap((c) => [c.question, ...c.options.map((o) => o.text), c.explanation, ...Object.values(c.optionNotes ?? {})]),
  ];
}

function body(lesson: Lesson): string {
  return lesson.sections.flatMap((s) => s.lines).join(" ");
}

function validRawLesson() {
  return {
    id: "sample",
    track: "quick-start",
    order: 1,
    title: "Sample lesson",
    subtitle: "A sample subtitle.",
    icon: "health",
    goal: "pass the sample test.",
    visual: "health-bars",
    visualAlt: "A sample visual.",
    pictureTask: "Press the button.",
    sections: [
      { heading: "First part", lines: ["Start with {{startingHealth}} health.", "Line two."] },
      { heading: "Second part", lines: ["Line three.", "Line four."] },
    ],
    terms: [{ term: "sample", meaning: "A thing used in a test." }],
    inGame: ["In stage 2, this happens."],
    checks: [
      {
        question: "Pick one",
        options: [
          { id: "a", text: "A" },
          { id: "b", text: "B" },
        ],
        correctOptionId: "a",
        explanation: "Because A.",
      },
    ],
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

  it("gives every lesson its track's sections and lines, and three questions of three options", () => {
    for (const lesson of [...lessons, ...getLessons("next-steps"), ...getLessons("decisions")]) {
      const shape = TRACK_SHAPE[lesson.track];
      expect(lesson.sections.length, lesson.id).toBeGreaterThanOrEqual(shape.sections.min);
      expect(lesson.sections.length, lesson.id).toBeLessThanOrEqual(shape.sections.max);
      for (const section of lesson.sections) {
        expect(section.lines.length, `${lesson.id}: ${section.heading}`).toBeGreaterThanOrEqual(shape.linesPerSection.min);
        expect(section.lines.length, `${lesson.id}: ${section.heading}`).toBeLessThanOrEqual(shape.linesPerSection.max);
      }
      expect(lesson.checks.length, lesson.id).toBe(3);
      for (const check of lesson.checks) {
        const ids = check.options.map((o) => o.id);
        expect(ids.length, `${lesson.id}: ${check.question}`).toBe(3);
        expect(new Set(ids).size, lesson.id).toBe(ids.length);
        expect(ids, lesson.id).toContain(check.correctOptionId);
        expect(check.explanation.length, lesson.id).toBeGreaterThan(0);
      }
      expect(new Set(lesson.checks.map((c) => c.question)).size, lesson.id).toBe(lesson.checks.length);
    }
  });

  it("fills rule values into the text", () => {
    const first = getLesson("quick-start", "how-you-win")!;
    expect(body(first)).toContain(`${rules.startingHealth} health`);
    expect(body(first)).toContain("100");
    const gold = getLesson("quick-start", "gold")!;
    expect(body(gold)).toContain(`costs ${rules.rerollCost} gold`);
    expect(getTrack("quick-start").finishMessage).toContain(
      `play ${rules.practiceGames} games`,
    );
  });

  it("returns undefined for an unknown lesson id", () => {
    expect(getLesson("quick-start", "nope")).toBeUndefined();
  });
});

describe("next-steps lessons", () => {
  const lessons = getLessons("next-steps");

  it("loads 10 lessons in order with unique ids and the new visuals", () => {
    expect(lessons.map((l) => l.id)).toEqual([
      "starter-boards",
      "board-transitions",
      "streaks",
      "tempo-and-slamming",
      "unit-classes",
      "who-gets-the-item",
      "frontline-or-backline",
      "shop-odds",
      "augments",
      "scouting-and-pivoting",
    ]);
    expect(lessons.map((l) => l.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(lessons.map((l) => l.visual)).toEqual(
      expect.arrayContaining(["look-around", "role-chart", "shop-odds", "starter-boards", "board-stages", "streak-track"]),
    );
    expect(getTrack("next-steps").title).toBe("See how it fits together");
    expect(getTrack("next-steps").level).toBe("Intermediate");
  });

  it("has no unresolved placeholders and fills the augment rounds from rules", () => {
    for (const lesson of lessons) for (const text of allText(lesson)) expect(text, lesson.id).not.toMatch(/\{\{|\}\}/);
    expect(body(getLesson("next-steps", "augments")!)).toContain(rules.augmentRounds);
  });

  it("teaches each new word once, in the first lesson that uses it", () => {
    const terms = [...getLessons("quick-start"), ...lessons, ...getLessons("decisions")].flatMap((l) => (l.terms ?? []).map((t) => t.term.toLowerCase()));
    expect(new Set(terms).size).toBe(terms.length);
  });

  it("the deeper next-steps lessons use 4 to 6 sections, 3 to 5 tips and a mistake", () => {
    const deep = ["starter-boards", "board-transitions", "streaks", "tempo-and-slamming", "unit-classes", "who-gets-the-item", "scouting-and-pivoting"];
    for (const id of deep) {
      const lesson = getLesson("next-steps", id)!;
      expect(lesson.sections.length, id).toBeGreaterThanOrEqual(4);
      expect(lesson.inGame.length, id).toBeGreaterThanOrEqual(3);
      expect(lesson.inGame.length, id).toBeLessThanOrEqual(5);
      expect(lesson.mistake, id).toBeTruthy();
    }
  });

  it("keeps every sentence to a natural length in every lesson, checks included", () => {
    for (const lesson of [...getLessons("quick-start"), ...lessons, ...getLessons("decisions")]) {
      const texts = [
        ...lesson.sections.flatMap((s) => s.lines),
        ...lesson.inGame,
        lesson.mistake ?? "",
        ...lesson.checks.flatMap((c) => [c.question, c.explanation, ...Object.values(c.optionNotes ?? {})]),
      ];
      for (const line of texts) {
        for (const sentence of line.split(/(?<=[.?!])\s+/)) {
          expect(sentence.trim().split(/\s+/).length, `${lesson.id}: ${sentence}`).toBeLessThanOrEqual(LESSON_LIMITS.sentenceWords);
        }
      }
    }
  });

  it("writes each section as a short paragraph of 2 to 7 short sentences (at most 120 words), and the mistake in 2 to 3", () => {
    const sentences = (text: string) => text.split(/(?<=[.?!])\s+/).filter(Boolean).length;
    for (const lesson of [...getLessons("quick-start"), ...lessons, ...getLessons("decisions")]) {
      for (const section of lesson.sections) {
        const n = sentences(section.lines.join(" "));
        expect(n, `${lesson.id}: ${section.heading}`).toBeGreaterThanOrEqual(2);
        expect(n, `${lesson.id}: ${section.heading}`).toBeLessThanOrEqual(7);
        expect(section.lines.join(" ").split(/\s+/).length, `${lesson.id}: ${section.heading} (words)`).toBeLessThanOrEqual(120);
      }
      if (lesson.mistake) {
        expect(sentences(lesson.mistake), lesson.id).toBeGreaterThanOrEqual(2);
        expect(sentences(lesson.mistake), lesson.id).toBeLessThanOrEqual(3);
      }
    }
  });

  it("gives every lesson its own picture: no two lessons share a visual (the Advanced lessons' worked situations are each lesson's own)", () => {
    const all = [...getLessons("quick-start"), ...lessons, ...getLessons("decisions")];
    expect(all).toHaveLength(rawLessons.length);
    const visuals = all.map((l) => l.visual).filter((v) => v !== SITUATIONS_VISUAL);
    expect(new Set(visuals).size).toBe(visuals.length);
  });

  it("gives every lesson file a known tile icon, and no two lessons share one", () => {
    const icons = rawLessons.map((raw) => (raw as { icon?: unknown }).icon);
    expect(icons).toHaveLength(getLessons("quick-start").length + lessons.length + getLessons("decisions").length);
    for (const icon of icons) expect(LESSON_ICONS).toContain(icon);
    expect(new Set(icons).size).toBe(icons.length);
    // The flag is the final quiz's mark (components/quiz/final), so no lesson wears it.
    expect(icons).not.toContain("flag");
  });

  it("lesson ids are unique across tracks, so stored progress stays unambiguous", () => {
    const ids = [...getLessons("quick-start"), ...lessons, ...getLessons("decisions")].map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("hard-coded answers match data/rules.json", () => {
  const correctText = (id: string, n = 0) => {
    const check = getLesson("quick-start", id)!.checks[n];
    return check.options.find((o) => o.id === check.correctOptionId)!.text;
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

  it("isCorrect matches only the correct option of the asked question", () => {
    const lesson = getLesson("quick-start", "how-you-win")!;
    expect(isCorrect(lesson, lesson.checks[0].correctOptionId)).toBe(true);
    const other = lesson.checks[0].options.find((o) => o.id !== lesson.checks[0].correctOptionId)!;
    expect(isCorrect(lesson, other.id)).toBe(false);
    expect(isCorrect(lesson, "zzz")).toBe(false);
    expect(isCorrect(lesson, lesson.checks[2].correctOptionId, 2)).toBe(true);
    expect(isCorrect(lesson, "a", 9)).toBe(false);
  });

  it("returns copies so callers cannot mutate the cache", () => {
    const a = getLesson("quick-start", "gold")!;
    a.sections[0].lines.push("extra");
    expect(getLesson("quick-start", "gold")!.sections[0].lines).not.toContain("extra");
  });
});

describe("validator", () => {
  it("accepts a valid lesson and resolves its placeholders", () => {
    const lesson = validateLesson(validRawLesson(), rules);
    expect(lesson.sections[0].lines[0]).toBe(`Start with ${rules.startingHealth} health.`);
    expect(lesson.checks[0].optionNotes).toBeUndefined();
  });

  // Not strict yet while the track content is filled in (the failure diff then lists every gap).
  // To make it strict, replace the body with `expect(missingOptionNotes()).toEqual([]);`.
  it("gives every Quick check wrong option a why-not note", () => {
    expect(missingOptionNotes()).toEqual([]);
  });

  it("accepts a check's why-not notes and fills their placeholders", () => {
    const raw = validRawLesson();
    const lesson = validateLesson({ ...raw, checks: [{ ...raw.checks[0], optionNotes: { b: "B leaves you below {{startingHealth}} health." } }] }, rules);
    expect(lesson.checks[0].optionNotes).toEqual({ b: `B leaves you below ${rules.startingHealth} health.` });
  });

  const broken: Array<[string, (raw: ReturnType<typeof validRawLesson>) => unknown]> = [
    ["missing title", (r) => ({ ...r, title: undefined })],
    ["empty title", (r) => ({ ...r, title: "  " })],
    ["no sections", (r) => ({ ...r, sections: [] })],
    ["one section", (r) => ({ ...r, sections: [r.sections[0]] })],
    ["seven sections", (r) => ({ ...r, sections: Array.from({ length: 7 }, () => r.sections[0]) })],
    ["nine next-steps sections", (r) => ({ ...r, track: "next-steps", sections: Array.from({ length: 9 }, () => r.sections[0]) })],
    ["a next-steps section with five lines", (r) => ({ ...r, track: "next-steps", sections: [{ heading: "Too long", lines: ["a", "b", "c", "d", "e"] }, r.sections[1]] })],
    ["a section with five lines", (r) => ({ ...r, sections: [{ heading: "Too long", lines: ["a", "b", "c", "d", "e"] }, r.sections[1]] })],
    ["a section with one line", (r) => ({ ...r, sections: [{ heading: "Too short", lines: ["a"] }, r.sections[1]] })],
    ["a sentence over the word limit", (r) => ({ ...r, sections: [{ heading: "Rambling", lines: [Array.from({ length: 31 }, () => "word").join(" ") + ".", "b"] }, r.sections[1]] })],
    ["a section with no lines", (r) => ({ ...r, sections: [{ heading: "Empty", lines: [] }, r.sections[1]] })],
    ["a six-word heading", (r) => ({ ...r, sections: [{ ...r.sections[0], heading: "One two three four five six" }, r.sections[1]] })],
    ["the old lines field", (r) => ({ ...r, sections: undefined, lines: ["a", "b", "c"] })],
    ["the old teaser field", (r) => ({ ...r, subtitle: undefined, teaser: "A hook." })],
    ["a one-word title", (r) => ({ ...r, title: "Gold" })],
    ["a seven-word title", (r) => ({ ...r, title: "One two three four five six seven" })],
    ["a long subtitle", (r) => ({ ...r, subtitle: "One two three four five six seven eight nine ten eleven twelve thirteen fourteen" })],
    ["a missing goal", (r) => ({ ...r, goal: undefined })],
    ["a goal that repeats the lead-in", (r) => ({ ...r, goal: "After this lesson you can pass." })],
    ["a missing picture task", (r) => ({ ...r, pictureTask: undefined })],
    ["a missing icon", (r) => ({ ...r, icon: undefined })],
    ["an unknown icon", (r) => ({ ...r, icon: "hearts" })],
    ["a long term meaning", (r) => ({ ...r, terms: [{ term: "x", meaning: "one two three four five six seven eight nine ten eleven twelve" }] })],
    ["empty terms", (r) => ({ ...r, terms: [] })],
    ["bad track", (r) => ({ ...r, track: "advanced" })],
    ["correctOptionId not in options", (r) => ({ ...r, checks: [{ ...r.checks[0], correctOptionId: "z" }] })],
    ["a note on the right answer", (r) => ({ ...r, checks: [{ ...r.checks[0], optionNotes: { a: "A is right." } }] })],
    ["a note on an unknown option", (r) => ({ ...r, checks: [{ ...r.checks[0], optionNotes: { z: "Z is not here." } }] })],
    ["a two-sentence note", (r) => ({ ...r, checks: [{ ...r.checks[0], optionNotes: { b: "B is weaker. It waits too long." } }] })],
    ["a note without an end mark", (r) => ({ ...r, checks: [{ ...r.checks[0], optionNotes: { b: "B is weaker" } }] })],
    ["a note over the word limit", (r) => ({ ...r, checks: [{ ...r.checks[0], optionNotes: { b: Array.from({ length: LESSON_LIMITS.sentenceWords + 1 }, () => "word").join(" ") + "." } }] })],
    ["a note that is not text", (r) => ({ ...r, checks: [{ ...r.checks[0], optionNotes: { b: 3 } }] })],
    ["a note with an unknown placeholder", (r) => ({ ...r, checks: [{ ...r.checks[0], optionNotes: { b: "B needs {{notARule}} gold." } }] })],
    ["empty optionNotes", (r) => ({ ...r, checks: [{ ...r.checks[0], optionNotes: {} }] })],
    [
      "duplicate option ids",
      (r) => ({ ...r, checks: [{ ...r.checks[0], options: [{ id: "a", text: "A" }, { id: "a", text: "B" }] }] }),
    ],
    ["fewer than 2 options", (r) => ({ ...r, checks: [{ ...r.checks[0], options: [{ id: "a", text: "A" }] }] })],
    ["unknown placeholder", (r) => ({ ...r, sections: [{ heading: "Bad", lines: ["{{notARule}}"] }, r.sections[1]] })],
    ["missing checks", (r) => ({ ...r, checks: undefined })],
    ["no questions", (r) => ({ ...r, checks: [] })],
    ["five questions", (r) => ({ ...r, checks: Array.from({ length: 5 }, () => r.checks[0]) })],
    ["the old single check", (r) => ({ ...r, checks: undefined, check: r.checks[0] })],
    ["an outside seeAlso link", (r) => ({ ...r, seeAlso: { label: "Elsewhere", href: "https://example.com" } })],
    ["a protocol-relative seeAlso link", (r) => ({ ...r, seeAlso: { label: "Elsewhere", href: "//example.com" } })],
    ["a seeAlso link without a label", (r) => ({ ...r, seeAlso: { href: "/boards" } })],
    ["a one-line recap", (r) => ({ ...r, recap: ["Only one takeaway."] })],
    ["a four-line recap", (r) => ({ ...r, recap: ["One.", "Two.", "Three.", "Four."] })],
    ["a recap line over the word limit", (r) => ({ ...r, recap: [Array.from({ length: LESSON_LIMITS.recapWords + 1 }, () => "word").join(" "), "Two."] })],
    ["an empty recap line", (r) => ({ ...r, recap: ["One.", " "] })],
    ["a recap that is not a list", (r) => ({ ...r, recap: "One takeaway." })],
  ];

  for (const [name, breakIt] of broken) {
    it(`rejects a lesson with ${name}, naming the lesson id`, () => {
      expect(() => validateLesson(breakIt(validRawLesson()), rules)).toThrow(/sample/);
    });
  }

  it("accepts a recap of two takeaways and fills its placeholders", () => {
    const lesson = validateLesson({ ...validRawLesson(), recap: ["You start on {{startingHealth}} health.", "Two."] }, rules);
    expect(lesson.recap).toEqual([`You start on ${rules.startingHealth} health.`, "Two."]);
  });

  it("accepts an internal seeAlso link", () => {
    const lesson = validateLesson({ ...validRawLesson(), seeAlso: { label: "See the boards", href: "/boards" } }, rules);
    expect(lesson.seeAlso).toEqual({ label: "See the boards", href: "/boards" });
  });

  it("accepts eight sections of four lines in next-steps, but not in quick-start", () => {
    const deep = { heading: "Deep part", lines: ["a", "b", "c", "d"] };
    const raw = { ...validRawLesson(), track: "next-steps", sections: Array.from({ length: 8 }, () => deep) };
    expect(validateLesson(raw, rules).sections).toHaveLength(8);
    expect(() => validateLesson({ ...raw, track: "quick-start" }, rules)).toThrow(/sample/);
  });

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

describe("What you learned (recap)", () => {
  const all = [...getLessons("quick-start"), ...getLessons("next-steps"), ...getLessons("decisions")];
  const norm = (text: string) => text.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();

  it("gives every lesson 2 to 3 takeaways within the word limit", () => {
    expect(all).toHaveLength(29);
    for (const lesson of all) {
      expect(lesson.recap, lesson.id).toBeDefined();
      expect(lesson.recap!.length, lesson.id).toBeGreaterThanOrEqual(LESSON_LIMITS.recapItems.min);
      expect(lesson.recap!.length, lesson.id).toBeLessThanOrEqual(LESSON_LIMITS.recapItems.max);
      for (const line of lesson.recap!) expect(line.trim().split(/\s+/).length, `${lesson.id}: ${line}`).toBeLessThanOrEqual(LESSON_LIMITS.recapWords);
    }
  });

  it("types no game numbers: every number comes from a {{placeholder}} (N-cost, N-star, level N and stage N are names)", () => {
    for (const raw of rawLessons as Array<{ id: string; recap?: string[] }>) {
      for (const line of raw.recap ?? []) {
        const left = line
          .replace(/\{\{[^}]*\}\}/g, "")
          .replace(/\b\d-(cost|stars?)\b/g, "")
          .replace(/\b(level|stage) \d+\b/gi, "");
        expect(left, `${raw.id}: ${line}`).not.toMatch(/\d/);
      }
    }
  });

  it("repeats no heading, card opening or closing line, tip or mistake word for word", () => {
    for (const lesson of all) {
      const taken = [
        ...lesson.sections.flatMap((s) => [s.heading, s.lines[0], s.lines[s.lines.length - 1]]),
        ...lesson.inGame,
        ...(lesson.mistake ? lesson.mistake.split(/(?<=[.?!])\s+/) : []),
      ].map(norm);
      for (const line of lesson.recap ?? []) {
        expect(taken, `${lesson.id}: ${line}`).not.toContain(norm(line));
      }
    }
  });
});

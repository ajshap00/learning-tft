import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Units are named by cost ("a 3-cost unit"); gold is for prices and totals
// (docs/lesson-content.md). This keeps "3 gold unit" wording from coming back.
const ROOT = path.resolve(__dirname, "..");
const files = [
  ...["quick-start", "next-steps", "decisions"].flatMap((track) =>
    readdirSync(path.join(ROOT, "content/lessons", track)).map((f) => `content/lessons/${track}/${f}`),
  ),
  // Quiz banks, the final quiz banks in content/quizzes/final included.
  ...readdirSync(path.join(ROOT, "content/quizzes"), { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".json"))
    .map((f) => `content/quizzes/${f.split(path.sep).join("/")}`),
  "content/glossary.json",
  "data/levelling.json",
  "content/grading/index.ts",
  "lib/rating/describe.ts",
  "lib/rating/notes.ts",
  "lib/rating/summary.ts",
];
const GOLD_UNIT = /(\d|\}\})[ -]gold units?\b/i;

describe("unit cost wording", () => {
  it("finds the content files", () => {
    expect(files.length).toBeGreaterThan(20);
  });

  for (const file of files) {
    it(`${file} names units by cost, not "N gold unit"`, () => {
      const text = readFileSync(path.join(ROOT, file), "utf8");
      expect(text.match(GOLD_UNIT)?.[0] ?? null).toBeNull();
    });
  }

  it("the pattern catches the old wording", () => {
    expect(GOLD_UNIT.test("look for 4 gold units")).toBe(true);
    expect(GOLD_UNIT.test("a 3-gold unit")).toBe(true);
    expect(GOLD_UNIT.test("a 3-cost unit costs 3 gold")).toBe(false);
  });
});

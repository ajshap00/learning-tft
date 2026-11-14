import { describe, expect, it } from "vitest";
import { TRACK_IDS, getLessons } from "@/lib/lessons";
import { cardStatus, ideaCardItems, markTerms, stepCard } from "@/lib/lessons/idea-cards";

const sections = [{ heading: "The goal" }, { heading: "How fights work" }, { heading: "Your health" }];

describe("ideaCardItems", () => {
  it("numbers every section in order and ends with New words when the lesson has terms", () => {
    expect(ideaCardItems(sections, 2)).toEqual([
      { kind: "card", number: 1, heading: "The goal" },
      { kind: "card", number: 2, heading: "How fights work" },
      { kind: "card", number: 3, heading: "Your health" },
      { kind: "words", heading: "New words" },
    ]);
  });

  it("leaves out New words when the lesson has none", () => {
    expect(ideaCardItems(sections, 0).map((item) => item.kind)).toEqual(["card", "card", "card"]);
    expect(ideaCardItems(sections).at(-1)).toEqual({ kind: "card", number: 3, heading: "Your health" });
  });

  it("gives every lesson one entry per section (plus New words), so no card text is lost", () => {
    for (const track of TRACK_IDS) {
      for (const lesson of getLessons(track)) {
        const items = ideaCardItems(lesson.sections, lesson.terms?.length ?? 0);
        expect(items.filter((item) => item.kind === "card").map((item) => item.heading)).toEqual(
          lesson.sections.map((section) => section.heading),
        );
        expect(items.some((item) => item.kind === "words")).toBe(Boolean(lesson.terms?.length));
      }
    }
  });
});

describe("stepCard", () => {
  it("moves one card at a time and stops at both ends", () => {
    expect(stepCard(0, 1, 4)).toBe(1);
    expect(stepCard(3, 1, 4)).toBe(3);
    expect(stepCard(2, -1, 4)).toBe(1);
    expect(stepCard(0, -1, 4)).toBe(0);
    expect(stepCard(0, 1, 1)).toBe(0);
  });
});

describe("cardStatus", () => {
  it("says which card is open, counting cards only", () => {
    const items = ideaCardItems(sections, 2);
    expect(cardStatus(items, 1)).toBe("Card 2 of 3: How fights work");
    expect(cardStatus(items, 3)).toBe("New words");
    expect(cardStatus(items, 9)).toBe("");
  });
});

describe("markTerms", () => {
  it("marks each term once, at its first appearance, with plurals, and keeps every word", () => {
    const text = "Each round, your units fight. A unit with items is a carry; the round ends.";
    const runs = markTerms(text, ["unit", "round"]);
    expect(runs.map((r) => r.text).join("")).toBe(text);
    expect(runs.filter((r) => r.term)).toEqual([
      { text: "round", term: "round" },
      { text: "units", term: "unit" },
    ]);
  });

  it("prefers the longer term and matches whole words only", () => {
    const runs = markTerms("Your main tank stands in front; a tank-less board is a tankard.", ["tank", "main tank"]);
    expect(runs.filter((r) => r.term).map((r) => r.term)).toEqual(["main tank", "tank"]);
    expect(markTerms("tankard", ["tank"])).toEqual([{ text: "tankard" }]);
  });

  it("returns the text whole when there are no terms", () => {
    expect(markTerms("Plain words.", [])).toEqual([{ text: "Plain words." }]);
  });
});

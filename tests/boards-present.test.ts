import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { partsText, splitCondition } from "@/lib/boards/present";

describe("splitCondition", () => {
  it("splits at the first colon and keeps the words", () => {
    const s = splitCondition({ text: "You have a Recurve Bow: Draven's two main items need it." });
    expect(s).not.toBeNull();
    expect(partsText(s!.lead)).toBe("You have a Recurve Bow:");
    expect(partsText(s!.rest)).toBe(" Draven's two main items need it.");
  });

  it("keeps glossary terms whole", () => {
    const parts = ["You are ", { term: "win streak", text: "win streaking" }, " with health to spare: level first."];
    const s = splitCondition({ text: partsText(parts), parts })!;
    expect(s.lead[1]).toEqual({ term: "win streak", text: "win streaking" });
    expect(partsText(s.rest)).toBe(" level first.");
  });

  it("gives null with no separator", () => {
    expect(splitCondition({ text: "Nothing to split here." })).toBeNull();
    expect(splitCondition({ text: "Ends with a colon:" })).toBeNull();
  });

  it("rejoins to the exact words on every saved board", () => {
    const data = getRecommendedBoards();
    if (!data) return;
    for (const board of data.boards) {
      for (const line of [...board.when.play, ...board.when.skip]) {
        const s = splitCondition(line);
        if (s) expect(partsText([...s.lead, ...s.rest])).toBe(line.text);
      }
    }
  });
});

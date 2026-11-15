import { describe, expect, it } from "vitest";
import { currentSetNumber } from "@/lib/sets";
import { getSetNotes, validateSetNotes } from "@/lib/sets/set-notes";

const good = {
  title: "A twist",
  source: "League wiki, read 2026-11-12",
  _verified: { patch: "18.1", checkedOn: "2026-11-12", scope: "patch" },
  paragraphs: ["One fact.", "Another fact.", "A third fact."],
};

describe("set notes", () => {
  it("loads the current set's notes, if it has any, and they pass the checks", () => {
    const notes = getSetNotes(currentSetNumber());
    if (notes) {
      expect(notes.paragraphs.length).toBeGreaterThanOrEqual(1);
      expect(notes.patch).toMatch(/^\d+\.\d+$/);
    }
  });

  it("returns null for a set without a notes file", () => {
    expect(getSetNotes(9999)).toBeNull();
  });

  it("accepts good notes and reads the patch and day from _verified", () => {
    expect(validateSetNotes(good)).toMatchObject({ patch: "18.1", checkedOn: "2026-11-12" });
    const never = validateSetNotes({ ...good, _verified: { patch: null, checkedOn: null, scope: "unverified" } });
    expect(never).toMatchObject({ patch: null, checkedOn: null });
  });

  it("keeps unconfirmed facts apart and checks examples", () => {
    const notes = validateSetNotes({
      ...good,
      unconfirmed: { lastSeen: "18.1", paragraphs: ["An older fact."] },
      examples: [{ name: "A thing", imageUrl: "https://ddragon.leagueoflegends.com/cdn/1/img/a.png", text: "Does a thing." }],
    });
    expect(notes.unconfirmed).toEqual({ lastSeen: "18.1", paragraphs: ["An older fact."] });
    expect(notes.examples).toHaveLength(1);
    expect(validateSetNotes(good)).toMatchObject({ unconfirmed: null, examples: [] });
    expect(() => validateSetNotes({ ...good, unconfirmed: { paragraphs: ["x."] } })).toThrow(/lastSeen/);
    expect(() => validateSetNotes({ ...good, examples: [{ name: "x", imageUrl: "https://example.com/a.png", text: "y." }] })).toThrow(/Data Dragon/);
  });

  it("rejects missing fields, too few or too many paragraphs, long sentences, rank words and missing or bad _verified", () => {
    expect(() => validateSetNotes({ ...good, title: "" })).toThrow(/title/);
    expect(() => validateSetNotes({ ...good, paragraphs: [] })).toThrow(/paragraphs/);
    expect(() => validateSetNotes({ ...good, paragraphs: Array(7).fill("a.") })).toThrow(/paragraphs/);
    expect(() => validateSetNotes({ ...good, paragraphs: [...good.paragraphs, `${"word ".repeat(31)}end.`] })).toThrow(/30 words/);
    expect(() => validateSetNotes({ ...good, paragraphs: [...good.paragraphs, "Climb the ranked ladder."] })).toThrow(/rank/);
    expect(() => validateSetNotes({ ...good, _verified: undefined })).toThrow(/_verified/);
    expect(() => validateSetNotes({ ...good, _verified: { patch: "18.1", checkedOn: "yesterday", scope: "patch" } })).toThrow(/date/);
  });
});

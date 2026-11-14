import { describe, expect, it } from "vitest";
import raw from "@/content/glossary.json";
import { getGlossary, glossaryAnchor, validateGlossary, type LessonRef } from "@/lib/glossary";
import { getLevelling, levelTimingPlaceholders, roundKey, validateLevelling } from "@/lib/levelling";
import { getLesson } from "@/lib/lessons";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";

const lessons: LessonRef[] = [{ id: "gold", track: "quick-start", title: "Save gold to earn interest" }];
const rules = { maxInterestGold: 50 };
const base = { groups: ["A", "B"], terms: [] as unknown[] };
const make = (terms: unknown[]) => validateGlossary({ ...base, terms }, lessons, rules);

describe("glossary loader", () => {
  it("groups the real glossary and keeps 55 to 85 words", () => {
    const glossary = getGlossary();
    expect(glossary.count).toBeGreaterThanOrEqual(55);
    expect(glossary.count).toBeLessThanOrEqual(85);
    expect(glossary.groups.map((g) => g.name)).toEqual(raw.groups);
    expect(glossary.groups.reduce((n, g) => n + g.entries.length, 0)).toBe(glossary.count);
  });

  it("resolves every placeholder, lesson link and see link in the real file", () => {
    const entries = getGlossary().groups.flatMap((g) => g.entries);
    const anchors = new Set(entries.map((e) => e.anchor));
    for (const e of entries) {
      expect(e.meaning).not.toMatch(/\{\{|\}\}/);
      for (const s of e.see) expect(anchors.has(s.anchor)).toBe(true);
      if (e.lesson) expect(e.lesson.href).toMatch(/^\/lessons\/(quick-start|next-steps|decisions)\/[a-z-]+$/);
    }
    const slow = entries.find((e) => e.term === "slow roll")!;
    expect(slow.meaning).toContain("above 50");
  });

  it("names no unit, trait or item from the current set", () => {
    const lookup = getSetLookup(currentSetNumber());
    if (!lookup) return;
    const catalog = getCatalog(lookup);
    const names = [...catalog.units, ...catalog.traits, ...catalog.recipes, ...catalog.components]
      .map((x) => x.name)
      .filter((name) => name.length > 3);
    const text = getGlossary()
      .groups.flatMap((g) => g.entries)
      .map((e) => `${e.term} ${e.alsoCalled.join(" ")} ${e.meaning}`)
      .join("\n");
    for (const name of names) {
      expect(new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text), name).toBe(false);
    }
  });

  it("builds anchors and links", () => {
    expect(glossaryAnchor("2-star and 3-star")).toBe("word-2-star-and-3-star");
    const g = make([
      { term: "interest", meaning: "Gold for saving, up to {{maxInterestGold}}.", group: "A", lessonId: "gold" },
      { term: "slow roll", meaning: "Rolling.", group: "B", see: ["interest"] },
    ]);
    expect(g.count).toBe(2);
    expect(g.groups[0].entries[0]).toMatchObject({
      meaning: "Gold for saving, up to 50.",
      lesson: { title: "Save gold to earn interest", href: "/lessons/quick-start/gold" },
    });
    expect(g.groups[1].entries[0].see).toEqual([{ term: "interest", anchor: "word-interest" }]);
  });

  it("rejects bad entries", () => {
    const ok = { term: "a", meaning: "M.", group: "A" };
    expect(() => make([ok, { ...ok }])).toThrow(/twice/);
    expect(() => make([ok, { term: "b", alsoCalled: ["A"], meaning: "M.", group: "A" }])).toThrow(/twice/);
    expect(() => make([{ ...ok, see: ["missing"] }])).toThrow(/not a term/);
    expect(() => make([{ ...ok, see: ["a"] }])).toThrow(/itself/);
    expect(() => make([{ ...ok, lessonId: "nope" }])).toThrow(/no lesson/);
    expect(() => make([{ ...ok, group: "C" }])).toThrow(/group/);
    expect(() => make([{ ...ok, meaning: "" }])).toThrow(/meaning/);
    expect(() => make([{ ...ok, meaning: "Uses {{unknownKey}}." }])).toThrow(/Unknown placeholder/);
    expect(() => make([{ ...ok, meaning: "Helps you climb." }])).toThrow(/rank/);
    expect(() => make([{ ...ok, meaning: "word ".repeat(41) }])).toThrow(/over/);
  });
});

describe("levelling loader", () => {
  it("loads the real file: levels 4 to 9, three reroll plans, a source note", () => {
    const l = getLevelling();
    expect(l.normal.map((r) => r.level)).toEqual([4, 5, 6, 7, 8, 9]);
    expect(l.reroll.map((r) => r.cost)).toEqual([1, 2, 3]);
    expect(l.source).toMatch(/rule of thumb/i);
  });

  it("gives lessons the table's mixed-results timings, so both say the same", () => {
    const l = getLevelling();
    const at = levelTimingPlaceholders(l);
    for (const row of l.normal) expect(at[`level${row.level}Round`]).toBe(row.mixed);
    const tips = getLesson("quick-start", "level-or-reroll")!.inGame.join(" ");
    for (const level of [6, 7, 8]) expect(tips).toContain(`level ${level} around ${at[`level${level}Round`]}`);
  });

  it("reads stage-rounds", () => {
    expect(roundKey("3-2")).toBe(32);
    expect(roundKey("2-5 or 3-1")).toBe(25);
    expect(() => roundKey("three")).toThrow();
  });

  it("rejects rows out of order or with bad rounds", () => {
    const row = (level: number, cell: string) => ({ level, winning: cell, mixed: cell, losing: cell });
    const file = (normal: unknown[]) => ({ source: "s", pageNote: "n", normal, reroll: [] });
    expect(() => validateLevelling(file([row(4, "2-1"), row(5, "2-5")]))).not.toThrow();
    expect(() => validateLevelling(file([row(4, "3-1"), row(5, "2-5")]))).toThrow(/before/);
    expect(() => validateLevelling(file([row(4, "2-1"), row(6, "3-2")]))).toThrow(/follow/);
    expect(() => validateLevelling(file([row(4, "2-x")]))).toThrow(/stage-round/);
    expect(() => validateLevelling(file([row(4, "3-1 or 2-5")]))).toThrow(/backwards/);
    expect(() => validateLevelling({ pageNote: "n", normal: [row(4, "2-1")], reroll: [] })).toThrow(/source/);
    // A reroll row's rollAt is a round its own line names.
    const reroll = (rollAt: string) => ({ source: "s", pageNote: "n", normal: [row(4, "2-1")], reroll: [{ cost: 1, stayAt: 5, when: "Reach level 5 around 3-1.", rollAt }] });
    expect(validateLevelling(reroll("3-1")).reroll[0].rollAt).toBe("3-1");
    expect(() => validateLevelling(reroll("3-2"))).toThrow(/rollAt/);
  });
});

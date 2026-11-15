import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { getGlossary, type Glossary } from "@/lib/glossary";
import { getLessons, lessonLink } from "@/lib/lessons";
import { currentSetNumber, getSetLookup, loadSetFile } from "@/lib/sets";
import { toCheatSheet } from "@/lib/sets/cheat-sheet";
import type { SetDetails } from "@/lib/sets/lookup";
import { buildSearchIndex } from "@/lib/search/build";
import { lessonForWord, lessonTermIndex, termKey, withLessonLinks } from "@/lib/search/lesson-links";
import { editDistance, entryAnchor, iconUrl, normalize, prepare, search, shortLine, toPayload, type SearchEntry } from "@/lib/search/match";
import { cheatSheetReference, setAugments } from "@/lib/search/server";

const entry = (c: SearchEntry["c"], name: string, more: Partial<SearchEntry> = {}): SearchEntry => ({ c, id: name, name, meta: "", ...more });

const fixture = prepare([
  entry("item", "Hunter's Longblade", { tags: ["Bent Stick", "Big Rod"], text: "Attacks grant stacking attack speed." }),
  entry("item", "Practice Mitts", { text: "+20% critical strike chance" }),
  entry("item", "Robber's Mitts", { tags: ["Practice Mitts", "Practice Mitts"] }),
  entry("unit", "Ombrix", { tags: ["Spellweaver", "Reader"], text: "Spellweaver · Reader", meta: "4-cost" }),
  entry("unit", "Ka'Zo", { tags: ["Duelist"] }),
  entry("trait", "Spellweaver", { meta: "2 · 4 · 6" }),
  entry("augment", "Mystery Box", { text: "Your items are randomized each round." }),
  entry("term", "rolling down", { also: ["roll down", "rolldown"], text: "Spending a big pile of gold on rerolls at once." }),
  entry("term", "econ", { also: ["economy"] }),
  entry("term", "Pokémon-style café", {}),
]);
const names = (q: string, filter: Parameters<typeof search>[2] = "all") => search(fixture, q, filter).hits.map((h) => h.name);

describe("search matching", () => {
  it("normalizes case, accents, apostrophes and punctuation", () => {
    
    expect(normalize("  Hunter's  Long-blade ")).toBe("hunters long blade");
    expect(normalize("Ka'Zo")).toBe("kazo");
    expect(normalize("Café")).toBe("cafe");
  });

  it("matches a prefix, a word inside a name and a part of a word", () => {
    expect(names("long")).toEqual(["Hunter's Longblade"]);
    expect(names("mitt").sort()).toEqual(["Practice Mitts", "Robber's Mitts"]);
    expect(names("blade")).toEqual(["Hunter's Longblade"]);
    expect(names("KAZO")).toEqual(["Ka'Zo"]);
    expect(names("cafe")).toEqual(["Pokémon-style café"]);
  });

  it("puts the name ahead of other names, tags and the short line", () => {
    // "Spellweaver" is a trait name and a tag on Unit A.
    expect(names("spellweaver")).toEqual(["Spellweaver", "Ombrix"]);
    expect(names("rolldown")).toEqual(["rolling down"]);
    // A word only in the short line still finds the entry.
    expect(names("randomized")).toEqual(["Mystery Box"]);
  });

  it("combines the filter with the query and counts every category", () => {
    const result = search(fixture, "spellweaver", "unit");
    expect(result.hits.map((h) => h.name)).toEqual(["Ombrix"]);
    expect(result.counts).toMatchObject({ unit: 1, trait: 1, item: 0 });
  });

  it("lists a whole category for an empty query, and nothing for All", () => {
    expect(names("", "term")).toEqual(["rolling down", "econ", "Pokémon-style café"]);
    expect(names("")).toEqual([]);
    expect(names("   ", "augment")).toEqual(["Mystery Box"]);
  });

  it("tolerates one typo only when nothing matches directly", () => {
    const typo = search(fixture, "lngblade", "all");
    expect(typo.fuzzy).toBe(true);
    expect(typo.hits.map((h) => h.name)).toEqual(["Hunter's Longblade"]);
    expect(search(fixture, "mits", "all").hits.map((h) => h.name).sort()).toEqual(["Practice Mitts", "Robber's Mitts"]);
    expect(names("ombrx")).toEqual(["Ombrix"]);
    // Queries under 4 letters never go fuzzy.
    expect(names("omx")).toEqual([]);
    expect(names("zzzzzz")).toEqual([]);
  });

  it("measures edit distance with an early stop", () => {
    expect(editDistance("mitts", "mitts")).toBe(0);
    expect(editDistance("mitts", "mits")).toBe(1);
    expect(editDistance("mitts", "mi")).toBeGreaterThan(1);
  });
});

describe("index building", () => {
  it("cuts a short line at the first sentence", () => {
    expect(shortLine("Gain 2 gold. Then more.")).toBe("Gain 2 gold.");
    expect(shortLine("After 1.5 seconds, stun.\nSecond line")).toBe("After 1.5 seconds, stun.");
    expect(shortLine("")).toBeUndefined();
    expect(shortLine("word ".repeat(60), 20)).toMatch(/…$/);
  });

  it("indexes the real cheat sheet: every unit, trait and listed item, with anchors", () => {
    const setNumber = currentSetNumber();
    const lookup = getSetLookup(setNumber);
    if (!lookup) return;
    const sheet = toCheatSheet(lookup);
    if (!sheet) return;
    const { search: payload } = cheatSheetReference(setNumber, lookup, sheet, getGlossary());
    const index = payload.entries;
    const by = (c: SearchEntry["c"]) => index.filter((e) => e.c === c);
    expect(by("unit")).toHaveLength(sheet.units.length);
    expect(by("trait")).toHaveLength(sheet.traits.length);
    const itemIds = new Set([...sheet.components, ...sheet.recipes, ...sheet.radiants, ...sheet.artifacts].map((i) => i.id));
    expect(by("item")).toHaveLength(itemIds.size);
    expect(by("term")).toHaveLength(getGlossary().count);
    for (const e of index) {
      expect(e.name.trim()).not.toBe("");
      if (e.c !== "augment") expect(entryAnchor(e)).toMatch(/^(unit|trait|item|word)-/);
      // Text is plain: no markup, icon codes or template variables left over.
      if (e.text) expect(e.text).not.toMatch(/[<>@]|%i:/);
      const url = iconUrl(e.icon?.url ?? null, payload.imageBase);
      if (url) expect(url).toMatch(/^(\/|https:\/\/)/);
    }
    // One entry per id within a category.
    for (const c of ["unit", "item", "trait", "augment", "term"] as const) {
      expect(new Set(by(c).map((e) => e.id)).size).toBe(by(c).length);
    }
    const json = JSON.stringify(payload);
    console.info(`search index: ${index.length} entries, ${json.length} bytes, ${gzipSync(json).length} gzipped`);
  });

  it("keeps only the set's augment pool, one per name, never the examples' avoid list", () => {
    const setNumber = currentSetNumber();
    const lookup = getSetLookup(setNumber);
    if (!lookup) return;
    const pool = new Set(loadSetFile<SetDetails>("set-details.json", setNumber).augmentPool?.ids ?? []);
    const avoid = new Set(loadSetFile<{ avoid?: string[] }>("augment-examples.json", setNumber).avoid ?? []);
    const augments = setAugments(setNumber, lookup);
    expect(augments.length).toBeGreaterThan(0);
    expect(new Set(augments.map((a) => a.name)).size).toBe(augments.length);
    for (const a of augments) {
      expect(pool.has(a.id), a.id).toBe(true);
      expect(avoid.has(a.id), a.id).toBe(false);
      expect(a.description).toBeTruthy();
    }
  });

  it("shortens picture urls to the shared folder and back", () => {
    const entries: SearchEntry[] = [
      entry("item", "A", { icon: { kind: "item", url: "https://img.example/cdn/1/img/tft-item/a.png" } }),
      entry("item", "B", { icon: { kind: "item", url: "https://img.example/cdn/1/img/tft-item/b.png" } }),
      entry("unit", "C", { icon: { kind: "unit", url: "/sets/18/units/c.png", cost: 1 } }),
    ];
    const payload = toPayload(entries);
    expect(payload.imageBase).toBe("https://img.example/cdn/1/img/");
    expect(payload.entries[0].icon?.url).toBe("~tft-item/a.png");
    expect(payload.entries.map((e) => iconUrl(e.icon?.url ?? null, payload.imageBase))).toEqual(entries.map((e) => e.icon?.url));
  });

  it("builds without set data (words only)", () => {
    const index = buildSearchIndex({ sheet: null, augments: [], glossary: getGlossary() });
    expect(index.every((e) => e.c === "term")).toBe(true);
  });
});

describe("lesson links from the lessons' taught words", () => {
  const lessons = [
    { title: "Gold", href: "/lessons/a/gold", terms: [{ term: "interest" }, { term: "streak" }] },
    { title: "Shop", href: "/lessons/a/shop", terms: [{ term: "2-star, 3-star" }, { term: "item parts" }] },
    { title: "Later", href: "/lessons/b/later", terms: [{ term: "interest" }, { term: "win streak" }] },
  ];
  const glossary: Glossary = {
    count: 4,
    groups: [
      {
        name: "A",
        entries: [
          { term: "interest", anchor: "word-interest", alsoCalled: [], example: null, meaning: "m", group: "A", lesson: null, see: [] },
          { term: "3-star", anchor: "word-3-star", alsoCalled: [], example: null, meaning: "m", group: "A", lesson: null, see: [] },
          { term: "component", anchor: "word-component", alsoCalled: ["item part"], example: null, meaning: "m", group: "A", lesson: null, see: [] },
          { term: "streak", anchor: "word-streak", alsoCalled: [], example: null, meaning: "m", group: "A", lesson: { title: "Own", href: "/own" }, see: [] },
        ],
      },
    ],
  };

  it("keys words without plurals, case or punctuation", () => {
    expect(termKey("Item Parts")).toBe(termKey("item part"));
    expect(termKey("2-star")).toBe("2 star");
  });

  it("takes the first lesson in course order and splits listed terms", () => {
    const index = lessonTermIndex(lessons);
    expect(index.get(termKey("interest"))?.title).toBe("Gold");
    expect(index.get(termKey("3-star"))?.title).toBe("Shop");
  });

  it("fills only words without a lesson; a word's own lesson wins", () => {
    const { glossary: linked, derived } = withLessonLinks(glossary, lessonTermIndex(lessons));
    const lesson = (term: string) => linked.groups[0].entries.find((e) => e.term === term)?.lesson?.title;
    expect(lesson("interest")).toBe("Gold");
    expect(lesson("3-star")).toBe("Shop");
    expect(lesson("component")).toBe("Shop");
    expect(lesson("streak")).toBe("Own");
    expect(derived).toBe(3);
  });

  it("finds a topic's lesson through the glossary, then the taught words", () => {
    const index = lessonTermIndex(lessons);
    expect(lessonForWord("streak", glossary, index)?.title).toBe("Own");
    expect(lessonForWord("win streak", glossary, index)?.title).toBe("Later");
    expect(lessonForWord("nothing", glossary, index)).toBeNull();
  });

  it("links real words only to real lessons, and keeps every hand-set lesson", () => {
    const base = getGlossary();
    const { glossary: linked } = cheatSheetReference(currentSetNumber(), null, null, base);
    const before = base.groups.flatMap((g) => g.entries);
    const after = linked.groups.flatMap((g) => g.entries);
    const hrefs = new Set(
      (["quick-start", "next-steps", "decisions"] as const).flatMap((t) => getLessons(t).map((l) => lessonLink(l.id)?.href)),
    );
    after.forEach((word, i) => {
      if (before[i].lesson) expect(word.lesson).toEqual(before[i].lesson);
      if (word.lesson) expect(hrefs.has(word.lesson.href)).toBe(true);
    });
  });
});

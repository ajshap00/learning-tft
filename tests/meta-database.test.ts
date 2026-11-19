import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BOARD_CONSENSUS, BOARD_STRENGTH } from "@/config/boards";
import { assessmentOf, consensus, emblemNeed, normalShare, sitesDiffer, weightedSpread, type CompRecord, type MetaComp, type MetaCompsFile } from "@/lib/boards/consensus";
import { boardUnits, clearPicks, facetOptions, filtersFromQuery, matches, NO_FILTERS, queryOf, suggest, suggestionPool, suggestionRank, type MasterRecord, type UnitFace } from "@/lib/boards/filters";
import { carriesFit, matchComps, overlap, styleFit } from "../scripts/lib/comp-match.mjs";
import { boardStatsFromComp, listedOn, playedComps, promotedGuides } from "../scripts/lib/meta-comps.mjs";
import { readMetaTftPagePaste, readMobalyticsPaste, readTacticsTagsPaste, namesInTitle } from "../scripts/lib/sources/pasted.mjs";
import { makeResolver, styleOfLevelling } from "../scripts/lib/sources/record.mjs";
import { SOURCE_READERS } from "../scripts/lib/sources/index.mjs";

/* ---------- made-up catalogue ---------- */

const UNITS: Record<string, { key: string; cost: number; melee: boolean; tank?: boolean; traits?: string[] }> = {
  Draven: { key: "Draven", cost: 4, melee: false, traits: ["Inferno"] },
  Ezreal: { key: "Ezreal", cost: 3, melee: false, traits: ["Elderwood"] },
  Dragon: { key: "Dragon", cost: 5, melee: false, traits: ["Riftbeast"] },
  Maokai: { key: "Maokai", cost: 3, melee: true, tank: true, traits: ["Elderwood"] },
  Kennen: { key: "Kennen", cost: 2, melee: true, traits: ["Elderwood"] },
  Ivern: { key: "Ivern", cost: 3, melee: false, traits: ["Elderwood"] },
  Taric: { key: "Taric", cost: 4, melee: true, tank: true, traits: ["Vanguard"] },
  Amumu: { key: "Amumu", cost: 2, melee: true, tank: true, traits: ["Inferno"] },
  Gnar: { key: "Gnar", cost: 1, melee: true, traits: ["Elderwood"] },
  Alistar: { key: "Alistar", cost: 1, melee: true, tank: true, traits: ["Elderwood"] },
  Sentinel: { key: "Sentinel", cost: 2, melee: true, tank: true, traits: ["Vanguard"] },
  Alune: { key: "Alune", cost: 5, melee: false, traits: ["Lunar"] },
  Morgana: { key: "Morgana", cost: 4, melee: false, traits: ["Vanguard"] },
  Lillia: { key: "Lillia", cost: 3, melee: false, traits: ["Lunar"] },
  Diana: { key: "Diana", cost: 2, melee: true, traits: ["Lunar"] },
  Fiddle: { key: "Fiddle", cost: 2, melee: false, traits: ["Lunar"] },
  Elise: { key: "Elise", cost: 2, melee: false, traits: ["Coven"] },
  Cassio: { key: "Cassio", cost: 3, melee: false, traits: ["Coven"] },
  LuxA: { key: "Lux", cost: 4, melee: false, traits: ["Lunar"] },
  LuxB: { key: "Lux", cost: 4, melee: false, traits: ["Elderwood"] },
};
const catalog = { unit: (id: string) => UNITS[id] };
const readers = {
  guideA: { site: "Guide A", kind: "guide" },
  guideB: { site: "Guide B", kind: "guide" },
  stats: { site: "Stats", kind: "stats" },
  statsB: { site: "Stats B", kind: "stats" },
  note: { site: "Stats", kind: "annotation" },
  tags: { site: "Stats B", kind: "annotation" },
};

type Rec = Parameters<typeof matchComps>[0][number];
let seq = 0;
function rec(source: string, carry: string, units: string[], style: string | null, extra: Partial<Rec> = {}): Rec {
  return {
    source,
    sourceId: `${source}-${seq++}`,
    order: seq,
    listed: true,
    carry,
    units: units.map((unit) => ({ unit, items: [] })),
    style: styleOfLevelling(style),
    difficulty: null,
    emblems: [],
    ...extra,
  } as Rec;
}

const INFERNO = ["Draven", "Dragon", "Maokai", "Kennen", "Ivern", "Taric", "Amumu", "Sentinel"];
const ELDERWOOD = ["Draven", "Ezreal", "Maokai", "Kennen", "Gnar", "Ivern", "Taric", "Amumu", "Alistar"];
const ALUNE_9 = ["Alune", "LuxA", "Taric", "Lillia", "Morgana", "Sentinel", "Diana", "Fiddle"];
const MORGANA_9 = ["Morgana", "Alune", "Sentinel", "Dragon", "Taric", "Cassio", "Diana", "Elise"];
const ELISE_6 = ["Elise", "Morgana", "Cassio", "Sentinel", "Alune", "Dragon", "Taric", "Diana"];

/* ---------- source readers ---------- */

describe("source readers", () => {
  const resolver = () =>
    makeResolver({
      units: [
        { id: "Draven", name: "Draven" },
        { id: "Dragon", name: "Dragon" },
        { id: "Maokai", name: "Maokai" },
        { id: "Taric", name: "Taric" },
        { id: "LuxA", name: "Lux (Lunar)" },
        { id: "Morgana", name: "Morgana" },
        { id: "Sentinel", name: "Sentinel" },
      ],
      items: [
        { id: "OLD_Rageblade", name: "Guinsoo's Rageblade" },
        { id: "NEW_Rageblade", name: "Guinsoo's Rageblade" },
        { id: "Emblem_Vanguard", name: "Vanguard Emblem" },
        { id: "Warmog", name: "Warmog's Armor" },
        { id: "Gargoyle", name: "Gargoyle Stoneplate" },
      ],
      traits: [{ id: "T_Vanguard", name: "Vanguard" }],
      aliases: { units: { "The Elder Dragon": "Dragon" } },
      preferItems: new Set(["NEW_Rageblade"]),
    });

  it("every reader has an id, a site, a kind and a way in, and pasted ones name their file", () => {
    for (const r of SOURCE_READERS) {
      expect(["stats", "guide", "annotation"]).toContain(r.kind);
      expect(["fetched", "pasted"]).toContain(r.how);
      if (r.how === "pasted") expect(r.paste).toMatch(/-$/);
    }
    expect(new Set(SOURCE_READERS.map((r) => r.id)).size).toBe(SOURCE_READERS.length);
  });

  it("reads Mobalytics rows: skips the tier letter and other patches, guesses the carry and reports unknown names", () => {
    const r = resolver();
    const text = [
      "# comment",
      "Their Name | 18.6 | Fast 9 | Hard | s | Maokai[warmogs-armor, gargoyle-stoneplate]; Draven[guinsoos-rageblade, warmogs-armor, made-up-item]; The Elder Dragon; Nobody",
      "Old Row | 18.5 | Fast 8 | Easy | a | Draven[guinsoos-rageblade]",
      "too | few",
    ].join("\n");
    const out = readMobalyticsPaste(text, { resolver: r, patch: "18.6", isTank: (id: string) => id === "Maokai", file: "m.txt" });
    expect(out.records).toHaveLength(1);
    const row = out.records[0];
    // The tank with two items is passed over; the first non-tank with two or more items is the carry, marked as guessed.
    expect(row).toMatchObject({ carry: "Draven", carryInferred: true, difficulty: "HARD", style: { kind: "fast-level", level: 9 } });
    // The site's comp name is never kept.
    expect(row).not.toHaveProperty("originalName");
    expect(row.units.map((u: { unit: string }) => u.unit)).toEqual(["Maokai", "Draven", "Dragon"]);
    // Two items share a name: the one the fetched sites use wins.
    expect(row.units[1].items).toEqual(["NEW_Rageblade", "Warmog"]);
    expect(JSON.stringify(row)).not.toMatch(/"s"|tier/);
    expect([...out.unresolved, ...r.unresolved].join(";")).toMatch(/patch 18\.5.*not six cells|not six cells/);
    expect([...r.unresolved]).toEqual(expect.arrayContaining(['item "made-up-item"', 'unit "Nobody"']));
  });

  it("reads Mobalytics' 'Level 7 Slow Roll' as a reroll at 7, and the stats sites' tags the same way", () => {
    expect(styleOfLevelling("Level 7 Slow Roll")).toEqual({ kind: "reroll", level: 7 });
    expect(styleOfLevelling("lvl 6")).toMatchObject({ kind: "reroll", level: 6 });
    expect(styleOfLevelling("Level 5 Reroll")).toMatchObject({ kind: "reroll", level: 5 });
    expect(styleOfLevelling("Fast Level 8+")).toMatchObject({ kind: "fast-level", level: 8 });
    expect(styleOfLevelling("Standard")).toBeNull();
  });

  it("reads the MetaTFT page paste's difficulty, emblem-required flag and emblem holder", () => {
    const text = ["## MetaTFT comps page", "## Per comp here: ...", "Name | Fast 8 | Medium | Vanguard Emblem required | Morgana (holds Vanguard Emblem), Sentinel, Taric", "## other section", "x | y | z | w | Draven"].join("\n");
    const out = readMetaTftPagePaste(text, { resolver: resolver() });
    expect(out.records).toHaveLength(1);
    expect(out.records[0]).toMatchObject({ carry: "Morgana", difficulty: "MEDIUM", emblems: [{ item: "Emblem_Vanguard", required: true }] });
    expect(out.records[0].units[0]).toEqual({ unit: "Morgana", items: ["Emblem_Vanguard"] });
  });

  it("reads tactics.tools tags: units from the comp name, only the dependency tags, as a partial record", () => {
    const text = ["## tactics.tools team compositions", "## name | style | dependency tags | other tags", "Vanguard Morgana & Sentinel | Fast Level 8 | Emblems Dependent, Items Dependent | High Win %", "Nobody Here | Fast Level 8 | Items Dependent | -"].join("\n");
    const out = readTacticsTagsPaste(text, { resolver: resolver() });
    expect(out.completeList).toBe(false);
    expect(out.records).toHaveLength(1);
    expect(out.records[0]).toMatchObject({ partial: true, carry: "Morgana", traits: ["T_Vanguard"], tags: { itemsDependent: true, emblemsDependent: true } });
    expect(JSON.stringify(out.records[0])).not.toMatch(/High Win/);
    expect(out.unresolved.join(";")).toMatch(/no unit name/);
    expect(namesInTitle("Riftbeast The Elder Dragon & Draven", resolver()).units).toEqual(["Dragon", "Draven"]);
  });
});

/* ---------- matching ---------- */

describe("matchComps", () => {
  it("keeps Elderwood and Inferno Draven apart (decided by units), each joined with its own counterpart", () => {
    const { comps } = matchComps(
      [rec("guideA", "Draven", INFERNO, "Fast 9"), rec("guideA", "Draven", ELDERWOOD, "Fast 9"), rec("stats", "Draven", INFERNO, "Fast 9"), rec("stats", "Draven", ELDERWOOD, "Fast 9")],
      catalog,
      readers,
    );
    expect(comps).toHaveLength(2);
    for (const c of comps) expect(c.sites.sort()).toEqual(["Guide A", "Stats"]);
    expect(comps.map((c: { core: string[] }) => c.core.includes("Dragon")).sort()).toEqual([false, true]);
  });

  it("keeps different Alune boards apart: a shared carry or unit is never enough, nor a contradicting style", () => {
    const { comps } = matchComps(
      [rec("guideA", "Alune", ALUNE_9, "Fast 9"), rec("stats", "Morgana", MORGANA_9, "Fast 9"), rec("statsB", "Elise", ELISE_6, "lvl 6")],
      catalog,
      readers,
    );
    expect(comps).toHaveLength(3);
    // Same units, fast 9 against reroll 6: never one comp.
    expect(styleFit(styleOfLevelling("Fast 9"), styleOfLevelling("lvl 6")).ok).toBe(false);
    expect(overlap(MORGANA_9, ELISE_6)).toBe(1);
  });

  it("never merges on a shared carry alone (low unit overlap)", () => {
    const { comps } = matchComps([rec("guideA", "Draven", INFERNO, "Fast 9"), rec("stats", "Draven", ["Draven", "Alune", "Lillia", "Diana", "Fiddle", "Elise"], "Fast 9")], catalog, readers);
    expect(comps).toHaveLength(2);
  });

  it("excuses a guessed carry, but two guesses must still each be on the other's board", () => {
    const a = { carryKey: "Ivern", keys: ALUNE_9, rec: { carryInferred: true } };
    const b = { carryKey: "Alune", keys: ALUNE_9.filter((u) => u !== "Ivern"), rec: {} };
    expect(carriesFit(a, b)).toBe(true);
    expect(carriesFit({ ...a, rec: {} }, b)).toBe(false);
    const { comps } = matchComps([rec("guideA", "Alune", ALUNE_9, "Fast 9"), rec("guideB", "Ivern", [...ALUNE_9.slice(0, 7), "Ivern"], "Fast 9", { carryInferred: true })], catalog, readers);
    expect(comps).toHaveLength(1);
    // The guessed carry does not vote.
    expect(comps[0].carry).toBe("Alune");
  });

  it("joins forms of one unit by name", () => {
    const { comps } = matchComps([rec("guideA", "LuxA", ["LuxA", "Lillia", "Diana", "Fiddle", "Taric"], "Fast 8"), rec("stats", "LuxB", ["LuxB", "Lillia", "Diana", "Fiddle", "Taric"], "Fast 8")], catalog, readers);
    expect(comps).toHaveLength(1);
  });

  it("keeps one site's twin clusters together, lets annotations attach without counting as a site, and drops a comp made only of them", () => {
    const { comps, unplaced } = matchComps(
      [
        rec("stats", "Elise", ELISE_6, "lvl 6", { stats: { games: 500, avgPlace: 5.6 } }),
        rec("stats", "Elise", ELISE_6, "lvl 6", { stats: { games: 50, avgPlace: 6.2 } }),
        rec("note", "Elise", ELISE_6, "lvl 6", { difficulty: "EASY" }),
        rec("note", "Draven", INFERNO, "Fast 9"),
      ],
      catalog,
      readers,
    );
    expect(comps).toHaveLength(1);
    expect(comps[0].records.filter((r: { source: string }) => r.source === "stats")).toHaveLength(2);
    expect(comps[0].sites).toEqual(["Stats"]);
    expect(unplaced.map((r: Rec) => r.carry)).toEqual(["Draven"]);
  });

  it("places a name-only row on a comp its own site lists, at its level, before trait counts and games", () => {
    const fast9 = rec("guideA", "Alune", ALUNE_9, "Fast 9");
    const morg8 = rec("statsB", "Morgana", MORGANA_9, "Fast 8", { stats: { games: 10, avgPlace: 4.4 } });
    const row = rec("tags", "Morgana", ["Morgana", "Sentinel"], "Fast Level 8", { partial: true, traits: ["Vanguard"] });
    const { comps } = matchComps([fast9, morg8, row], catalog, readers);
    const holder = comps.find((c: { records: { source: string }[] }) => c.records.some((r) => r.source === "tags"));
    expect(holder?.carry).toBe("Morgana");
  });

  it("never saves a site's list order (one site's follows its tier letters)", () => {
    const { comps } = matchComps([rec("guideA", "Draven", INFERNO, "Fast 9"), rec("stats", "Draven", INFERNO, "Fast 9")], catalog, readers);
    for (const r of comps[0].records) expect(r).not.toHaveProperty("order");
  });
});

/* ---------- consensus ---------- */

const SOURCES: MetaCompsFile["sources"] = [
  { id: "guideA", site: "Guide A", kind: "guide", how: "fetched", completeList: true, records: 0 },
  { id: "stats", site: "Stats", kind: "stats", how: "fetched", completeList: true, records: 0, totalGames: 1_000_000 },
  { id: "statsB", site: "Stats B", kind: "stats", how: "fetched", completeList: false, records: 0, totalGames: 100_000 },
  { id: "note", site: "Stats", kind: "annotation", how: "pasted", completeList: true, records: 0 },
];

function comp(id: string, opts: { stats?: [number, number, number, number][]; statsB?: [number, number, number, number]; guide?: boolean; records?: Partial<CompRecord>[] }): MetaComp {
  const records: CompRecord[] = [];
  const base = { listed: true, carry: "X", units: [], style: null, difficulty: null, emblems: [], matchedBy: "units" as const };
  if (opts.guide) records.push({ ...base, source: "guideA", sourceId: `${id}-g` });
  for (const [i, [games, avgPlace, winRate, top4Rate]] of (opts.stats ?? []).entries()) records.push({ ...base, source: "stats", sourceId: `${id}-s${i}`, stats: { games, avgPlace, winRate, top4Rate } });
  if (opts.statsB) {
    const [games, avgPlace, winRate, top4Rate] = opts.statsB;
    records.push({ ...base, source: "statsB", sourceId: `${id}-b`, stats: { games, avgPlace, winRate, top4Rate } });
  }
  for (const r of opts.records ?? []) records.push({ ...base, source: "note", sourceId: `${id}-n`, ...r });
  const c: MetaComp = { id, boardId: null, carry: "X", carries: ["X"], board: { from: "guideA", units: [] }, core: [], flex: [], style: null, sites: [...new Set(records.filter((r) => r.source !== "note").map((r) => SOURCES.find((s) => s.id === r.source)!.site))], records };
  const numbers = boardStatsFromComp(c, SOURCES);
  return numbers.length ? { ...c, numbers } : c;
}

/** A population around the game's 4.5 / 12.5% / 50% baseline. */
const filler = [
  comp("f1", { stats: [[300_000, 4.6, 0.11, 0.47]] }),
  comp("f2", { stats: [[300_000, 4.4, 0.14, 0.53]] }),
  comp("f3", { stats: [[200_000, 4.75, 0.1, 0.45]] }),
  comp("f4", { stats: [[200_000, 4.25, 0.15, 0.55]] }),
];
const file = (comps: MetaComp[]): MetaCompsFile => ({ checkedOn: "2026-11-13", patch: "18.6", sources: SOURCES, comps: [...filler, ...comps], unresolved: [] });
const byId = (rows: ReturnType<typeof consensus>, id: string) => rows.find((r) => r.id === id)!;

describe("consensus", () => {
  it("normalises within a site: games-weighted mean and spread, and the normal curve's share", () => {
    expect(weightedSpread([{ games: 1, value: 4 }, { games: 1, value: 5 }])).toEqual({ mean: 4.5, sd: 0.5 });
    expect(weightedSpread([{ games: 1, value: 4 }])).toBeNull();
    expect(normalShare(0)).toBeCloseTo(0.5, 6);
    expect(normalShare(1.96)).toBeCloseTo(0.975, 3);
    expect(normalShare(-1)).toBeCloseTo(0.1587, 3);
  });

  it("ranks consistency across sources first, then placement: a comp every site lists beats a better one only one site shows", () => {
    const rows = consensus(file([comp("wide", { guide: true, stats: [[200_000, 4.3, 0.13, 0.54]] }), comp("lone", { stats: [[200_000, 4.2, 0.14, 0.56]] })]));
    expect(byId(rows, "wide").rank).toBeLessThan(byId(rows, "lone").rank);
    expect(byId(rows, "lone").agreement).toBe("limited");
    expect(byId(rows, "wide").agreement).toBe("partial");
  });

  it("never lets popularity decide: a much-played comp with poor numbers ranks below a less played good one", () => {
    const rows = consensus(file([comp("popular", { guide: true, stats: [[900_000, 5.6, 0.08, 0.28]] }), comp("good", { guide: true, stats: [[60_000, 4.2, 0.15, 0.56]] })]));
    expect(byId(rows, "good").rank).toBeLessThan(byId(rows, "popular").rank);
    expect(byId(rows, "popular").strength).toBe("weak");
  });

  it("shrinks a tiny sample toward average (reliability), so 66 great games do not rank top", () => {
    const rows = consensus(file([comp("tiny", { guide: true, stats: [[1200, 3.5, 0.3, 0.7]] }), comp("solid", { guide: true, stats: [[250_000, 4.25, 0.15, 0.55]] })]));
    expect(byId(rows, "solid").rank).toBeLessThan(byId(rows, "tiny").rank);
    // Under the sample floor: no numbers to judge by at all.
    const floor = consensus(file([comp("66", { statsB: [66, 3.5, 0.21, 0.67] })]));
    expect(byId(floor, "66")).toMatchObject({ score: null, strength: "unrated" });
  });

  it("treats missing numbers as missing, not zero: no score, Not rated yet, ranked after every scored comp", () => {
    const rows = consensus(file([comp("guide-only", { guide: true })]));
    const row = byId(rows, "guide-only");
    expect(row).toMatchObject({ score: null, strength: "unrated", agreement: "limited" });
    expect(row.rank).toBe(rows.length);
    expect(row.numbers.avgPlace).toBeNull();
  });

  it("counts a high win rate in the ranking score, while the tier follows the average place alone (owner, 2026-11-19)", () => {
    const rows = consensus(file([comp("fast9", { guide: true, stats: [[1_200_000, 4.43, 0.2, 0.5]] })]));
    expect(byId(rows, "fast9").strength).toBe("playable");
    expect(byId(rows, "fast9").parts.win).toBeGreaterThan(0.75);
  });

  it("never normalises a partial-list site within itself; it is shown, flagged, and checked for agreement", () => {
    const rows = consensus(file([comp("both", { guide: true, stats: [[300_000, 4.2, 0.14, 0.56]], statsB: [20_000, 4.25, 0.15, 0.55] })]));
    const row = byId(rows, "both");
    expect(row.sites.find((s) => s.site === "Stats")?.comparable).toBe(true);
    expect(row.sites.find((s) => s.site === "Stats B")).toMatchObject({ comparable: false, z: null });
    expect(row.agreement).toBe("wide");
    // A partial list only counts when it lists the comp.
    expect(row.coverage).toEqual({ listed: ["Guide A", "Stats", "Stats B"], of: 3 });
    const off = consensus(file([comp("apart", { guide: true, stats: [[300_000, 4.2, 0.14, 0.56]], statsB: [20_000, 4.7, 0.1, 0.45] })]));
    expect(byId(off, "apart").agreement).toBe("differ");
    expect(sitesDiffer({ avgPlace: 4.2, winRate: 0.1 }, { avgPlace: 4.3, winRate: 0.2 })).toBe(true);
    expect(sitesDiffer({ avgPlace: 4.2, winRate: 0.1 }, { avgPlace: 4.4, winRate: 0.12 })).toBe(false);
  });

  it("joins one site's twin records by games for its numbers", () => {
    const c = comp("twins", { stats: [[500_000, 5.6, 0.08, 0.28], [50_000, 6.2, 0.06, 0.25]] });
    expect(c.numbers).toHaveLength(1);
    expect(c.numbers![0].games).toBe(550_000);
    expect(c.numbers![0].avgPlace).toBeCloseTo((5.6 * 500_000 + 6.2 * 50_000) / 550_000, 2);
  });

  it("reads emblem dependency: required by flag or tag, optional by share or a guide's board, else none; and an emblem need lowers accessibility", () => {
    const isEmblem = (id: string) => /Emblem/.test(id);
    const base = { listed: true, carry: "X", style: null, difficulty: null, matchedBy: "units" as const, source: "x", sourceId: "x" };
    expect(emblemNeed([{ ...base, units: [], emblems: [{ item: "E_Emblem", required: true }] }], isEmblem)).toEqual({ need: "required", items: ["E_Emblem"] });
    expect(emblemNeed([{ ...base, units: [], emblems: [], tags: { emblemsDependent: true } }], isEmblem).need).toBe("required");
    expect(emblemNeed([{ ...base, units: [], emblems: [{ item: "E_Emblem", share: BOARD_CONSENSUS.optionalEmblemShare }] }], isEmblem).need).toBe("optional");
    expect(emblemNeed([{ ...base, units: [], emblems: [{ item: "E_Emblem", share: 0.1 }] }], isEmblem).need).toBe("none");
    expect(emblemNeed([{ ...base, units: [{ unit: "X", items: ["F_Emblem"] }], emblems: [] }], isEmblem)).toEqual({ need: "optional", items: ["F_Emblem"] });
    const rows = consensus(file([comp("needs", { guide: true, stats: [[200_000, 4.3, 0.13, 0.54]], records: [{ emblems: [{ item: "E_Emblem", required: true }] }] }), comp("free", { guide: true, stats: [[200_000, 4.3, 0.13, 0.54]] })]));
    expect(byId(rows, "free").rank).toBeLessThan(byId(rows, "needs").rank);
    // An annotation never counts as one more site listing it.
    expect(byId(rows, "needs").coverage.listed).toEqual(["Guide A", "Stats"]);
  });

  it("counts a site as listing a comp when its page's record matched it by units, never by a name-only row", () => {
    const unlisted = comp("unlisted", { guide: true, stats: [[200_000, 4.3, 0.13, 0.54]] });
    for (const r of unlisted.records) if (r.source === "stats") r.listed = false;
    const page = { ...unlisted, id: "page", records: [...unlisted.records, { ...unlisted.records[0], source: "note", sourceId: "p", matchedBy: "units" as const }] };
    const named = { ...unlisted, id: "named", records: [...unlisted.records, { ...unlisted.records[0], source: "note", sourceId: "n", matchedBy: "named" as const }] };
    const rows = consensus(file([unlisted, page, named]));
    expect(byId(rows, "unlisted").coverage.listed).toEqual(["Guide A"]);
    expect(byId(rows, "unlisted").agreement).toBe("limited");
    expect(byId(rows, "page").coverage.listed).toEqual(["Guide A", "Stats"]);
    expect(byId(rows, "page").agreement).toBe("partial");
    expect(byId(rows, "named").coverage.listed).toEqual(["Guide A"]);
  });

  it("writes the assessment from the facts, in our words, naming no site and no site count", () => {
    const rows = consensus(file([comp("fast9", { guide: true, stats: [[1_200_000, 4.43, 0.2, 0.5]] }), comp("lone", { stats: [[5000, 4.2, 0.14, 0.56]] })]));
    const fast = assessmentOf(byId(rows, "fast9"), ["Elderwood Emblem"]);
    expect(fast).toMatch(/^Averages 4\.43 place, top 4 in 50% and 1st in 20% over 1\.2M games this patch\./);
    expect(fast).toMatch(/high risk, high reward/);
    expect(fast).not.toMatch(/Stats|Guide/);
    const lone = assessmentOf(byId(rows, "lone"));
    // Sites, their counts and agreement stay internal (owner, 2026-11-13).
    expect(lone).not.toMatch(/site|cross-source/i);
    expect(lone).toMatch(/Few games/);
    expect(assessmentOf({ ...byId(rows, "fast9"), emblem: { need: "required", items: [] } }, ["Elderwood Emblem"])).toMatch(/Needs an Elderwood Emblem\./);
  });
});

/* ---------- filters ---------- */

function record(id: string, over: Partial<MasterRecord>): MasterRecord {
  return {
    id,
    rank: 1,
    name: id,
    cardId: null,
    carry: { id: "c", name: "Draven", cost: 4, portraitUrl: null, splashUrl: null },
    carries: [],
    core: [],
    flex: [],
    style: { id: "fast-9", label: "Fast 9", name: "Fast 9" },
    difficulty: "HARD",
    emblem: { need: "none", items: [] },
    itemsDependent: null,
    strength: "strong",
    numbers: { games: 100, share: 0.01, avgPlace: 4.4, top4Rate: 0.5, winRate: 0.2 },
    traits: ["Elderwood", "Vanguard"],
    assessment: "",
    search: `${id} draven elderwood`,
    ...over,
  };
}

describe("filters", () => {
  const a = record("a", { rank: 1, search: "elderwood with draven draven ezreal", numbers: { games: 500, share: 0.05, avgPlace: 4.4, top4Rate: 0.5, winRate: 0.2 } });
  const b = record("b", { rank: 2, difficulty: "EASY", style: { id: "reroll-7-3", label: "Level 7 reroll", name: "Level 7 reroll" }, carry: { id: "z", name: "Azir", cost: 3, portraitUrl: null, splashUrl: null }, traits: ["Sprykin"], emblem: { need: "required", items: [] }, search: "sprykin with azir azir rammus", numbers: { games: 900, share: 0.09, avgPlace: 4.2, top4Rate: 0.55, winRate: 0.12 } });
  const c = record("c", { rank: 3, difficulty: null, numbers: { games: 0, share: null, avgPlace: null, top4Rate: null, winRate: null }, strength: "unrated", search: "guide only draven" });

  it("searches every word across name, units, traits and style", () => {
    expect([a, b, c].filter((r) => matches(r, { ...NO_FILTERS, q: "draven ezreal" })).map((r) => r.id)).toEqual(["a"]);
    expect([a, b, c].filter((r) => matches(r, { ...NO_FILTERS, q: "  AZIR " })).map((r) => r.id)).toEqual(["b"]);
  });

  it("filters any-of within a filter and all-of across filters", () => {
    expect([a, b, c].filter((r) => matches(r, { ...NO_FILTERS, difficulty: ["EASY", "HARD"] })).map((r) => r.id)).toEqual(["a", "b"]);
    expect([a, b, c].filter((r) => matches(r, { ...NO_FILTERS, difficulty: ["HARD"], q: "elderwood" })).map((r) => r.id)).toEqual(["a"]);
    expect([a, b, c].filter((r) => matches(r, { ...NO_FILTERS, emblem: ["required"] })).map((r) => r.id)).toEqual(["b"]);
    expect([a, b, c].filter((r) => matches(r, { ...NO_FILTERS, q: "azir", style: ["fast-9"] }))).toEqual([]);
  });

  it("lists filter options with counts and round-trips filters through the address", () => {
    const opts = facetOptions([a, b, c]);
    expect(opts.difficulty).toEqual([{ value: "EASY", count: 1 }, { value: "HARD", count: 1 }]);
    const f = { ...NO_FILTERS, q: "draven", style: ["fast-9", "fast-8"], emblem: ["none" as const] };
    const q = queryOf(f);
    expect(q).toBe("?q=draven&style=fast-9,fast-8&emblem=none");
    expect(filtersFromQuery(new URLSearchParams(q))).toEqual(f);
    expect(queryOf(NO_FILTERS)).toBe("");
    // Old sort and Compare links (owner, 2026-11-15: both removed) read as plain filters.
    expect(filtersFromQuery(new URLSearchParams("?sort=winRate&view=compare&style=fast-8"))).toEqual({ ...NO_FILTERS, style: ["fast-8"] });
    // The old style links (?style=fast-8) still pick a style.
    expect(filtersFromQuery(new URLSearchParams("?style=fast-8")).style).toEqual(["fast-8"]);
  });
});

/* ---------- the search box's unit and trait picks ---------- */

describe("unit and trait picks", () => {
  const face = (name: string, cost = 2): UnitFace => ({ id: name, name, cost, portraitUrl: `/${name}.png`, splashUrl: null });
  const one = record("one", { carry: face("Alune", 5), core: [face("Morgana", 4), face("Diana")], flex: [face("Lillia", 3)], traits: ["Lunar", "Vanguard"] });
  const two = record("two", { carry: face("Morgana", 4), core: [face("Taric", 4)], flex: [face("Alune", 5)], traits: ["Vanguard"] });
  const three = record("three", { carry: face("Draven", 4), core: [face("Amumu")], flex: [], traits: ["Inferno", "Lunar"] });
  const all = [one, two, three];
  const ids = (f: typeof NO_FILTERS) => all.filter((r) => matches(r, f)).map((r) => r.id);

  it("finds a unit anywhere on the board (carry, core or flex) and a trait among the switched-on ones", () => {
    expect(boardUnits(one).map((u) => u.name)).toEqual(["Alune", "Morgana", "Diana", "Lillia"]);
    expect(ids({ ...NO_FILTERS, unit: ["Alune"] })).toEqual(["one", "two"]);
    expect(ids({ ...NO_FILTERS, unit: ["Lillia"] })).toEqual(["one"]);
    expect(ids({ ...NO_FILTERS, trait: ["Lunar"] })).toEqual(["one", "three"]);
    // Names from a hand-typed address match whatever their case or accents.
    expect(ids({ ...NO_FILTERS, unit: ["alüne"] })).toEqual(["one", "two"]);
    expect(ids({ ...NO_FILTERS, unit: ["Nobody"] })).toEqual([]);
  });

  it("needs every picked unit and trait (all of them), with the text search and the dialog filters on top", () => {
    expect(ids({ ...NO_FILTERS, unit: ["Alune", "Morgana"] })).toEqual(["one", "two"]);
    expect(ids({ ...NO_FILTERS, unit: ["Alune", "Diana"] })).toEqual(["one"]);
    expect(ids({ ...NO_FILTERS, unit: ["Alune"], trait: ["Lunar"] })).toEqual(["one"]);
    expect(ids({ ...NO_FILTERS, unit: ["Morgana"], trait: ["Inferno"] })).toEqual([]);
    expect(ids({ ...NO_FILTERS, trait: ["Lunar"], difficulty: ["HARD"], q: "three" })).toEqual(["three"]);
    expect(clearPicks({ ...NO_FILTERS, q: "x", unit: ["Alune"], trait: ["Lunar"], emblem: ["none"] })).toEqual({ ...NO_FILTERS, q: "x" });
  });

  it("builds suggestions only from the boards, each with how many boards have it", () => {
    const pool = suggestionPool(all);
    const units = pool.filter((s) => s.kind === "unit");
    expect(units.slice(0, 2).map((s) => [s.name, s.count])).toEqual([["Alune", 2], ["Morgana", 2]]);
    expect(units.map((s) => s.name).sort()).toEqual(["Alune", "Amumu", "Diana", "Draven", "Lillia", "Morgana", "Taric"]);
    expect(units.find((s) => s.name === "Alune")?.face?.portraitUrl).toBe("/Alune.png");
    expect(pool.filter((s) => s.kind === "trait").map((s) => [s.name, s.count])).toEqual([["Lunar", 2], ["Vanguard", 2], ["Inferno", 1]]);
  });

  it("matches typed text by prefix, word start or inside a word, ignoring case and accents", () => {
    expect(suggestionRank("Alune", "alu")).toBe(0);
    expect(suggestionRank("Miss Fortune", "for")).toBe(1);
    expect(suggestionRank("Morgana", "rga")).toBe(2);
    expect(suggestionRank("Kog'Maw", "kogm")).toBe(0);
    expect(suggestionRank("Kog'Maw", "KOG MAW")).toBe(0);
    expect(suggestionRank("Nidalée", "nidalee")).toBe(0);
    expect(suggestionRank("Alune", "xyz")).toBeNull();
    expect(suggestionRank("Alune", "  ")).toBeNull();
  });

  it("suggests the best matches first, grouped by kind, leaving out what is already picked", () => {
    const pool = suggestionPool(all);
    const words = (q: string, picked = { unit: [] as string[], trait: [] as string[] }) => {
      const found = suggest(pool, q, picked);
      return { unit: found.unit.map((s) => s.name), trait: found.trait.map((s) => s.name) };
    };
    expect(words("Alu")).toEqual({ unit: ["Alune"], trait: [] });
    expect(words("van")).toEqual({ unit: [], trait: ["Vanguard"] });
    expect(words("Mor")).toEqual({ unit: ["Morgana"], trait: [] });
    // Word starts before matches inside a word: "a" starts Alune and Amumu, and sits inside Diana and the rest.
    expect(words("a").unit.slice(0, 2)).toEqual(["Alune", "Amumu"]);
    expect(words("a").unit).toContain("Diana");
    // Equal ranks: the unit on more boards first.
    expect(words("na")).toEqual({ unit: ["Morgana", "Diana"], trait: ["Lunar"] });
    expect(words("alu", { unit: ["alune"], trait: [] })).toEqual({ unit: [], trait: [] });
    expect(suggest(pool, "a", { unit: [], trait: [] }, 2).unit).toHaveLength(2);
  });

  it("round-trips picked units and traits through the address, old links unchanged", () => {
    const f = { ...NO_FILTERS, unit: ["Alune", "Morgana"], trait: ["Vanguard"] };
    const q = queryOf(f);
    expect(q).toBe("?unit=Alune,Morgana&trait=Vanguard");
    expect(filtersFromQuery(new URLSearchParams(q))).toEqual(f);
    expect(filtersFromQuery(new URLSearchParams("?q=draven&style=fast-8"))).toEqual({ ...NO_FILTERS, q: "draven", style: ["fast-8"] });
    const spaced = { ...NO_FILTERS, unit: ["Miss Fortune", "Kog'Maw"] };
    expect(filtersFromQuery(new URLSearchParams(queryOf(spaced)))).toEqual(spaced);
  });
});

/* ---------- the saved database ---------- */

describe("the saved meta database", () => {
  const dir = path.join(process.cwd(), "data", "sets", "18");
  const db = JSON.parse(readFileSync(path.join(dir, "meta-comps.json"), "utf8")) as MetaCompsFile;
  const boards = JSON.parse(readFileSync(path.join(dir, "meta-boards.json"), "utf8")) as { boards: { id: string; stats?: unknown[] }[] };
  const rows = consensus(db);

  it("links every saved board to one comp, and the board's numbers are that comp's", () => {
    for (const b of boards.boards) {
      const c = db.comps.find((x) => x.boardId === b.id || x.alsoBoards?.includes(b.id));
      expect(c, b.id).toBeDefined();
      expect(b.stats ?? [], b.id).toEqual(c!.numbers ?? []);
    }
  });

  it("keeps the owner's cases: Inferno and Elderwood Draven apart, and the 66-game comp and the Elise reroll off the top", () => {
    const dravens = db.comps.filter((c) => c.style?.family === "fast" && c.style.level === 9 && c.carry.includes("Draven"));
    expect(dravens.length).toBeGreaterThanOrEqual(2);
    const tiny = rows.find((r) => r.sites.length === 1 && r.sites[0].games < BOARD_STRENGTH.minGames);
    if (tiny) expect(tiny.score).toBeNull();
    const elise = rows.find((r) => db.comps.find((c) => c.id === r.id)?.boardId === "da-18-elise");
    expect(elise?.strength).toBe("weak");
    expect(elise!.rank).toBeGreaterThan(20);
  });

  it("saves no tier letters, no list order and no guide prose", () => {
    const text = JSON.stringify(db);
    expect(text).not.toMatch(/"(tier|order)":/);
    for (const c of db.comps) for (const r of c.records) expect(r).not.toHaveProperty("guide");
  });
});

describe("promotedGuides and listedOn", () => {
  it("lists a site once, counting its page's units-matched rows but never name-only ones", () => {
    const r = (source: string, extra: object = {}) => ({ source, listed: true, matchedBy: "units", ...extra });
    expect(listedOn([r("guideA"), r("stats", { listed: false }), r("note", { listed: true }), r("tags", { matchedBy: "named" })], readers)).toEqual(["Guide A", "Stats"]);
  });

  it("promotes each comp listed on three or more sites, by its guide ids", () => {
    const comp = (listed: string[], guides: string[]) => ({ listedOn: listed, records: guides.map((sourceId) => ({ source: "tftacademy", sourceId })) });
    const file = { comps: [comp(["A", "B", "C"], ["g9", "g2"]), comp(["A", "B"], ["g3"]), comp(["A", "B", "C", "D"], []), comp(["A", "B", "C"], ["g4"])] };
    expect(promotedGuides(file)).toEqual([["g2", "g9"], ["g4"]]);
  });
});

describe("playedComps", () => {
  const sources = [
    { id: "tftacademy", site: "TFT Academy", kind: "guide", how: "fetched", completeList: true },
    { id: "metatft", site: "MetaTFT", kind: "stats", how: "fetched", completeList: true },
    { id: "tactics", site: "tactics.tools", kind: "stats", how: "fetched", completeList: false },
    { id: "page", site: "MetaTFT", kind: "annotation", how: "pasted", completeList: false },
  ];
  const fast9 = { family: "fast" as const, level: 9 };
  type Rec = { source: string; sourceId: string; difficulty?: string | null; style?: { kind?: string; level?: number }; stats?: { games: number } };
  const comp = (id: string, boardId: string | null, numbers: { from: string; games: number; share: number }[], records: Rec[] = []) => ({ id, boardId, style: fast9, numbers, records });
  const rule = { minShare: 0.006, minGames: 1000 };

  it("names unboarded comps over the share line on a complete-list stats site, most played first", () => {
    const file = {
      sources,
      comps: [
        comp("boarded", "b1", [{ from: "MetaTFT", games: 90000, share: 0.05 }]),
        comp("low", null, [{ from: "MetaTFT", games: 5000, share: 0.005 }]),
        comp("partial-only", null, [{ from: "tactics.tools", games: 5000, share: 0.2 }]),
        comp("few-games", null, [{ from: "MetaTFT", games: 900, share: 0.01 }]),
        comp("second", null, [{ from: "MetaTFT", games: 20000, share: 0.007 }]),
        comp("first", null, [{ from: "MetaTFT", games: 40000, share: 0.02 }]),
      ],
    };
    expect(playedComps(file, rule).map((c) => c.comp)).toEqual(["first", "second"]);
  });

  it("gives the fetched records' ids (guides, then most played clusters), the voted style and difficulty with their sites", () => {
    const records: Rec[] = [
      { source: "metatft", sourceId: "m2", difficulty: null, style: { kind: "fast-level", level: 9 }, stats: { games: 100 } },
      { source: "tftacademy", sourceId: "g7", difficulty: "MEDIUM", style: { kind: "fast-level", level: 8 } },
      { source: "metatft", sourceId: "m1", difficulty: null, style: { kind: "fast-level", level: 9 }, stats: { games: 900 } },
      { source: "page", sourceId: "p1", difficulty: "EASY", style: { kind: "fast-level", level: 9 } },
      { source: "tftacademy", sourceId: "g3", difficulty: "EASY", style: { kind: "fast-level", level: 9 } },
    ];
    const [c] = playedComps({ sources, comps: [comp("c", null, [{ from: "MetaTFT", games: 1000, share: 0.01 }], records)] }, rule);
    expect(c).toEqual({ comp: "c", ids: ["g3", "g7", "m1", "m2"], style: fast9, difficulty: "EASY", styleFrom: ["MetaTFT", "TFT Academy"], difficultyFrom: ["MetaTFT", "TFT Academy"] });
  });
});

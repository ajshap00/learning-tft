import { describe, expect, it } from "vitest";
import {
  fromMetaTft,
  fromTacticsTools,
  fromTftAcademy,
  jaccard,
  LEVEL_GUIDE_SOURCE,
  attachStats,
  mergeBoards,
  parseStyle,
  rerollLevelOf,
  resolveGuide,
  SAME_BOARD_OVERLAP,
  styleKey,
  VARIANT_MIN_SHARED,
} from "../scripts/lib/meta-boards.mjs";

/** Made-up catalogue: units U1..U9 (U9 is a second form of U8), items I1..I4. */
const units: Record<string, { key: string; cost: number; melee: boolean }> = {
  U1: { key: "U1", cost: 1, melee: true },
  U2: { key: "U2", cost: 2, melee: true },
  U3: { key: "U3", cost: 3, melee: false },
  U4: { key: "U4", cost: 4, melee: false },
  U5: { key: "U5", cost: 4, melee: true },
  U6: { key: "U6", cost: 5, melee: false },
  U7: { key: "U7", cost: 2, melee: false },
  U8: { key: "U8", cost: 3, melee: true },
  U9: { key: "U8", cost: 3, melee: true },
};
const catalog = { unit: (id: string) => units[id], item: (id: string) => /^I[1-4]$/.test(id) };

const board = (order: number, carry: string, ids: string[], items: Record<string, string[]> = {}) => ({
  order,
  carry,
  units: ids.map((unit) => ({ unit, items: items[unit] ?? [] })),
});

describe("jaccard", () => {
  it("is the overlap share of two sets", () => {
    expect(jaccard(["a", "b", "c"], ["a", "b", "c"])).toBe(1);
    expect(jaccard(["a", "b", "c", "d"], ["a", "b", "c", "e"])).toBeCloseTo(3 / 5);
    expect(jaccard(["a"], ["b"])).toBe(0);
    expect(jaccard([], [])).toBe(0);
  });
});

describe("mergeBoards", () => {
  it("keeps boards seen on two or more sources, most sources first, then by the sources' order", () => {
    const sources = [
      { name: "A", boards: [board(0, "U3", ["U1", "U2", "U3", "U4"], { U3: ["I1"], U1: ["I2"] }), board(1, "U6", ["U5", "U6", "U7"])] },
      { name: "B", boards: [board(0, "U6", ["U5", "U6", "U7"]), board(1, "U3", ["U1", "U2", "U3", "U4", "U5"])] },
      { name: "C", boards: [board(0, "U3", ["U1", "U2", "U3", "U4"]), board(1, "U8", ["U8", "U1", "U7"])] },
    ];
    const { boards, dropped } = mergeBoards(sources, catalog);
    expect(dropped).toEqual([]);
    expect(boards.map((b) => [b.carry, b.seenOn, b.popularity])).toEqual([
      ["U3", ["A", "B", "C"], 1],
      ["U6", ["A", "B"], 2],
    ]);
    // The first source's version is used; items stay on the carry and the tank only.
    expect(boards[0].units.find((u) => u.unit === "U3")?.items).toEqual(["I1"]);
    expect(boards[0].units.find((u) => u.unit === "U1")?.items).toEqual(["I2"]);
  });

  it("matches forms of one unit and needs the overlap threshold", () => {
    expect(SAME_BOARD_OVERLAP).toBeGreaterThan(0.5);
    const same = mergeBoards(
      [
        { name: "A", boards: [board(0, "U8", ["U8", "U1", "U2"])] },
        { name: "B", boards: [board(0, "U9", ["U9", "U1", "U2"])] },
      ],
      catalog,
    );
    expect(same.boards).toHaveLength(1);
    const apart = mergeBoards(
      [
        { name: "A", boards: [board(0, "U1", ["U1", "U2", "U3"])] },
        { name: "B", boards: [board(0, "U1", ["U1", "U4", "U5"])] },
      ],
      catalog,
    );
    expect(apart.boards).toHaveLength(0);
  });

  it("leaves units outside the catalogue off the board, drops unknown items, and drops a board whose carry is unknown", () => {
    const { boards, dropped } = mergeBoards(
      [
        { name: "A", boards: [board(0, "U3", ["U1", "U2", "U3", "Summon"], { U3: ["I1", "Bad"] }), board(1, "Nope", ["U5", "U6", "U7", "Nope"])] },
        { name: "B", boards: [board(0, "U3", ["U1", "U2", "U3"]), board(1, "Nope", ["U5", "U6", "U7", "Nope"])] },
      ],
      catalog,
    );
    expect(boards).toHaveLength(1);
    expect(boards[0].units.map((u) => u.unit)).toEqual(["U1", "U2", "U3"]);
    expect(boards[0].units.find((u) => u.unit === "U3")?.items).toEqual(["I1"]);
    expect(dropped).toHaveLength(1);
    expect(dropped[0].carry).toBe("Nope");
  });

  it("keeps a guide board whole (items on every unit), saves its facts and takes the reroll level from MetaTFT", () => {
    const guide = {
      style: "3-Cost Reroll",
      difficulty: "EASY",
      early: [{ unit: "U1", holdsItems: true, items: ["I2", "Bad"] }, { unit: "Ghost", holdsItems: false }, { unit: "U2", holdsItems: false }],
      late: [
        { unit: "U4", predecessors: ["U2"] },
        { unit: "U6", predecessors: ["TFT_Flex_Lv9"] },
        { unit: "U7", predecessors: [] },
        { unit: "U5", predecessors: ["U9"] },
      ],
      carousel: ["I2", "Bad", "I1"],
      augmentKinds: ["ECON", "COMBAT", "ECON"],
    };
    const ta = { ...board(0, "U3", ["U1", "U2", "U3", "Summon"], { U1: ["I3"], U3: ["I1"] }), guide };
    const mt = { ...board(0, "U3", ["U1", "U2", "U3"]), levelling: "lvl 7" };
    const { boards } = mergeBoards(
      [
        { name: "TFT Academy", boards: [ta] },
        { name: "MetaTFT", boards: [mt] },
      ],
      catalog,
    );
    expect(boards[0].units.find((u) => u.unit === "U1")?.items).toEqual(["I3"]);
    expect(boards[0].rollLevel).toEqual({ level: 7, from: "MetaTFT" });
    expect(boards[0].guide).toEqual({
      from: "TFT Academy",
      style: { raw: "3-Cost Reroll", kind: "reroll", carryCost: 3 },
      difficulty: "EASY",
      // The early holder keeps the items the catalogue knows.
      early: [{ unit: "U1", holdsItems: true, items: ["I2"] }, { unit: "U2" }],
      // U7 has no predecessor and U5 replaces a unit not on the board: both dropped.
      lateUpgrades: [
        { unit: "U4", replaces: "U2" },
        { unit: "U6", atLevel: 9 },
      ],
      carousel: ["I2", "I1"],
      augmentKinds: ["ECON", "COMBAT"],
      leftOut: ["Summon"],
    });
  });

  it("keeps up to five example augments the set data knows, reporting the rest", () => {
    const raw = { style: "", difficulty: "", early: [], late: [], carousel: [], augmentKinds: [], augments: ["A1", "Nope", "A2", "A3", "A4", "A5", "A6"] };
    const dropped: string[] = [];
    const withAugments = { ...catalog, augment: (id: string) => /^A\d$/.test(id) };
    expect(resolveGuide(raw, ["U1"], [], "X", withAugments, (id: string) => void dropped.push(id)).augments).toEqual(["A1", "A2", "A3", "A4", "A5"]);
    expect(dropped).toEqual(["Nope"]);
    expect(resolveGuide({ ...raw, augments: ["Nope"] }, ["U1"], [], "X", withAugments)).not.toHaveProperty("augments");
  });

  it("drops an unknown difficulty and reads MetaTFT's reroll tag only when it names a level", () => {
    const raw = { style: "", difficulty: "CONDITIONAL", early: [], late: [], carousel: [], augmentKinds: [] };
    expect(resolveGuide(raw, ["U1"], [], "X", catalog)).toMatchObject({ style: null, difficulty: null });
    expect(rerollLevelOf("lvl 5")).toBe(5);
    expect(rerollLevelOf("Fast 8")).toBeNull();
    expect(rerollLevelOf("Standard")).toBeNull();
    expect(rerollLevelOf(undefined)).toBeNull();
  });

  it("takes a reroll level from the level guide when no source tags one, and leaves out boards the skip list names", () => {
    const guide = { style: "2-Cost Reroll", difficulty: "EASY", early: [], late: [], carousel: [], augmentKinds: [] };
    const sources = [
      { name: "TFT Academy", boards: [{ ...board(0, "U3", ["U1", "U2", "U3"]), guide }, board(1, "U6", ["U5", "U6", "U7"]), board(2, "U8", ["U8", "U4", "U2"])] },
      { name: "MetaTFT", boards: [board(0, "U3", ["U1", "U2", "U3"]), board(1, "U6", ["U5", "U6", "U7"]), board(2, "U8", ["U8", "U4", "U2"])] },
    ];
    const rollLevelFor = (cost: number) => (cost === 2 ? 6 : null);
    const { boards, skipped } = mergeBoards(sources, catalog, { rollLevelFor, skip: { u6: "its card fails a check" } });
    expect(boards[0].rollLevel).toEqual({ level: 6, from: LEVEL_GUIDE_SOURCE });
    // The skipped board keeps its id out of the list; the rest are numbered without a gap.
    expect(boards.map((b) => [b.id, b.popularity])).toEqual([
      ["u3", 1],
      ["u8", 2],
    ]);
    expect(skipped).toEqual([{ id: "u6", reason: "its card fails a check" }]);
    // A source's tag wins over the level guide.
    const tagged = mergeBoards([sources[0], { name: "MetaTFT", boards: [{ ...board(0, "U3", ["U1", "U2", "U3"]), levelling: "lvl 5" }] }], catalog, { rollLevelFor });
    expect(tagged.boards[0].rollLevel).toEqual({ level: 5, from: "MetaTFT" });
  });

  it("keeps a second take with the same carry and style as a variant, skips one with another carry, and caps the list", () => {
    const sources = [
      { name: "A", boards: [board(0, "U1", ["U1", "U2", "U3", "U4", "U5"]), board(1, "U1", ["U1", "U2", "U3", "U4", "U7"]), board(2, "U2", ["U1", "U2", "U3", "U4", "U6"])] },
      { name: "B", boards: [board(0, "U1", ["U1", "U2", "U3", "U4", "U5"]), board(1, "U1", ["U1", "U2", "U3", "U4", "U7"]), board(2, "U2", ["U1", "U2", "U3", "U4", "U6"])] },
    ];
    const result = mergeBoards(sources, catalog);
    expect(result.boards.map((b) => [b.id, b.variantOf ?? null])).toEqual([
      ["u1", null],
      ["u1-2", "u1"],
    ]);
    expect(result.duplicates).toBe(1);
    expect(mergeBoards(sources, catalog, { max: 0 }).boards).toHaveLength(0);
  });

  it("links variants by carry, style and shared units, never in a chain or across styles", () => {
    expect(VARIANT_MIN_SHARED).toBe(3);
    const guide = (style: string) => ({ style, difficulty: "MEDIUM", early: [], late: [], carousel: [], augmentKinds: [] });
    const g = (order: number, carry: string, ids: string[], style = "4-Cost Fast 8") => ({ ...board(order, carry, ids), guide: guide(style) });
    const boards = [
      g(0, "U4", ["U4", "U1", "U2", "U3"]),
      // Same carry and style, three units shared (U4, U1, U2): a variant, though most units differ.
      g(1, "U4", ["U4", "U1", "U2", "U7", "U8"]),
      // Same carry and style, only two shared: a board of its own.
      g(2, "U4", ["U4", "U1", "U5", "U6"]),
      // Same units as the first, another style: a board of its own.
      g(3, "U4", ["U4", "U1", "U2", "U3", "U5"], "Fast 9"),
    ];
    const { boards: saved } = mergeBoards([{ name: "A", boards }, { name: "B", boards }], catalog, { overlap: 0.99 });
    expect(saved.map((b) => [b.id, b.variantOf ?? null])).toEqual([
      ["u4", null],
      ["u4-2", "u4"],
      ["u4-3", null],
      ["u4-4", null],
    ]);
  });

  it("fills a play style shown by several sites with guide boards one site lists, up to the per-style count", () => {
    const guide = (style: string) => ({ style, difficulty: "EASY", early: [], late: [], carousel: [], augmentKinds: [] });
    const g = (order: number, carry: string, ids: string[], style = "Fast 9") => ({ ...board(order, carry, ids), guide: guide(style) });
    const sources = [
      {
        name: "A",
        boards: [
          g(0, "U1", ["U1", "U2"]),
          g(1, "U3", ["U3", "U4"]),
          // Fast 9 already has two boards: not added.
          g(2, "U5", ["U5", "U6"]),
          // A style no board from two sites shows: not added.
          g(3, "U7", ["U7", "U8"], "2-Cost Reroll"),
        ],
      },
      { name: "B", boards: [board(0, "U1", ["U1", "U2"])] },
      // Seen on one site without a guide: not added.
      { name: "C", boards: [board(0, "U6", ["U6", "U7", "U3"])] },
    ];
    const { boards, filled } = mergeBoards(sources, catalog, { perStyle: 2, overlap: 0.99 });
    expect(boards.map((b) => [b.id, b.seenOn])).toEqual([
      ["u1", ["A", "B"]],
      ["u3", ["A"]],
    ]);
    expect(filled).toBe(1);
  });

  it("saves each site's numbers for the comp that fits, with its id and overlap, as plain numbers", () => {
    const withStats = (games: number, avgPlace: number, comp: string) => ({ ...board(0, "U3", ["U1", "U2", "U3"]), comp, stats: { games, avgPlace, winRate: 0.123456, top4Rate: 0.5 } });
    const { boards, statsMatches } = mergeBoards(
      [
        { name: "A", boards: [board(0, "U3", ["U1", "U2", "U3"])] },
        { name: "B", boards: [withStats(250, 4.23456, "b1")], totalGames: 10000 },
        { name: "C", boards: [withStats(30, 4.1, "c1")] },
      ],
      catalog,
    );
    // C gives no total, so its share is unknown and its numbers are not saved.
    expect(boards[0].stats).toEqual([{ from: "B", comp: "b1", overlap: 1, games: 250, share: 0.025, avgPlace: 4.23, winRate: 0.1235, top4Rate: 0.5 }]);
    expect(statsMatches).toEqual([{ id: "u3", from: "B", comp: "b1", overlap: 1, compCarry: "U3", tie: false }]);
  });
});

describe("attachStats", () => {
  /** A saved board with only what the lookup reads (a guide's style kind, when given). */
  const saved = (id: string, carry: string, ids: string[], style?: "reroll" | "fast-level") =>
    ({
      id,
      carry,
      units: ids.map((unit) => ({ unit, items: [] })),
      seenOn: ["A"],
      popularity: 1,
      ...(style ? { guide: { style: { raw: style, kind: style } } } : {}),
    }) as unknown as Parameters<typeof attachStats>[0][number];
  const comp = (id: string, carry: string, ids: string[], games: number, extra: Record<string, unknown> = {}) => ({
    order: 0,
    comp: id,
    carry,
    units: ids.map((unit) => ({ unit, items: [] })),
    stats: { games, avgPlace: 4.4, winRate: 0.1 },
    ...extra,
  });
  const site = (comps: ReturnType<typeof comp>[]) => [{ name: "M", boards: [], comps, totalGames: 100000 }];
  const from = (boards: { stats?: { comp?: string }[] }[]) => boards.map((b) => b.stats?.[0]?.comp ?? null);

  it("finds numbers among the site's unlisted comps too, needing the carry on the comp and the overlap threshold", () => {
    const boards = [saved("a", "U1", ["U1", "U2", "U3", "U4"]), saved("b", "U5", ["U5", "U6", "U7"]), saved("c", "U8", ["U8", "U1", "U2"])];
    attachStats(boards, site([comp("m1", "U1", ["U1", "U2", "U3", "U4", "U5"], 500), comp("m2", "U6", ["U6", "U7", "U3"], 900), comp("m3", "U2", ["U1", "U2", "U3"], 900)]), catalog);
    // a: 4 of 5 shared. b: its carry U5 is not on m2. c: U8 is not on m3.
    expect(from(boards)).toEqual(["m1", null, null]);
    expect(jaccard(["U5", "U6", "U7"], ["U6", "U7", "U3"])).toBeLessThan(SAME_BOARD_OVERLAP);
  });

  it("takes the largest overlap, then the comp with the board's carry, then the most games; never a contradicting play style", () => {
    const boards = [saved("a", "U1", ["U1", "U2", "U3"], "reroll")];
    const result = attachStats(
      boards,
      site([
        comp("fast", "U1", ["U1", "U2", "U3"], 9000, { levelling: "Fast 9" }),
        comp("other-carry", "U2", ["U1", "U2", "U3"], 5000, { levelling: "lvl 6" }),
        comp("small", "U1", ["U1", "U2", "U3"], 100, { levelling: "lvl 6" }),
        comp("big", "U1", ["U1", "U2", "U3"], 800, { levelling: "lvl 6" }),
        comp("looser", "U1", ["U1", "U2", "U3", "U4"], 99999),
      ]),
      catalog,
    );
    expect(from(boards)).toEqual(["big"]);
    expect(result[0]).toMatchObject({ comp: "big", tie: true, overlap: 1 });
  });

  it("prefers a sub-group to the group holding it, and never gives one board's games to another through them", () => {
    const boards = [saved("main", "U1", ["U1", "U2", "U3", "U4"]), saved("variant", "U1", ["U1", "U2", "U3", "U5"])];
    attachStats(
      boards,
      site([
        comp("group", "U1", ["U1", "U2", "U3", "U4"], 900),
        comp("sub-a", "U1", ["U1", "U2", "U3", "U4"], 600, { within: "group" }),
        comp("sub-b", "U1", ["U1", "U2", "U3", "U5"], 300, { within: "group" }),
      ]),
      catalog,
    );
    expect(from(boards)).toEqual(["sub-a", "sub-b"]);
    // A first sub-group may carry its group's code; its sibling stays free for another board.
    const twins = [saved("a", "U1", ["U1", "U2", "U3", "U4"]), saved("b", "U1", ["U1", "U2", "U3", "U5"])];
    attachStats(
      twins,
      site([
        comp("g", "U1", ["U1", "U2", "U3", "U4", "U5"], 900),
        comp("g", "U1", ["U1", "U2", "U3", "U4"], 600, { within: "g" }),
        comp("g2", "U1", ["U1", "U2", "U3", "U5"], 300, { within: "g" }),
      ]),
      catalog,
    );
    expect(twins.map((b) => [b.stats?.[0]?.comp, b.stats?.[0]?.games])).toEqual([
      ["g", 600],
      ["g2", 300],
    ]);
    const lone = [saved("variant", "U1", ["U1", "U2", "U3", "U4"])];
    attachStats(lone, site([comp("group", "U1", ["U1", "U2", "U3", "U4"], 900), comp("sub-a", "U1", ["U1", "U2", "U3", "U4", "U6"], 600, { within: "group" })]), catalog);
    // Equal overlap only: a closer whole-group fit still wins.
    expect(from(lone)).toEqual(["group"]);
  });

  it("gives each comp to one board, the first saved, and matches unit forms by name", () => {
    const boards = [saved("main", "U1", ["U1", "U2", "U8"]), saved("variant", "U1", ["U1", "U2", "U9"])];
    attachStats(boards, site([comp("only", "U1", ["U1", "U2", "U8"], 500)]), catalog);
    expect(from(boards)).toEqual(["only", null]);
  });
});

describe("styleKey", () => {
  it("names play styles the way the page groups them", () => {
    expect(styleKey(parseStyle("4-Cost Fast 8"), null)).toBe("fast-8");
    expect(styleKey(parseStyle("3-Cost Reroll"), 7)).toBe("reroll-7-3");
    expect(styleKey(parseStyle("Reroll"), 6)).toBe("reroll-6");
    expect(styleKey(parseStyle("Slow Roll 7"), null)).toBe("slow-roll-7");
    expect(styleKey(parseStyle("Lose Streak"), null)).toBe("other");
    expect(styleKey(null, null)).toBe("other");
  });
});

describe("parseStyle", () => {
  // Every style string in the cached TFT Academy data on 2026-11-12.
  it.each([
    ["4-Cost Fast 8", { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 }],
    ["Fast 9", { raw: "Fast 9", kind: "fast-level", level: 9 }],
    ["2-Cost Reroll", { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }],
    ["3-Cost Reroll", { raw: "3-Cost Reroll", kind: "reroll", carryCost: 3 }],
    ["1-Cost Reroll", { raw: "1-Cost Reroll", kind: "reroll", carryCost: 1 }],
    ["Lose Streak", { raw: "Lose Streak", kind: "other" }],
  ])("reads %s", (raw, parsed) => {
    expect(parseStyle(raw)).toEqual(parsed);
  });

  it("reads slow-roll shapes and returns null for an empty style", () => {
    expect(parseStyle("Slow Roll 7")).toEqual({ raw: "Slow Roll 7", kind: "slow-roll", level: 7 });
    expect(parseStyle("3-Cost Slow Roll")).toEqual({ raw: "3-Cost Slow Roll", kind: "slow-roll", carryCost: 3 });
    expect(parseStyle("")).toBeNull();
    expect(parseStyle(undefined)).toBeNull();
  });
});

describe("source readers", () => {
  it("reads TFT Academy guides in tier then page order, with spaces", () => {
    const guide = (tier: string, displayIndex: number, carry: string) => ({
      tier,
      displayIndex,
      isPublic: true,
      set: 18,
      mainChampion: { apiName: carry },
      finalComp: [{ apiName: carry, boardIndex: 22, items: ["I1"], stars: 2 }],
      style: "Fast 9",
      difficulty: "HARD",
      earlyComp: [{ apiName: "U5", items: ["I2"] }, { apiName: "U7", items: [] }],
      maxCap: [{ apiName: "U6", predecessors: [carry] }],
      carousel: [{ apiName: "I1" }],
      augmentTypes: ["ECON"],
      mainAugment: { apiName: "A3", disabled: false },
      augments: [{ apiName: "A1", disabled: false }, { apiName: "A2", disabled: true }, { apiName: "A3", disabled: false }],
      tips: [{ stage: "Stage 2", tip: "prose that must not be read" }],
    });
    /** The page as SvelteKit serves it: the guides inline as the answer to its own API request, the patch in its start data. */
    const body = JSON.stringify({ guides: [guide("B", 0, "U2"), guide("A", 5, "U1")] });
    const page = `<html><head><script type="application/json" data-sveltekit-fetched data-url="/api/tierlist/comps?set=18" data-ttl="300">${JSON.stringify({ status: 200, statusText: "", headers: {}, body })}</script></head><body><script>kit.start(app, { data: [{ type: "data", data: { patch: "18.6" } }] });</script></body></html>`;

    const result = fromTftAcademy(page);
    expect(result.patch).toBe("18.6");
    expect(result.sets).toEqual([18]);
    expect(result.boards.map((b) => b.carry)).toEqual(["U1", "U2"]);
    expect(result.boards[0].units[0]).toEqual({ unit: "U1", stars: 2, items: ["I1"], hex: { row: 3, col: 1 } });
    expect(result.boards[0].guide).toEqual({
      style: "Fast 9",
      difficulty: "HARD",
      early: [
        { unit: "U5", holdsItems: true, items: ["I2"] },
        { unit: "U7", holdsItems: false, items: [] },
      ],
      late: [{ unit: "U6", predecessors: ["U1"] }],
      carousel: ["I1"],
      augmentKinds: ["ECON"],
      // The main augment first, then the guide's order; disabled ones left out.
      augments: ["A3", "A1"],
    });
    expect(JSON.stringify(result)).not.toContain("prose");
    expect(() => fromTftAcademy("<html></html>")).toThrow(/no longer carries/);
  });

  it("reads MetaTFT clusters by average place, drops rare ones from the list and takes whole-patch numbers from its placements", () => {
    const cluster = (id: number, units: string, count: number, avg: number, carry: string) => ({
      Cluster: id,
      units_string: units,
      overall: { count, avg },
      builds: [{ unit: carry, buildName: ["I1", "I2"] }],
      levelling: "lvl 7",
    });
    const comps = {
      cluster_id: 7,
      results: {
        data: {
          tft_set: "TFTSet18",
          cluster_details: {
            a: cluster(7000, "U1, U2", 500, 4.5, "U1"),
            b: cluster(7001, "U3, U4", 400, 4.1, "U3"),
            c: cluster(7002, "U5, U6", 1, 3.0, "U5"),
          },
        },
      },
    };
    const numbers = {
      cluster_id: 7,
      filter_adjustment: { rank_filter: "DIAMOND,MASTER" },
      results: [
        { cluster: "", places: [1600] },
        { cluster: "7000", places: [100, 100, 100, 100, 100, 100, 100, 100, 800], count: 800 },
        { cluster: "7001", places: [200, 0, 0, 0, 0, 0, 0, 0, 200], count: 200 },
        { cluster: "7002", places: [100, 100, 100, 100, 100, 100, 100, 0, 700], count: 700 },
        // Counts that do not add up are left out.
        { cluster: "7003", places: [1, 1, 1, 1, 1, 1, 1, 1, 9], count: 9 },
      ],
    };
    const result = fromMetaTft(comps, numbers);
    expect(result.sets).toEqual(["TFTSet18"]);
    expect(result.boards.map((b) => b.carry)).toEqual(["U3", "U1"]);
    expect(result.boards[0].units).toEqual([
      { unit: "U3", items: ["I1", "I2"] },
      { unit: "U4", items: [] },
    ]);
    expect(result.boards[0]).toMatchObject({ comp: "7001", levelling: "lvl 7", stats: { games: 200, avgPlace: 1, winRate: 1, top4Rate: 1 } });
    expect(result.boards[1].stats).toEqual({ games: 800, avgPlace: 4.5, winRate: 0.125, top4Rate: 0.5 });
    // Every cluster with numbers is a comp to look numbers up in, the rare one too; the total counts them all.
    expect(result.comps?.map((c) => c.comp).sort()).toEqual(["7000", "7001", "7002"]);
    expect(result.totalGames).toBe(1700);
    expect(result.ranks).toBe("DIAMOND,MASTER");
    expect(() => fromMetaTft(comps, { ...numbers, cluster_id: 8 })).toThrow(/do not match/);
  });

  it("reads tactics.tools groups and sub-groups in page order", () => {
    const group = (units: string[], carry: string) => ({
      code: `${carry}TFTSet18`,
      count: 120,
      place: 4.4,
      win: 18,
      top4: 66,
      dateStats: [["2026-11-06", 0.1, 4.4], ["2026-11-05", 0.1, 4.4]],
      comps: [{ units }],
      carryUnits: [[carry, 2]],
      unitItems: [
        { unitId: carry, itemId: "I2", count: 5 },
        { unitId: carry, itemId: "I1", count: 9 },
      ],
    });
    const result = fromTacticsTools({
      props: {
        pageProps: {
          aperture: { patch: { _0: 16220 } },
          initialData: { count: 6000, groups: [{ full: group(["U1", "U2"], "U2"), children: [group(["U3", "U4"], "U3")] }] },
        },
      },
    });
    expect(result.patch).toBe("16.22");
    expect(result.sets).toEqual(["TFTSet18"]);
    expect(result.boards.map((b) => b.carry)).toEqual(["U2", "U3"]);
    expect(result.boards[0].units[1]).toEqual({ unit: "U2", items: ["I1", "I2"] });
    expect(result.boards[0].stats).toEqual({ games: 120, avgPlace: 4.4, winRate: 0.15, top4Rate: 0.55 });
    expect(result.boards[0].comp).toBe("U2TFTSet18");
    // A sub-group names the group whose games include its own.
    expect(result.boards[1]).toMatchObject({ comp: "U3TFTSet18", within: "U2TFTSet18" });
    expect(result.totalGames).toBe(6000);
    // The first day the page's numbers cover.
    expect(result.since).toBe("2026-11-05");
  });
});

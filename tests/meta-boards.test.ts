import { describe, expect, it } from "vitest";
import { ownerEmblemFlags } from "../scripts/lib/meta-comps.mjs";
import {
  applyOwnerRulings,
  fromMetaTft,
  fromTacticsTools,
  fromTftAcademy,
  jaccard,
  LEVEL_GUIDE_SOURCE,
  mergeBoards,
  parseStyle,
  rerollLevelOf,
  resolveGuide,
  SAME_BOARD_OVERLAP,
  savedPatch,
  setMismatch,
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
    const mt = { ...board(0, "U3", ["U1", "U2", "U3"]), rerollLevel: 7 };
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
      style: { kind: "reroll", carryCost: 3 },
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
    const tagged = mergeBoards([sources[0], { name: "MetaTFT", boards: [{ ...board(0, "U3", ["U1", "U2", "U3"]), rerollLevel: 5 }] }], catalog, { rollLevelFor });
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
    ["4-Cost Fast 8", { kind: "fast-level", level: 8, carryCost: 4 }],
    ["Fast 9", { kind: "fast-level", level: 9 }],
    ["2-Cost Reroll", { kind: "reroll", carryCost: 2 }],
    ["3-Cost Reroll", { kind: "reroll", carryCost: 3 }],
    ["1-Cost Reroll", { kind: "reroll", carryCost: 1 }],
    ["Lose Streak", { kind: "other" }],
  ])("reads %s", (raw, parsed) => {
    expect(parseStyle(raw)).toEqual(parsed);
  });

  it("reads slow-roll shapes and returns null for an empty style", () => {
    expect(parseStyle("Slow Roll 7")).toEqual({ kind: "slow-roll", level: 7 });
    expect(parseStyle("3-Cost Slow Roll")).toEqual({ kind: "slow-roll", carryCost: 3 });
    expect(parseStyle("")).toBeNull();
    expect(parseStyle(undefined)).toBeNull();
  });
});

describe("source readers", () => {
  it("reads TFT Academy guides in the site's display order (never by tier letter), never their board spaces or titles", () => {
    const guide = (tier: string, displayIndex: number, carry: string) => ({
      tier,
      displayIndex,
      title: `Their Title ${carry}`,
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
    // The A-tier guide sits later on the page: the display position decides, the tier letter does not.
    const body = JSON.stringify({ guides: [guide("A", 5, "U2"), guide("B", 0, "U1")] });
    const page = `<html><head><script type="application/json" data-sveltekit-fetched data-url="/api/tierlist/comps?set=18" data-ttl="300">${JSON.stringify({ status: 200, statusText: "", headers: {}, body })}</script></head><body><script>kit.start(app, { data: [{ type: "data", data: { patch: "18.6" } }] });</script></body></html>`;

    const result = fromTftAcademy(page);
    expect(result.patch).toBe("18.6");
    expect(result.sets).toEqual([18]);
    expect(result.boards.map((b) => b.carry)).toEqual(["U1", "U2"]);
    // The guide's boardIndex is never read (owner, 2026-11-16: positioning is our own, lib/boards/positioning).
    expect(result.boards[0].units[0]).toEqual({ unit: "U1", stars: 2, items: ["I1"] });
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
    expect(JSON.stringify(result)).not.toContain("Their Title");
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
    expect(result.boards[0]).toMatchObject({ comp: "7001", rerollLevel: 7, stats: { games: 200, avgPlace: 1, winRate: 1, top4Rate: 1 } });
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

describe("mergeBoards promote", () => {
  const guide = { style: "4-Cost Fast 8", difficulty: "MEDIUM", early: [], late: [], carousel: [], augmentKinds: [] };
  const sources = () => [
    {
      name: "TFT Academy",
      boards: [
        { ...board(0, "U3", ["U1", "U2", "U3", "U4"]), sourceId: "g1", guide },
        { ...board(1, "U6", ["U5", "U6", "U7"]), sourceId: "g2", guide },
        { ...board(2, "U8", ["U8", "U2", "U7"]), sourceId: "g3", guide },
      ],
    },
    { name: "MetaTFT", boards: [board(0, "U3", ["U1", "U2", "U3", "U4"])] },
  ];

  it("adds a one-site guide whose comp the meta database agrees on, after every other board, so no id moves", () => {
    const plain = mergeBoards(sources(), catalog, { perStyle: 0 });
    expect(plain.boards.map((b) => b.carry)).toEqual(["U3"]);
    const promoted = mergeBoards(sources(), catalog, { perStyle: 0, promote: [["g2"]] });
    expect(promoted.boards.map((b) => b.carry)).toEqual(["U3", "U6"]);
    expect(promoted.promoted).toBe(1);
    expect(promoted.boards[1].guide).toBeDefined();
  });

  it("never promotes a comp one of whose guides is saved already, nor one the skip list leaves out", () => {
    expect(mergeBoards(sources(), catalog, { perStyle: 0, promote: [["g1", "g3"]] }).boards.map((b) => b.carry)).toEqual(["U3"]);
    expect(mergeBoards(sources(), catalog, { perStyle: 0, promote: [["g2"]], skip: { u6: "fails a check" } }).boards.map((b) => b.carry)).toEqual(["U3"]);
  });
});

describe("mergeBoards heavily played comps", () => {
  const guide = { style: "4-Cost Fast 8", difficulty: "MEDIUM", early: [], late: [], carousel: [], augmentKinds: [] };
  const sources = () => [
    { name: "TFT Academy", boards: [{ ...board(0, "U3", ["U1", "U2", "U3", "U4"]), sourceId: "g1", guide }] },
    {
      name: "MetaTFT",
      boards: [{ ...board(0, "U3", ["U1", "U2", "U3", "U4"]), comp: "m1" }],
      comps: [
        { ...board(1, "U3", ["U1", "U3", "U4", "U7"], { U3: ["I1"] }), comp: "m2" },
        { ...board(2, "U4", ["U1", "U2", "U3", "U4"]), comp: "m3" },
        { ...board(3, "U4", ["U1", "U2", "U3", "U4", "U5"]), comp: "m4" },
        { ...board(4, "U6", ["U5", "U6", "U7"]), comp: "m5", rerollLevel: 7 },
      ],
    },
  ];
  const fast8 = { family: "fast" as const, level: 8 };

  it("builds a comp's board from its own record, even an unlisted one, after every other board", () => {
    const r = mergeBoards(sources(), catalog, { perStyle: 0, promote: [{ comp: "u6-reroll-7", ids: ["m5"], style: { family: "reroll", level: 7 }, difficulty: "EASY", styleFrom: ["MetaTFT"], difficultyFrom: ["MetaTFT"] }] });
    expect(r.boards.map((b) => b.id)).toEqual(["u3", "u6"]);
    expect(r.boards[1].guide).toMatchObject({ from: "MetaTFT", style: { kind: "reroll", carryCost: 5 }, difficulty: "EASY", early: [], styleFrom: ["MetaTFT"] });
    expect(r.boards[1].rollLevel).toEqual({ level: 7, from: "MetaTFT" });
    expect(r.played).toEqual([{ comp: "u6-reroll-7", id: "u6" }]);
  });

  it("folds a comp with a saved board's carry and play style into it as a variant", () => {
    const r = mergeBoards(sources(), catalog, { perStyle: 0, promote: [{ comp: "u3-fast-8-2", ids: ["m2"], style: fast8 }] });
    expect(r.boards[1]).toMatchObject({ id: "u3-2", variantOf: "u3" });
    expect(r.played).toEqual([{ comp: "u3-fast-8-2", id: "u3-2", variantOf: "u3" }]);
  });

  it("skips the same units with the same play style as a second take, but keeps them levelled another way", () => {
    const same = mergeBoards(sources(), catalog, { perStyle: 0, promote: [{ comp: "u4-fast-8", ids: ["m4"], style: fast8 }] });
    expect(same.boards.map((b) => b.id)).toEqual(["u3"]);
    expect(same.played[0]).toMatchObject({ comp: "u4-fast-8", id: null, reason: expect.stringContaining("u3") });
    const other = mergeBoards(sources(), catalog, { perStyle: 0, promote: [{ comp: "u4-fast-9", ids: ["m3"], style: { family: "fast", level: 9 } }] });
    expect(other.boards.map((b) => b.id)).toEqual(["u3", "u4"]);
  });

  it("says why a comp was not saved when it is over the cap or on no fetched site", () => {
    const r = mergeBoards(sources(), catalog, { perStyle: 0, max: 1, promote: [{ comp: "a", ids: ["m5"], style: fast8 }] });
    expect(r.played).toEqual([{ comp: "a", id: null, reason: "over the cap of 1 boards" }]);
    const none = mergeBoards(sources(), catalog, { perStyle: 0, promote: [{ comp: "b", ids: ["zzz"], style: fast8 }] });
    expect(none.played).toEqual([{ comp: "b", id: null, reason: "none of its records is on a fetched site" }]);
  });
});

describe("a source's saved patch", () => {
  const context = { setNumber: 18, currentPatch: "18.6", clientNow: "16.22" };
  it("keeps a set-style patch, maps the saved files' client number to the current patch, and keeps any other client number apart", () => {
    expect(savedPatch("18.6", context)).toEqual({ patch: "18.6" });
    expect(savedPatch("16.22", context)).toEqual({ patch: "18.6", clientVersion: "16.22" });
    expect(savedPatch("16.21", context)).toEqual({ clientVersion: "16.21" });
    expect(savedPatch(null, context)).toEqual({});
  });
});

describe("setMismatch", () => {
  it("accepts the asked set in any label a site gives", () => {
    for (const label of ["TFTSet18", 18, "18.7"]) expect(setMismatch("Site", 18, label)).toBeNull();
  });

  it("says plainly that a coming set has no data on the site yet", () => {
    expect(setMismatch("MetaTFT", 19, "18.7")).toMatch(/^no Set 19 data on MetaTFT yet \(it is on Set 18\)/);
    expect(setMismatch("tactics.tools", 19, "TFTSet18")).toMatch(/^no Set 19 data on tactics\.tools yet/);
  });

  it("stops on an older set or an unknown one", () => {
    expect(setMismatch("Site", 17, "TFTSet18")).toBe("Site is on Set 18, not Set 17. Nothing saved.");
    expect(setMismatch("Site", 18, null)).toMatch(/does not say which set/);
  });
});

describe("owner rulings", () => {
  const saved = (id: string, carry: string, extra: Record<string, unknown> = {}) => ({ id, carry, units: [{ unit: carry, items: [] }], seenOn: ["X"], popularity: 1, ...extra });

  it("makes a board a version of another carry's main board and fills a difficulty no source gives", () => {
    const boards = [saved("a", "A", { guide: { difficulty: "HARD" } }), saved("m", "M", { guide: { difficulty: null } })];
    const out = applyOwnerRulings(boards, { m: { variantOf: "a", difficulty: "EASY" }, gone: { difficulty: "EASY" } });
    expect(boards[1]).toMatchObject({ variantOf: "a", guide: { difficulty: "EASY", difficultyFrom: ["owner"] } });
    expect(out).toEqual({ applied: ["m is a version of a", "m difficulty EASY"], refused: [], stale: ["gone"] });
  });

  it("leaves a nickname out of the boards (read at load time), lists one for a lost id as stale and refuses a blank one", () => {
    const boards = [saved("a", "A"), saved("b", "B")];
    const before = structuredClone(boards);
    const out = applyOwnerRulings(boards, { a: { name: "Nick" }, b: { name: " " }, gone: { name: "Lost" } });
    expect(boards).toEqual(before);
    expect(out).toEqual({ applied: [], refused: [{ id: "b", reason: "name: the nickname is blank" }], stale: ["gone"] });
  });

  it("never overrides a source's difficulty and refuses chains", () => {
    const boards = [saved("a", "A", { variantOf: "b" }), saved("b", "B"), saved("m", "M", { guide: { difficulty: "MEDIUM" } })];
    const out = applyOwnerRulings(boards, { m: { variantOf: "a", difficulty: "EASY" }, b: { variantOf: "m" } });
    expect(boards[2]).toMatchObject({ guide: { difficulty: "MEDIUM" } });
    expect((boards[2] as { variantOf?: string }).variantOf).toBeUndefined();
    expect((boards[1] as { variantOf?: string }).variantOf).toBeUndefined();
    expect(out.refused.map((r) => r.id)).toEqual(["m", "b"]);
  });

  it("flags an owner's required emblem only on stats records that see it", () => {
    const file = {
      comps: [
        { boardId: "a", records: [{ emblems: [] }, { stats: { games: 9 }, emblems: [{ item: "E", share: 0.76 }] }] },
        { boardId: "b", records: [{ stats: { games: 9 }, emblems: [] }] },
      ],
    };
    const lines = ownerEmblemFlags(file, { a: { emblemRequired: ["E"] }, b: { emblemRequired: ["E"] } });
    expect(file.comps[0].records[1].emblems[0]).toEqual({ item: "E", share: 0.76, required: true, requiredBy: "owner" });
    expect(lines[1]).toMatch(/not flagged/);
  });
});

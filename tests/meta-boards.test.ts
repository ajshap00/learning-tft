import { describe, expect, it } from "vitest";
import {
  fromMetaTft,
  fromTacticsTools,
  fromTftAcademy,
  jaccard,
  mergeBoards,
  SAME_BOARD_OVERLAP,
  unflattenDevalue,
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

  it("falls back to another source's version when one does not resolve, and drops a board none resolves", () => {
    const { boards, dropped } = mergeBoards(
      [
        { name: "A", boards: [board(0, "U3", ["U1", "U2", "U3", "Summon"]), board(1, "U6", ["U5", "U6", "U7", "Nope"])] },
        { name: "B", boards: [board(0, "U3", ["U1", "U2", "U3"]), board(1, "U6", ["U5", "U6", "U7"], { U6: ["Bad"] })] },
      ],
      catalog,
    );
    expect(boards).toHaveLength(1);
    expect(boards[0].units.map((u) => u.unit)).toEqual(["U1", "U2", "U3"]);
    expect(dropped).toHaveLength(1);
    expect(dropped[0].carry).toBe("U6");
  });

  it("skips a second take on a kept board and caps the list", () => {
    const sources = [
      { name: "A", boards: [board(0, "U1", ["U1", "U2", "U3", "U4", "U5"]), board(1, "U1", ["U1", "U2", "U3", "U4", "U7"])] },
      { name: "B", boards: [board(0, "U1", ["U1", "U2", "U3", "U4", "U5"]), board(1, "U1", ["U1", "U2", "U3", "U4", "U7"])] },
    ];
    const result = mergeBoards(sources, catalog);
    expect(result.boards).toHaveLength(1);
    expect(result.variants).toBe(1);
    expect(mergeBoards(sources, catalog, { max: 0 }).boards).toHaveLength(0);
  });
});

describe("source readers", () => {
  it("rebuilds SvelteKit's flat data", () => {
    expect(unflattenDevalue([{ a: 1, b: 2 }, "x", [3, 4], 5, true])).toEqual({ a: "x", b: [5, true] });
  });

  it("reads TFT Academy guides in tier then page order, with spaces", () => {
    const guide = (tier: string, displayIndex: number, carry: string) => ({
      tier,
      displayIndex,
      isPublic: true,
      set: 18,
      mainChampion: { apiName: carry },
      finalComp: [{ apiName: carry, boardIndex: 22, items: ["I1"], stars: 2 }],
    });
    /** Encodes a value the way SvelteKit does: every object and array holds indexes. */
    const encode = (value: unknown, out: unknown[]): number => {
      const index = out.length;
      out.push(null);
      if (Array.isArray(value)) out[index] = value.map((v) => encode(v, out));
      else if (value && typeof value === "object")
        out[index] = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v, out)]));
      else out[index] = value;
      return index;
    };
    const flat = (value: unknown) => {
      const out: unknown[] = [];
      encode(value, out);
      return out;
    };
    const nodes = [
      { type: "data", data: flat({ patch: "18.6" }) },
      { type: "data", data: flat({ guides: [guide("B", 0, "U2"), guide("A", 5, "U1")] }) },
    ];

    const result = fromTftAcademy({ nodes });
    expect(result.patch).toBe("18.6");
    expect(result.sets).toEqual([18]);
    expect(result.boards.map((b) => b.carry)).toEqual(["U1", "U2"]);
    expect(result.boards[0].units[0]).toEqual({ unit: "U1", stars: 2, items: ["I1"], hex: { row: 3, col: 1 } });
  });

  it("reads MetaTFT clusters by average place and drops rare ones", () => {
    const cluster = (units: string, count: number, avg: number, carry: string) => ({
      units_string: units,
      overall: { count, avg },
      builds: [{ unit: carry, buildName: ["I1", "I2"] }],
    });
    const result = fromMetaTft({
      results: {
        data: {
          tft_set: "TFTSet18",
          cluster_details: {
            a: cluster("U1, U2", 500, 4.5, "U1"),
            b: cluster("U3, U4", 400, 4.1, "U3"),
            c: cluster("U5, U6", 1, 3.0, "U5"),
          },
        },
      },
    });
    expect(result.sets).toEqual(["TFTSet18"]);
    expect(result.boards.map((b) => b.carry)).toEqual(["U3", "U1"]);
    expect(result.boards[0].units).toEqual([
      { unit: "U3", items: ["I1", "I2"] },
      { unit: "U4", items: [] },
    ]);
  });

  it("reads tactics.tools groups and sub-groups in page order", () => {
    const group = (units: string[], carry: string) => ({
      code: "abcTFTSet18",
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
          initialData: { groups: [{ full: group(["U1", "U2"], "U2"), children: [group(["U3", "U4"], "U3")] }] },
        },
      },
    });
    expect(result.patch).toBe("16.22");
    expect(result.sets).toEqual(["TFTSet18"]);
    expect(result.boards.map((b) => b.carry)).toEqual(["U2", "U3"]);
    expect(result.boards[0].units[1]).toEqual({ unit: "U2", items: ["I1", "I2"] });
  });
});

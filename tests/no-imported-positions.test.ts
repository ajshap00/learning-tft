import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { matchComps } from "../scripts/lib/comp-match.mjs";
import { fromTftAcademy, mergeBoards } from "../scripts/lib/meta-boards.mjs";
import { styleOfLevelling } from "../scripts/lib/sources/record.mjs";

/*
 * No board position is ever imported or saved (owner, 2026-11-16): where
 * units stand is worked out by our own rules (lib/boards/positioning). The
 * fetch path (the TFT Academy reader, the board merge and the comp
 * database) drops any position a source offers, and no data file holds one.
 */

/** Keys that carry a board position whatever their value. */
const POSITION_KEYS = new Set(["hex", "hexes", "boardIndex", "position", "positions"]);

/** Every board position anywhere in a value, with its path: a position key, or a numeric `row` with a `col` beside it. */
function positionKeys(value: unknown, at = "$"): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => positionKeys(v, `${at}[${i}]`));
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    const space = typeof o.row === "number" && "col" in o ? [`${at}.row/col`] : [];
    return [...space, ...Object.entries(o).flatMap(([k, v]) => [...(POSITION_KEYS.has(k) ? [`${at}.${k}`] : []), ...positionKeys(v, `${at}.${k}`)])];
  }
  return [];
}

const spot = { row: 3, col: 1 };

describe("the fetch path never writes board positions", () => {
  it("the TFT Academy reader drops each guide's board spaces", () => {
    const guide = { tier: "A", displayIndex: 0, isPublic: true, set: 18, mainChampion: { apiName: "U1" }, finalComp: [{ apiName: "U1", boardIndex: 22, items: ["I1"], stars: 2 }, { apiName: "U2", boardIndex: 3, items: [] }] };
    const body = JSON.stringify({ guides: [guide] });
    const page = `<script type="application/json" data-sveltekit-fetched data-url="/api/tierlist/comps?set=18">${JSON.stringify({ status: 200, body })}</script>`;
    const result = fromTftAcademy(page);
    expect(result.boards).toHaveLength(1);
    expect(positionKeys(result)).toEqual([]);
  });

  it("the board merge drops positions a source board carries", () => {
    const units = { U1: { key: "U1", cost: 1, melee: true }, U2: { key: "U2", cost: 2, melee: true }, U3: { key: "U3", cost: 3, melee: false } } as Record<string, { key: string; cost: number; melee: boolean }>;
    const catalog = { unit: (id: string) => units[id], item: () => true };
    const board = { order: 0, carry: "U3", units: ["U1", "U2", "U3"].map((unit) => ({ unit, items: [], hex: spot, row: 0, col: 2 })) };
    const { boards } = mergeBoards([{ name: "A", boards: [board] }, { name: "B", boards: [board] }], catalog);
    expect(boards).toHaveLength(1);
    expect(positionKeys(boards)).toEqual([]);
  });

  it("the comp database drops positions a record carries", () => {
    const units: Record<string, { key: string; cost: number; melee: boolean }> = { A: { key: "A", cost: 4, melee: false }, B: { key: "B", cost: 2, melee: true }, C: { key: "C", cost: 3, melee: true } };
    const readers = { guide: { site: "Guide", kind: "guide" }, stats: { site: "Stats", kind: "stats" } };
    const rec = (source: string, id: string) => ({
      source,
      sourceId: id,
      order: 0,
      listed: true,
      carry: "A",
      units: ["A", "B", "C"].map((unit) => ({ unit, items: [], hex: spot })),
      style: styleOfLevelling("Fast 8"),
      difficulty: null,
      emblems: [],
    });
    const { comps } = matchComps([rec("guide", "g1"), rec("stats", "s1")] as unknown as Parameters<typeof matchComps>[0], { unit: (id: string) => units[id] }, readers);
    expect(comps.length).toBeGreaterThan(0);
    expect(positionKeys(comps)).toEqual([]);
  });
});

describe("no data file holds a board position", () => {
  const root = path.join(process.cwd(), "data");
  const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".json"));

  it("checks every JSON data file", () => {
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(positionKeys(JSON.parse(readFileSync(path.join(root, f), "utf8"))), f).toEqual([]);
    }
  });
});

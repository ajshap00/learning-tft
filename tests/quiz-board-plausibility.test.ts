import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { getExampleBoards } from "@/lib/boards";
import { boardAt, walkStageOf } from "@/lib/boards/example-steps";
import { currentSetNumber, getSetLookup, loadSetFile } from "@/lib/sets";
import type { ItemEffectsFile } from "@/lib/sets/lookup";

/*
 * Authored quiz boards that stand for a saved board at a moment must be that
 * board as its stage walk has it then (lib/boards/example-steps `boardAt`),
 * so a late-game picture never fields units the board could not have yet.
 */

type Scenario = { id: string; facts: { round: string; level: number }; board: { unitId: string; stars: number; itemIds?: string[] }[] };

/** Scenario id -> the saved board (meta-boards.json) its board is taken from. */
const FROM_SAVED_BOARD: Record<string, string> = {
  "position-against-the-side": "da-18-sivir",
};

describe("advanced quiz boards taken from a saved board's walk", () => {
  const setNumber = currentSetNumber();
  const lookup = getSetLookup(setNumber)!;
  const scenarios = loadSetFile<{ scenarios: Scenario[] }>("advanced-quiz.json", setNumber).scenarios;
  const boards = getExampleBoards(setNumber);

  for (const [id, boardId] of Object.entries(FROM_SAVED_BOARD)) {
    it(`${id} fields ${boardId} as its walk has it at the moment's round and level`, () => {
      const s = scenarios.find((x) => x.id === id);
      expect(s, id).toBeDefined();
      const b = boards.find((x) => x.id === boardId);
      expect(b, boardId).toBeDefined();
      expect(b!.madeUp).toBe(false);
      const at = boardAt(b!, walkStageOf(s!.facts.round), s!.facts.level);
      expect(at.length, "the walk fills the level").toBe(s!.facts.level);
      expect(s!.board.length).toBe(s!.facts.level);
      const walk = new Map(at.map((p) => [p.unit.id, p]));
      for (const piece of s!.board) {
        expect(lookup.unit(piece.unitId), piece.unitId).toBeTruthy();
        const there = walk.get(piece.unitId);
        expect(there, `${piece.unitId} is on ${boardId} then`).toBeDefined();
        expect(piece.stars, piece.unitId).toBeLessThanOrEqual(there!.stars);
        expect([...(piece.itemIds ?? [])].sort(), piece.unitId).toEqual(there!.items.map((i) => i.id).sort());
      }
    });
  }
});

/*
 * item-effects.json is entered by hand; each number names the MetaTFT row that
 * confirms it. When the cached MetaTFT lookup is present (fetch-set-data
 * saves it in .cache/set-data; gitignored), every row must be there with the
 * same raw value, and every numeric row the item has must be recorded, or be
 * one of the item's saved stats (set-details.json), so no figure the item
 * really has is left out.
 */
describe("item-effects.json numbers agree with the cached MetaTFT rows", () => {
  const setNumber = currentSetNumber();
  const dir = path.join(process.cwd(), ".cache", "set-data");
  const file = existsSync(dir) ? readdirSync(dir).filter((f) => f.includes(`lookups_TFTSet${setNumber}_`)).sort().pop() : undefined;
  const effects = loadSetFile<ItemEffectsFile>("item-effects.json", setNumber);
  const details = loadSetFile<{ items: Record<string, { statValues?: { key: string; value: number }[] }> }>("set-details.json", setNumber);

  it.skipIf(!file)("each recorded row exists with its raw value, and each emblem row is recorded or a saved stat", () => {
    const lookup = JSON.parse(readFileSync(path.join(dir, file!), "utf8")) as {
      items: { apiName: string; curveTable?: Record<string, [number, number][]>; effects?: Record<string, number> }[];
    };
    const byId = new Map(lookup.items.map((i) => [i.apiName, i]));
    const rowsOf = (id: string): Record<string, number> => {
      const item = byId.get(id);
      const out: Record<string, number> = {};
      for (const [row, v] of Object.entries(item?.curveTable ?? {})) if (typeof v?.[0]?.[1] === "number") out[row] = v[0][1];
      for (const [row, v] of Object.entries(item?.effects ?? {})) if (typeof v === "number") out[row] = v;
      return out;
    };
    for (const [id, entry] of Object.entries(effects.items ?? {})) {
      const rows = rowsOf(id);
      const recorded = Object.values(entry.numbers ?? {});
      for (const n of recorded) {
        if (n.row === null) continue;
        expect(rows[n.row], `${id} ${n.row}`).toBe(n.raw);
      }
      if (!entry.effect) continue;
      // Emblems: every row is recorded, or is a saved stat (a 1.1 multiplier shows as 10).
      const stats = details.items[id]?.statValues ?? [];
      const asStat = (raw: number) => [raw, Math.round((raw - 1) * 100), Math.round(raw * 100)];
      const missing = Object.entries(rows).filter(
        ([row, raw]) => !recorded.some((n) => n.row === row) && !stats.some((s) => asStat(raw).includes(s.value)),
      );
      expect(missing.map(([row]) => `${id} ${row}`)).toEqual([]);
    }
  });
});

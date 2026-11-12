import { describe, expect, it } from "vitest";
import { boardStages } from "@/lib/lessons/board-stages";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";

const catalog = getCatalog(getSetLookup(currentSetNumber())!);

describe("board stages from set data", () => {
  const result = boardStages(catalog)!;

  it("finds an early, mid and late board", () => {
    expect(result).not.toBeNull();
    expect(result.stages.map((s) => s.id)).toEqual(["early", "mid", "late"]);
  });

  it("grows the board: more units each step, pricier units later", () => {
    const [early, mid, late] = result.stages;
    expect(early.pieces.length).toBeLessThan(mid.pieces.length);
    expect(mid.pieces.length).toBeLessThan(late.pieces.length);
    expect(early.pieces.every((p) => p.unit.cost <= 2)).toBe(true);
    expect(mid.pieces.filter((p) => p.added).every((p) => p.unit.cost >= 3)).toBe(true);
    expect(late.pieces.filter((p) => p.added).every((p) => p.unit.cost >= 4)).toBe(true);
    expect(early.active.map((t) => t.id)).toContain(result.trait.id);
    expect(early.pieces.some((p) => p.stars === 2)).toBe(true);
  });

  it("swaps a few units at a time and keeps the rest on their spaces", () => {
    for (let i = 1; i < result.stages.length; i++) {
      const before = result.stages[i - 1];
      const now = result.stages[i];
      expect(now.removed.length).toBeGreaterThan(0);
      expect(now.removed.length).toBeLessThanOrEqual(2);
      const kept = now.pieces.filter((p) => !p.added);
      expect(kept.length).toBe(before.pieces.length - now.removed.length);
      for (const p of kept) {
        const was = before.pieces.find((b) => b.unit.id === p.unit.id)!;
        expect([p.row, p.col]).toEqual([was.row, was.col]);
      }
      for (const r of now.removed) expect(now.pieces.some((p) => p.unit.id === r.id)).toBe(false);
    }
  });

  it("puts every unit on its own space on the board, melee in front and ranged behind", () => {
    for (const stage of result.stages) {
      const spaces = new Set(stage.pieces.map((p) => `${p.row}-${p.col}`));
      expect(spaces.size).toBe(stage.pieces.length);
      expect(new Set(stage.pieces.map((p) => p.unit.id)).size).toBe(stage.pieces.length);
      for (const p of stage.pieces) {
        expect(p.col).toBeGreaterThanOrEqual(0);
        expect(p.col).toBeLessThan(7);
        expect(p.unit.ranged ? p.row >= 2 : p.row <= 1).toBe(true);
      }
      expect(stage.pieces.some((p) => p.unit.id === stage.carryId)).toBe(true);
    }
  });

  it("is the same every time", () => {
    expect(JSON.stringify(boardStages(catalog))).toBe(JSON.stringify(result));
  });
});

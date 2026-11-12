import { describe, expect, it } from "vitest";
import { STARTER_MAX_COST, activeTraits, starterBoards } from "@/lib/lessons/starter-boards";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";

const catalog = getCatalog(getSetLookup(currentSetNumber())!);

describe("starter boards from set data", () => {
  const boards = starterBoards(catalog);

  it("finds two or three example boards, each switching its own trait on", () => {
    expect(boards.length).toBeGreaterThanOrEqual(2);
    expect(boards.length).toBeLessThanOrEqual(3);
    for (const board of boards) {
      expect(board.active.map((t) => t.id)).toContain(board.trait.id);
      const own = board.active.find((t) => t.id === board.trait.id)!;
      expect(own.count).toBeGreaterThanOrEqual(own.breakpoint);
    }
  });

  it("uses cheap units only, tanks in front, ranged behind, a mix of both, no repeats", () => {
    for (const board of boards) {
      const ids = board.pieces.map((p) => p.unit.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(board.pieces.every((p) => p.unit.cost <= STARTER_MAX_COST)).toBe(true);
      expect(board.pieces.every((p) => p.unit.traits.some((t) => t.id === board.trait.id))).toBe(true);
      for (const p of board.pieces) expect(p.row).toBe(p.unit.ranged ? 3 : 0);
      expect(board.pieces.some((p) => p.unit.ranged)).toBe(true);
      expect(board.pieces.some((p) => !p.unit.ranged)).toBe(true);
      for (const p of board.pieces) expect(p.col).toBeGreaterThanOrEqual(0);
      for (const p of board.pieces) expect(p.col).toBeLessThan(7);
    }
  });

  it("is the same every time and the boards differ from each other", () => {
    expect(starterBoards(catalog).map((b) => b.trait.id)).toEqual(boards.map((b) => b.trait.id));
    expect(new Set(boards.map((b) => b.trait.id)).size).toBe(boards.length);
  });

  it("counts a trait only at its reached breakpoint", () => {
    const trait = { id: "T", name: "T", iconUrl: null, breakpoints: [2, 4], summary: "", steps: [], unitIds: [] };
    const unit = (id: string) => ({
      id,
      name: id,
      cost: 1,
      portraitUrl: null,
      splashUrl: null,
      traits: [{ id: "T", name: "T" }],
      ranged: false,
      mana: null,
      ability: null,
    });
    expect(activeTraits([unit("a")], [trait])).toEqual([]);
    expect(activeTraits([unit("a"), unit("b"), unit("c")], [trait])).toEqual([
      { id: "T", name: "T", iconUrl: null, count: 3, breakpoint: 2, tier: "bronze", breakpoints: [2, 4] },
    ]);
  });
});

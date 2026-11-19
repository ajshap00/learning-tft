import { describe, expect, it } from "vitest";
import { dropSameUnitBoards, keepBoardIds } from "@/scripts/lib/meta-boards.mjs";

type Board = Parameters<typeof keepBoardIds>[0][number];
const board = (id: string, carry: string, units: string[], extra: Partial<Board> = {}): Board => ({ id, carry, units: units.map((unit) => ({ unit, items: [] })), seenOn: [], popularity: 0, ...extra });

describe("board ids stay with their board across runs", () => {
  it("swaps ids back when two boards of one carry swap popularity, and moves variantOf with them", () => {
    const previous = [board("x", "X", ["X", "A", "B", "C"]), board("x-2", "X", ["X", "D", "E", "F"])];
    const boards = [board("x", "X", ["X", "D", "E", "F"]), board("x-2", "X", ["X", "A", "B", "C"], { variantOf: "x" })];
    const renames = keepBoardIds(boards, previous);
    expect(renames).toEqual({ x: "x-2", "x-2": "x" });
    expect(boards.map((b) => [b.id, b.units[1].unit, b.variantOf])).toEqual([
      ["x-2", "D", undefined],
      ["x", "A", "x-2"],
    ]);
  });

  it("never gives a new board an id the last run used for a different board", () => {
    const previous = [board("y", "Y", ["Y", "A", "B", "C"])];
    const boards = [board("y", "Y", ["Y", "P", "Q", "R"])];
    expect(keepBoardIds(boards, previous)).toEqual({ y: "y-2" });
    expect(boards[0].id).toBe("y-2");
  });

  it("leaves ids alone when nothing moved", () => {
    const previous = [board("z", "Z", ["Z", "A"])];
    const boards = [board("z", "Z", ["Z", "A"])];
    expect(keepBoardIds(boards, previous)).toEqual({});
  });
});

describe("a board that repeats another board's units", () => {
  it("is dropped, keeping the one with a guide, and variants follow the kept board", () => {
    const boards = [
      board("m", "M", ["M", "A", "B"]),
      board("m-2", "M", ["B", "A", "M"], { guide: { from: "site" } as Board["guide"] }),
      board("m-3", "M", ["M", "A", "C"], { variantOf: "m" }),
    ];
    expect(dropSameUnitBoards(boards)).toEqual({ m: "m-2" });
    expect(boards.map((b) => b.id)).toEqual(["m-2", "m-3"]);
    expect(boards[1].variantOf).toBe("m-2");
  });
});

import { describe, expect, it } from "vitest";
import { DRAG_THRESHOLD, dropId, movedEnough, parseDrop } from "@/lib/game/drag";

describe("movedEnough", () => {
  it("treats a small wobble as a click and a longer move as a drag", () => {
    expect(movedEnough({ x: 10, y: 10 }, { x: 13, y: 12 })).toBe(false);
    expect(movedEnough({ x: 10, y: 10 }, { x: 10 + DRAG_THRESHOLD, y: 10 })).toBe(true);
    expect(movedEnough({ x: 0, y: 0 }, { x: 4, y: 4 })).toBe(false);
    expect(movedEnough({ x: 0, y: 0 }, { x: 5, y: 5 })).toBe(true);
  });
  it("takes its own threshold", () => {
    expect(movedEnough({ x: 0, y: 0 }, { x: 0, y: 3 }, 2)).toBe(true);
  });
});

describe("drop ids", () => {
  it("round-trips every kind of target", () => {
    for (const target of [{ at: "board", row: 3, col: 6 }, { at: "bench", slot: 8 }, { at: "sell" }] as const) {
      expect(parseDrop(dropId(target))).toEqual(target);
    }
    expect(dropId({ at: "board", row: 0, col: 2 })).toBe("board:0:2");
  });
  it("reads anything else as no target", () => {
    expect(parseDrop(null)).toBeNull();
    expect(parseDrop(undefined)).toBeNull();
    expect(parseDrop("")).toBeNull();
    expect(parseDrop("board:1")).toBeNull();
    expect(parseDrop("bench:x")).toBeNull();
    expect(parseDrop("shop")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { boardStagesFrom } from "@/lib/lessons/board-stages";
import { pickExamples } from "@/lib/lessons/example-needs";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { teachingBoards } from "@/lib/sets/demo-screen";

const lookup = getSetLookup(currentSetNumber())!;
const board = pickExamples(teachingBoards(lookup), getCatalog(lookup).components)["board-stages"]!;

describe("board stages: one recommended board at three points", () => {
  const result = boardStagesFrom(board);
  const [early, mid, late] = result.stages;

  it("walks early, mid and late of one saved board", () => {
    expect(result.board.id).toBe(board.id);
    expect(result.stages.map((s) => s.id)).toEqual(["early", "mid", "late"]);
    expect(early.pieces.length).toBeLessThan(mid.pieces.length);
    expect(mid.pieces.length).toBeLessThan(late.pieces.length);
  });

  it("shows a real transition: early units make way, dearer units come in, the items move from the early holder to the carry", () => {
    expect(early.stage).toBe(2);
    expect(mid.stage!).toBeGreaterThan(early.stage!);
    expect(late.stage!).toBeGreaterThanOrEqual(mid.stage!);
    const removed = [...mid.removed, ...late.removed].filter((u) => board.early.pieces.some((p) => p.unit.id === u.id));
    expect(removed.length).toBeGreaterThanOrEqual(2);
    expect(Math.max(...late.pieces.map((p) => p.unit.cost))).toBeGreaterThanOrEqual(Math.min(...early.pieces.map((p) => p.unit.cost)) + 2);
    expect(early.carryId).toBe(board.holderId);
    expect(early.pieces.find((p) => p.unit.id === board.holderId)!.items.length).toBeGreaterThan(0);
    expect(board.holderId).not.toBe(board.carryId);
    expect(late.carryId).toBe(board.carryId);
    expect(late.pieces.find((p) => p.unit.id === board.carryId)!.items.length).toBe(3);
    for (const stage of result.stages) expect(stage.pieces.some((p) => !p.unit.ranged), `${stage.id} has a front line`).toBe(true);
  });

  it("is the guide's early board, the board once its swaps are done and the saved final board, unit for unit", () => {
    const same = (stage: typeof early, step: typeof board.early) =>
      expect(stage.pieces.map((p) => [p.unit.id, p.row, p.col, p.stars, p.items.map((i) => i.id)])).toEqual(
        step.pieces.map((p) => [p.unit.id, p.row, p.col, p.stars, p.items.map((i) => i.id)]),
      );
    same(early, board.early);
    same(mid, board.transition);
    same(late, board.final);
  });

  it("outlines units new at each step and lists the ones that went", () => {
    for (let i = 1; i < result.stages.length; i++) {
      const before = new Set(result.stages[i - 1].pieces.map((p) => p.unit.id));
      const now = result.stages[i];
      for (const p of now.pieces) expect(p.added).toBe(!before.has(p.unit.id));
      const ids = new Set(now.pieces.map((p) => p.unit.id));
      expect(now.removed.map((u) => u.id).sort()).toEqual([...before].filter((id) => !ids.has(id)).sort());
    }
    expect(early.pieces.every((p) => !p.added)).toBe(true);
  });

  it("lists the switched-on traits of each step and hands the items to the carry once it is there", () => {
    for (const stage of result.stages) {
      const step = stage.id === "early" ? board.early : stage.id === "mid" ? board.transition : board.final;
      expect(stage.active.map((t) => t.id)).toEqual(step.traits.filter((t) => t.active).map((t) => t.id));
    }
    expect(late.carryId).toBe(board.carryId);
  });
});

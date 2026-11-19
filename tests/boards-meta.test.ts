import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { BOARD_META, BOARD_STRENGTH } from "@/config/boards";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { metaBoards, metaScore, type MetaCandidate } from "@/lib/boards/meta";

const strong = (id: string, avgPlace: number | null, winRate: number | null = 0.125): MetaCandidate => ({ id, strength: "strong", avgPlace, winRate });

describe("Meta row ranking (config/boards.ts BOARD_META)", () => {
  it("scores places better than 4.5 plus weighted 1st places above one in eight", () => {
    expect(metaScore({ avgPlace: 4.5, winRate: 0.125 })).toBe(0);
    expect(metaScore({ avgPlace: 4.2, winRate: 0.125 })).toBeCloseTo(0.3);
    // The win weight is the Strong rule's own exchange rate: a board on either Strong line scores the same.
    const onPlaceLine = metaScore({ avgPlace: BOARD_STRENGTH.strongAvgPlace, winRate: 0.125 })!;
    const onWinLine = metaScore({ avgPlace: 4.5, winRate: BOARD_STRENGTH.strongWinRate })!;
    expect(onWinLine).toBeCloseTo(onPlaceLine);
    expect(BOARD_META.winWeight).toBeCloseTo(4.29, 2);
  });

  it("orders best first, trading average place against 1st-place rate", () => {
    const ids = metaBoards([strong("steady", 4.2, 0.1), strong("winner", 4.4, 0.21), strong("plain", 4.3, 0.125)]);
    // steady 0.3 - 0.107 = 0.193; winner 0.1 + 0.364 = 0.464; plain 0.2.
    expect(ids).toEqual(["winner", "plain", "steady"]);
  });

  it("keeps at most five", () => {
    const many = Array.from({ length: 8 }, (_, i) => strong(`b${i}`, 4.1 + i * 0.02));
    expect(metaBoards(many)).toEqual(["b0", "b1", "b2", "b3", "b4"]);
    expect(metaBoards(many.slice(0, 3))).toHaveLength(3);
    expect(metaBoards([])).toEqual([]);
  });

  it("leaves out boards with no numbers and boards that are not Strong", () => {
    const ids = metaBoards([
      strong("none", null, null),
      { id: "playable", strength: "playable", avgPlace: 4.4, winRate: 0.3 },
      { id: "unrated", strength: "unrated", avgPlace: null, winRate: null },
      strong("ok", 4.3),
    ]);
    expect(ids).toEqual(["ok"]);
  });

  it("counts a missing 1st-place rate as the one-in-eight average", () => {
    expect(metaScore({ avgPlace: 4.3, winRate: null })).toBeCloseTo(0.2);
    expect(metaBoards([strong("rate", 4.3, 0.13), strong("norate", 4.3, null)])).toEqual(["rate", "norate"]);
  });

  it("breaks ties by average place, then id, whatever order they come in", () => {
    // Same score: 0.15 + w x 0 and 0 + w x 0.035.
    const tied = [strong("z-win", 4.5, BOARD_STRENGTH.strongWinRate), strong("a-place", BOARD_STRENGTH.strongAvgPlace), strong("b-same", 4.3), strong("a-same", 4.3)];
    const ids = metaBoards(tied);
    expect(ids.slice(0, 2)).toEqual(["a-same", "b-same"]);
    expect(ids.indexOf("a-place")).toBeLessThan(ids.indexOf("z-win"));
    expect(metaBoards(tied.slice().reverse())).toEqual(ids);
  });

  it("the saved set's Meta row: up to five Strong main boards, their order only", () => {
    const data = getRecommendedBoards();
    const db = getMetaDatabase();
    const page = boardsPage(data?.boards ?? [], db?.records ?? []);
    expect(page.meta.length).toBeLessThanOrEqual(BOARD_META.size);
    expect(new Set(page.meta).size).toBe(page.meta.length);
    for (const id of page.meta) {
      expect(page.mains).toContain(id);
      expect(page.tiles.find((t) => t.cardId === id)?.tier).toBe("strong");
    }
    expect(page.meta.every((id) => typeof id === "string")).toBe(true);
  });
});

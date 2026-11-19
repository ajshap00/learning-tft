import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { BOARD_META, BOARD_STRENGTH } from "@/config/boards";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { metaBoards, type MetaCandidate } from "@/lib/boards/meta";

const strong = (id: string, avgPlace: number | null): MetaCandidate => ({ id, strength: "strong", avgPlace });

describe("Meta row ranking (config/boards.ts BOARD_META)", () => {
  it("orders Strong boards by average place, best (lowest) first", () => {
    expect(metaBoards([strong("mid", 4.25), strong("best", 4.1), strong("last", 4.3)])).toEqual(["best", "mid", "last"]);
  });

  it("keeps at most five", () => {
    const many = Array.from({ length: 8 }, (_, i) => strong(`b${i}`, 4.1 + i * 0.02));
    expect(metaBoards(many)).toEqual(["b0", "b1", "b2", "b3", "b4"]);
    expect(metaBoards(many.slice(0, 3))).toHaveLength(3);
    expect(metaBoards([])).toEqual([]);
    expect(BOARD_META.size).toBe(5);
  });

  it("leaves out boards with no numbers and boards that are not Strong", () => {
    const ids = metaBoards([
      strong("none", null),
      { id: "playable", strength: "playable", avgPlace: 4.31 },
      { id: "unrated", strength: "unrated", avgPlace: null },
      strong("ok", BOARD_STRENGTH.strongAvgPlace),
    ]);
    expect(ids).toEqual(["ok"]);
  });

  it("breaks ties by id, whatever order they come in", () => {
    const tied = [strong("b-same", 4.2), strong("z-best", 4.1), strong("a-same", 4.2)];
    expect(metaBoards(tied)).toEqual(["z-best", "a-same", "b-same"]);
    expect(metaBoards(tied.slice().reverse())).toEqual(["z-best", "a-same", "b-same"]);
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

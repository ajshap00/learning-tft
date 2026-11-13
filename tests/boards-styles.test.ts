import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { styleGroup, styleGroups } from "@/lib/boards/styles";

describe("style groups", () => {
  it("names each group from the guide style and the saved reroll level, in our own words", () => {
    expect(styleGroup({ raw: "Fast 9", kind: "fast-level", level: 9 }, null)).toEqual({ id: "fast-9", label: "Fast 9" });
    expect(styleGroup({ raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 }, null)).toEqual({ id: "fast-8", label: "Fast 8" });
    expect(styleGroup({ raw: "3-Cost Reroll", kind: "reroll", carryCost: 3 }, 7)).toEqual({ id: "reroll-7-3", label: "Level 7 reroll (3-cost carry)" });
    expect(styleGroup({ raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, null)).toEqual({ id: "reroll-2", label: "Reroll (2-cost carry)" });
    expect(styleGroup({ raw: "Slow Roll 7", kind: "slow-roll", level: 7 }, null)).toEqual({ id: "slow-roll-7", label: "Slow roll at level 7" });
    expect(styleGroup({ raw: "Lose Streak", kind: "other" }, null)).toEqual({ id: "other", label: "Other boards" });
    expect(styleGroup(null, null)).toEqual({ id: "other", label: "Other boards" });
  });

  it("puts groups with a good first board first, then the easiest, then the bigger, and other boards last", () => {
    const fast8 = styleGroup({ raw: "Fast 8", kind: "fast-level", level: 8 }, null);
    const fast9 = styleGroup({ raw: "Fast 9", kind: "fast-level", level: 9 }, null);
    const reroll = styleGroup({ raw: "3-Cost Reroll", kind: "reroll", carryCost: 3 }, 7);
    const other = styleGroup(null, null);
    const groups = styleGroups([
      { id: "a", style: other, difficulty: "EASY", goodFirst: false, popularity: 1 },
      { id: "b", style: fast9, difficulty: "HARD", goodFirst: false, popularity: 2 },
      { id: "c", style: fast8, difficulty: "MEDIUM", goodFirst: false, popularity: 5 },
      { id: "d", style: fast8, difficulty: null, goodFirst: false, popularity: 3 },
      { id: "e", style: reroll, difficulty: "HARD", goodFirst: true, popularity: 4 },
    ]);
    expect(groups.map((g) => [g.id, g.boardIds])).toEqual([
      ["reroll-7-3", ["e"]],
      ["fast-8", ["d", "c"]],
      ["fast-9", ["b"]],
      ["other", ["a"]],
    ]);
    expect(groups[1].difficulty).toBe(2);
  });

  it("puts every saved board in a named group, each group named once", () => {
    const boards = getRecommendedBoards()?.boards ?? [];
    const groups = styleGroups(boards);
    expect(groups.flatMap((g) => g.boardIds).sort()).toEqual(boards.map((b) => b.id).sort());
    expect(new Set(groups.map((g) => g.label)).size).toBe(groups.length);
    for (const b of boards) expect(b.style.id, b.id).not.toBe("other");
  });
});

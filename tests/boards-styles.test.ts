import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { styleGroup, styleGroups } from "@/lib/boards/styles";
import { variationLabel, type MetaBoardsFile } from "@/lib/boards/derive";
import { baseName } from "@/lib/sets/catalog";
import { loadSetFile } from "@/lib/sets";
import { styleKey, VARIANT_MIN_SHARED } from "../scripts/lib/meta-boards.mjs";

describe("style groups", () => {
  it("names each group from the guide style and the saved reroll level, in our own words", () => {
    expect(styleGroup({ raw: "Fast 9", kind: "fast-level", level: 9 }, null)).toEqual({ id: "fast-9", label: "Fast 9", name: "Fast 9" });
    expect(styleGroup({ raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 }, null)).toMatchObject({ id: "fast-8", label: "Fast 8" });
    expect(styleGroup({ raw: "3-Cost Reroll", kind: "reroll", carryCost: 3 }, 7)).toEqual({
      id: "reroll-7-3",
      label: "Level 7 reroll (3-cost carry)",
      name: "Level 7 reroll",
      note: "3-cost carry",
    });
    expect(styleGroup({ raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, null)).toMatchObject({ id: "reroll-2", label: "Reroll (2-cost carry)" });
    expect(styleGroup({ raw: "Reroll", kind: "reroll" }, 6)).toEqual({ id: "reroll-6", label: "Level 6 reroll", name: "Level 6 reroll" });
    expect(styleGroup({ raw: "Slow Roll 7", kind: "slow-roll", level: 7 }, null)).toMatchObject({ id: "slow-roll-7", label: "Slow roll at level 7" });
    expect(styleGroup({ raw: "Lose Streak", kind: "other" }, null)).toMatchObject({ id: "other", label: "Other boards" });
    expect(styleGroup(null, null)).toMatchObject({ id: "other", label: "Other boards" });
  });

  it("puts groups with a good first board first, then the easiest, then the bigger, and other boards last", () => {
    const fast8 = styleGroup({ raw: "Fast 8", kind: "fast-level", level: 8 }, null);
    const fast9 = styleGroup({ raw: "Fast 9", kind: "fast-level", level: 9 }, null);
    const reroll = styleGroup({ raw: "3-Cost Reroll", kind: "reroll", carryCost: 3 }, 7);
    const other = styleGroup(null, null);
    const base = { goodFirst: false, strength: "playable", variantOf: null } as const;
    const groups = styleGroups([
      { ...base, id: "a", style: other, difficulty: "EASY", popularity: 1 },
      { ...base, id: "b", style: fast9, difficulty: "HARD", popularity: 2 },
      { ...base, id: "c", style: fast8, difficulty: "MEDIUM", popularity: 5 },
      { ...base, id: "d", style: fast8, difficulty: null, popularity: 3 },
      { ...base, id: "e", style: reroll, difficulty: "HARD", goodFirst: true, popularity: 4 },
    ]);
    expect(groups.map((g) => [g.id, g.boardIds])).toEqual([
      ["reroll-7-3", ["e"]],
      ["fast-8", ["d", "c"]],
      ["fast-9", ["b"]],
      ["other", ["a"]],
    ]);
    expect(groups[1].difficulty).toBe(2);
  });

  it("orders a group Strong, Playable, Niche, then by popularity, and leaves variations out", () => {
    const fast8 = styleGroup({ raw: "Fast 8", kind: "fast-level", level: 8 }, null);
    const b = (id: string, popularity: number, strength: "strong" | "playable" | "niche", variantOf: string | null = null) => ({
      id,
      style: fast8,
      difficulty: "MEDIUM" as const,
      goodFirst: false,
      popularity,
      strength,
      variantOf,
    });
    const [group] = styleGroups([b("n", 1, "niche"), b("p", 2, "playable"), b("s2", 4, "strong"), b("s1", 3, "strong"), b("v", 5, "strong", "s1")]);
    expect(group.boardIds).toEqual(["s1", "s2", "p", "n"]);
  });

  it("puts every saved board in a named group, each group named once", () => {
    const boards = getRecommendedBoards()?.boards ?? [];
    const groups = styleGroups(boards);
    expect(groups.flatMap((g) => g.boardIds).sort()).toEqual(boards.filter((b) => !b.variantOf).map((b) => b.id).sort());
    expect(new Set(groups.map((g) => g.label)).size).toBe(groups.length);
    for (const b of boards) expect(b.style.id, b.id).not.toBe("other");
  });

  it("names each saved board's style the way the fetch script keys it", () => {
    const file = loadSetFile<MetaBoardsFile>("meta-boards.json");
    for (const board of file.boards) expect(styleGroup(board.guide?.style, board.rollLevel?.level).id, board.id).toBe(styleKey(board.guide?.style, board.rollLevel?.level));
  });
});

describe("variations", () => {
  const boards = getRecommendedBoards()?.boards ?? [];
  const byId = new Map(boards.map((b) => [b.id, b]));

  it("links a variation only to a main board with the same carry and style and several shared units", () => {
    const linked = boards.filter((b) => b.variantOf);
    expect(linked.length).toBeGreaterThan(0);
    for (const v of linked) {
      const main = byId.get(v.variantOf!)!;
      expect(main.variantOf, v.id).toBeNull();
      expect(main.variants, v.id).toContain(v.id);
      expect(baseName(v.carry.unit.name), v.id).toBe(baseName(main.carry.unit.name));
      expect(v.style.id, v.id).toBe(main.style.id);
      const names = (b: typeof v) => new Set(b.pieces.map((p) => baseName(p.unit.name)));
      const shared = [...names(v)].filter((u) => names(main).has(u)).length;
      expect(shared, v.id).toBeGreaterThanOrEqual(VARIANT_MIN_SHARED);
      expect(v.variation, v.id).toMatch(/\S/);
    }
  });

  it("groups the owner's examples and nothing with a different carry", () => {
    // Owner, 2026-11-13: the two Mama Beak boards, Master Yi with Rengar or Kog'Maw, and the two Ahri boards are one board each.
    const groups = boards.filter((b) => b.variants.length > 0).map((b) => [b.id, ...b.variants]);
    expect(groups).toEqual(
      expect.arrayContaining([
        ["da-18-masteryi-ad", "da-18-masteryi-ad-2"],
        ["da-crimsonraptor18", "da-crimsonraptor18-2"],
        ["da-18-ahri", "da-18-ahri-2"],
      ]),
    );
    expect(byId.get("da-18-masteryi-ad-2")?.variation).toBe("Rengar for Kog'Maw");
  });
});

describe("variationLabel", () => {
  it("names one or two swaps, else the variation's leading trait", () => {
    expect(variationLabel({ units: ["A", "B", "C"], traits: ["T1"] }, { units: ["A", "B", "D"], traits: ["T1"] })).toBe("D for C");
    expect(variationLabel({ units: ["A", "B"], traits: ["T1"] }, { units: ["A", "B", "D"], traits: ["T1"] })).toBe("adds D");
    expect(variationLabel({ units: ["A", "B", "C"], traits: ["T1"] }, { units: ["A", "B"], traits: ["T1"] })).toBe("without C");
    expect(variationLabel({ units: ["A", "B", "C", "D"], traits: ["T1", "T2"] }, { units: ["A", "E", "F", "G"], traits: ["T1", "T3"] })).toBe("T3 team");
  });
});

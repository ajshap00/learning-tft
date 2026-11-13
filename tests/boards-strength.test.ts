import { describe, expect, it } from "vitest";
import { BOARD_STRENGTH } from "@/config/boards";
import { getRecommendedBoards } from "@/lib/boards";
import { boardStrength, playNumbers, strengthTiers, type Strength } from "@/lib/boards/strength";

/** One site's numbers: games, average place, 1st-place rate and play share (2% unless given). */
const stat = (games: number, avgPlace: number, winRate?: number, share = 0.02) => ({ games, avgPlace, share, ...(winRate !== undefined ? { winRate } : {}) });

describe("boardStrength", () => {
  it("is Strong for a good average place, Niche for a poor one, Playable between", () => {
    expect(boardStrength([stat(5000, 4.2), stat(5000, 4.3)])).toBe("strong");
    expect(boardStrength([stat(5000, BOARD_STRENGTH.strongAvgPlace)])).toBe("strong");
    expect(boardStrength([stat(5000, 4.45, 0.12)])).toBe("playable");
    expect(boardStrength([stat(5000, BOARD_STRENGTH.nicheAvgPlace, 0.1)])).toBe("niche");
  });

  it("is Not rated yet, never Niche, when no site has enough games to judge", () => {
    expect(boardStrength(undefined)).toBe("unrated");
    expect(boardStrength([])).toBe("unrated");
    expect(boardStrength([stat(BOARD_STRENGTH.minGames - 1, 4.1, 0.3)])).toBe("unrated");
  });

  it("is Strong for a high 1st-place rate, even with a middling average place, but not with a poor one", () => {
    // A fast 9 board that often wins and often finishes low.
    expect(boardStrength([stat(1_000_000, 4.43, 0.2)])).toBe("strong");
    expect(boardStrength([stat(5000, 4.5, BOARD_STRENGTH.strongWinRate)])).toBe("strong");
    expect(boardStrength([stat(5000, 4.5, BOARD_STRENGTH.strongWinRate - 0.001)])).toBe("playable");
    expect(boardStrength([stat(5000, BOARD_STRENGTH.nicheAvgPlace, 0.25)])).toBe("niche");
    // The win rate only ever promotes: a board that places well but rarely wins stays Strong.
    expect(boardStrength([stat(5000, 4.15, 0.07)])).toBe("strong");
  });

  it("never decides on how often a board is played", () => {
    expect(boardStrength([stat(5000, 4.1, 0.25, 0.0001)])).toBe("strong");
    expect(boardStrength([stat(5000, 4.1, 0.25, 0.3)])).toBe("strong");
    expect(boardStrength([stat(5000, 4.8, 0.08, 0.3)])).toBe("niche");
  });

  it("weights each site's numbers by its games and leaves out sites with too few", () => {
    const n = playNumbers([stat(9000, 4.2, 0.1, 0.03), stat(1000, 4.7, 0.2, 0.01), stat(40, 6, 0.9, 0.5)]);
    expect(n.avgPlace).toBeCloseTo(4.25);
    expect(n.winRate).toBeCloseTo(0.11);
    expect(n.share).toBeCloseTo(0.028);
    // A site without a 1st-place rate still counts for the average place.
    expect(playNumbers([stat(3000, 4.2), stat(1000, 4.6, 0.2)])).toMatchObject({ avgPlace: expect.closeTo(4.3), winRate: expect.closeTo(0.2) });
    expect(playNumbers([])).toEqual({ avgPlace: null, share: null, winRate: null });
    // Weighting decides the label: the big site's 4.30 outweighs the small site's 4.70.
    expect(boardStrength([stat(90000, 4.3), stat(10000, 4.7)])).toBe("strong");
  });

  it("uses Strong, Playable and Niche on the saved boards, so the facts separate them", () => {
    const boards = getRecommendedBoards()?.boards ?? [];
    const labels = new Set(boards.map((b) => b.strength));
    for (const label of ["strong", "playable", "niche"] as const) expect(labels).toContain(label);
  });
});

describe("strengthTiers", () => {
  const b = (id: string, strength: Strength, popularity: number, variantOf: string | null = null) => ({ id, strength, popularity, variantOf });

  it("lists Strong, Playable, Niche, then Not rated yet, most popular first, without variations or empty sections", () => {
    const tiers = strengthTiers([b("u1", "unrated", 3), b("n1", "niche", 2), b("s2", "strong", 5), b("s1", "strong", 1), b("v", "niche", 0, "s1"), b("n0", "niche", 1)]);
    expect(tiers).toEqual([
      { strength: "strong", boardIds: ["s1", "s2"] },
      { strength: "niche", boardIds: ["n0", "n1"] },
      { strength: "unrated", boardIds: ["u1"] },
    ]);
  });

  it("puts every saved main board in exactly one section", () => {
    const boards = getRecommendedBoards()?.boards ?? [];
    const ids = strengthTiers(boards).flatMap((t) => t.boardIds);
    expect(ids.sort()).toEqual(boards.filter((x) => !x.variantOf).map((x) => x.id).sort());
  });
});

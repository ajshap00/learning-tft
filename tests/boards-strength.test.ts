import { describe, expect, it } from "vitest";
import { BOARD_STRENGTH } from "@/config/boards";
import { getRecommendedBoards } from "@/lib/boards";
import { boardStrength, playNumbers, ratedBoards, strengthTiers, type Strength } from "@/lib/boards/strength";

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
  const b = (id: string, strength: Strength, variantOf: string | null = null) => ({ id, strength, variantOf });

  it("lists Strong, Playable, then Niche, in the given order, without variations, unrated boards or empty sections", () => {
    const tiers = strengthTiers([b("u1", "unrated"), b("n1", "niche"), b("s2", "strong"), b("s1", "strong"), b("v", "niche", "s1"), b("n0", "niche")]);
    expect(tiers).toEqual([
      { strength: "strong", boardIds: ["s2", "s1"] },
      { strength: "niche", boardIds: ["n1", "n0"] },
    ]);
  });

  it("puts every rated saved main board in exactly one section", () => {
    const boards = getRecommendedBoards()?.boards ?? [];
    const ids = strengthTiers(boards).flatMap((t) => t.boardIds);
    expect(ids.sort()).toEqual(ratedBoards(boards).filter((x) => !x.variantOf).map((x) => x.id).sort());
  });
});

describe("ratedBoards", () => {
  const b = (id: string, strength: Strength, variantOf: string | null = null, variants: string[] = []) => ({ id, strength, variantOf, variants, variation: variantOf ? "change" : null });

  it("leaves unrated boards off, drops them from their main board's versions, and lets a rated variation of an unrated main stand alone", () => {
    const shown = ratedBoards([b("m", "strong", null, ["v1", "v2"]), b("v1", "unrated", "m"), b("v2", "playable", "m"), b("u", "unrated", null, ["w"]), b("w", "niche", "u")]);
    expect(shown).toEqual([b("m", "strong", null, ["v2"]), b("v2", "playable", "m"), { ...b("w", "niche"), variation: null }]);
  });
});

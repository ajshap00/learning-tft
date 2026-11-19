import { describe, expect, it } from "vitest";
import { BOARD_STRENGTH } from "@/config/boards";
import { getRecommendedBoards } from "@/lib/boards";
import { boardStrength, playNumbers, ratedBoards, type Strength } from "@/lib/boards/strength";

/** One site's numbers: games, average place, 1st-place rate and play share (2% unless given). */
const stat = (games: number, avgPlace: number, winRate?: number, share = 0.02) => ({ games, avgPlace, share, ...(winRate !== undefined ? { winRate } : {}) });

describe("boardStrength", () => {
  it("labels by average place: Strong to 4.3, Playable to 4.5, Niche to 4.8, Too weak after (owner, 2026-11-19)", () => {
    expect(boardStrength([stat(5000, 4.2), stat(5000, 4.3)])).toBe("strong");
    expect(boardStrength([stat(5000, BOARD_STRENGTH.strongAvgPlace)])).toBe("strong");
    expect(boardStrength([stat(5000, 4.31)])).toBe("playable");
    expect(boardStrength([stat(5000, BOARD_STRENGTH.playableAvgPlace)])).toBe("playable");
    expect(boardStrength([stat(5000, 4.51)])).toBe("niche");
    expect(boardStrength([stat(5000, BOARD_STRENGTH.nicheAvgPlace)])).toBe("niche");
    expect(boardStrength([stat(5000, 4.81)])).toBe("weak");
    expect(boardStrength([stat(5000, 6.2)])).toBe("weak");
  });

  it("keeps a board exactly on a line on it, whatever the games weighting's float noise", () => {
    // 4.3 x 3 sites / 3 is 4.300000000000001 in floats.
    expect(boardStrength([stat(1001, 4.3), stat(3003, 4.3), stat(7007, 4.3)])).toBe("strong");
    expect(boardStrength([stat(1001, 4.5), stat(3003, 4.5), stat(7007, 4.5)])).toBe("playable");
    expect(boardStrength([stat(1001, 4.8), stat(3003, 4.8), stat(7007, 4.8)])).toBe("niche");    // The same place from different game counts is the same number, so a Meta tie goes to the id, not to float noise.
    expect(playNumbers([stat(1001, 4.16), stat(3003, 4.16), stat(7007, 4.16)]).avgPlace).toBe(playNumbers([stat(5000, 4.16)]).avgPlace);
  });

  it("is Not rated yet, never Too weak, when no site has enough games to judge", () => {
    expect(boardStrength(undefined)).toBe("unrated");
    expect(boardStrength([])).toBe("unrated");
    expect(boardStrength([stat(BOARD_STRENGTH.minGames - 1, 6, 0.01)])).toBe("unrated");
  });

  it("never decides on how often a board is played or how often it takes 1st", () => {
    expect(boardStrength([stat(5000, 4.1, 0.25, 0.0001)])).toBe("strong");
    expect(boardStrength([stat(5000, 4.1, 0.25, 0.3)])).toBe("strong");
    // A fast 9 board that often wins and often finishes low is labelled by its average place alone.
    expect(boardStrength([stat(1_000_000, 4.43, 0.2)])).toBe("playable");
    expect(boardStrength([stat(5000, 4.15, 0.07)])).toBe("strong");
  });

  it("weights each site's numbers by its games and leaves out sites with too few", () => {
    const n = playNumbers([stat(9000, 4.2, 0.1, 0.03), stat(1000, 4.7, 0.2, 0.01), stat(40, 6, 0.9, 0.5)]);
    expect(n.avgPlace).toBeCloseTo(4.25);
    expect(n.winRate).toBeCloseTo(0.11);
    expect(n.share).toBeCloseTo(0.028);
    // A site without a 1st-place rate still counts for the average place.
    expect(playNumbers([stat(3000, 4.2), stat(1000, 4.6, 0.2)])).toMatchObject({ avgPlace: expect.closeTo(4.3), winRate: expect.closeTo(0.2) });
    expect(playNumbers([])).toEqual({ avgPlace: null, share: null, winRate: null });
    // Weighting decides the label: the big site's 4.25 outweighs the small site's 4.65 (4.29 together).
    expect(boardStrength([stat(90000, 4.25), stat(10000, 4.65)])).toBe("strong");
  });

  it("uses Strong, Playable and Niche on the saved boards, so the facts separate them", () => {
    const boards = getRecommendedBoards()?.boards ?? [];
    const labels = new Set(boards.map((b) => b.strength));
    for (const label of ["strong", "playable", "niche"] as const) expect(labels).toContain(label);
  });
});

describe("ratedBoards", () => {
  const b = (id: string, strength: Strength, variantOf: string | null = null, variants: string[] = []) => ({ id, strength, variantOf, variants, variation: variantOf ? "change" : null });

  it("leaves unrated boards off, drops them from their main board's versions, and lets a rated variation of an unrated main stand alone", () => {
    const shown = ratedBoards([b("m", "strong", null, ["v1", "v2"]), b("v1", "unrated", "m"), b("v2", "playable", "m"), b("u", "unrated", null, ["w"]), b("w", "niche", "u")]);
    expect(shown).toEqual([b("m", "strong", null, ["v2"]), b("v2", "playable", "m"), { ...b("w", "niche"), variation: null }]);
  });

  it("treats a board too weak for Niche like an unrated one, each version by its own label", () => {
    const shown = ratedBoards([b("m", "strong", null, ["v1", "v2"]), b("v1", "weak", "m"), b("v2", "niche", "m"), b("x", "weak", null, ["y"]), b("y", "playable", "x")]);
    expect(shown).toEqual([b("m", "strong", null, ["v2"]), b("v2", "niche", "m"), { ...b("y", "playable"), variation: null }]);
  });

  it("on the saved boards: every shown version keeps its own label, and none is too weak or unrated", () => {
    const shown = ratedBoards(getRecommendedBoards()?.boards ?? []);
    const byId = new Map(shown.map((x) => [x.id, x]));
    for (const board of shown) {
      expect(["strong", "playable", "niche"]).toContain(board.strength);
      for (const id of board.variants) expect(byId.get(id)?.variantOf).toBe(board.id);
    }
  });
});

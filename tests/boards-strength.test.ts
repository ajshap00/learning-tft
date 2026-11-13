import { describe, expect, it } from "vitest";
import { BOARD_STRENGTH } from "@/config/boards";
import { getRecommendedBoards } from "@/lib/boards";
import { boardStrength, meanAvgPlace } from "@/lib/boards/strength";

const sites = ["A", "B"];
const stat = (games: number, avgPlace: number) => ({ games, avgPlace });

describe("boardStrength", () => {
  it("is Strong for a good mean average place, Niche for a poor one, Playable between", () => {
    expect(boardStrength({ seenOn: sites, stats: [stat(5000, 4.2), stat(5000, 4.3)] })).toBe("strong");
    expect(boardStrength({ seenOn: sites, stats: [stat(5000, BOARD_STRENGTH.strongAvgPlace)] })).toBe("strong");
    expect(boardStrength({ seenOn: sites, stats: [stat(5000, 4.45)] })).toBe("playable");
    expect(boardStrength({ seenOn: sites, stats: [stat(5000, BOARD_STRENGTH.nicheAvgPlace)] })).toBe("niche");
  });

  it("is Niche when one site lists the board or no site has enough games to judge", () => {
    expect(boardStrength({ seenOn: ["A"], stats: [stat(5000, 4.1)] })).toBe("niche");
    expect(boardStrength({ seenOn: sites })).toBe("niche");
    expect(boardStrength({ seenOn: sites, stats: [stat(BOARD_STRENGTH.minGames - 1, 4.1)] })).toBe("niche");
  });

  it("averages only the sites with enough games", () => {
    expect(meanAvgPlace([stat(5000, 4.2), stat(40, 5.5), stat(3000, 4.4)])).toBeCloseTo(4.3);
    expect(meanAvgPlace([])).toBeNull();
  });

  it("uses every label on the saved boards, so the facts separate them", () => {
    const boards = getRecommendedBoards()?.boards ?? [];
    const labels = new Set(boards.map((b) => b.strength));
    expect([...labels].sort()).toEqual(["niche", "playable", "strong"]);
  });
});

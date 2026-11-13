import { describe, expect, it } from "vitest";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { oddsPercents, shopOddsFor } from "@/lib/game/sandbox";
import { madeUpExampleBoard, toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";
import { pickExample, stepAt } from "@/lib/boards/examples";
import { boardLabel } from "@/lib/lessons/example-boards";

describe("demo game screen from the saved current set", () => {
  const lookup = getSetLookup(currentSetNumber())!;
  const screen = toDemoScreen(lookup)!;

  it("fields a team as big as the level, with pictures", () => {
    expect(screen.board).toHaveLength(screen.level);
    for (const piece of screen.board) expect(piece.unit.splashUrl).toMatch(/^https:\/\/ddragon\./);
  });

  it("has melee and ranged units, never two on the same space", () => {
    expect(screen.board.some((b) => !b.unit.ranged)).toBe(true);
    expect(screen.board.some((b) => b.unit.ranged)).toBe(true);
    const spaces = new Set(screen.board.map((b) => `${b.row}-${b.col}`));
    expect(spaces.size).toBe(screen.board.length);
  });

  it("comes from a saved recommended board and counts the team's traits", () => {
    expect(screen.from.madeUp).toBe(false);
    expect(screen.board.some((b) => b.items.length >= 2)).toBe(true);
    expect(screen.traits.length).toBeGreaterThan(0);
    expect(screen.traits.some((t) => t.active)).toBe(true);
    for (const trait of screen.traits) {
      if (trait.nextAt !== null) expect(trait.nextAt).toBeGreaterThan(trait.count);
    }
  });

  it("offers a shop drawn with the level's odds, and eight players with one marked as you", () => {
    const odds = shopOddsFor(screen.level, toSandboxKit(lookup).rules);
    expect(screen.shop).toHaveLength(5);
    for (const unit of screen.shop) expect(odds[unit.cost - 1], unit.name).toBeGreaterThan(0);
    expect(screen.players).toHaveLength(8);
    expect(screen.players.filter((p) => p.you)).toHaveLength(1);
  });

  it("shows the stage's rounds with the current one marked, and the XP and odds for the level", () => {
    expect(screen.rounds.filter((r) => r.when === "now").map((r) => r.name)).toEqual([screen.stage]);
    expect(screen.xp.have).toBeLessThan(screen.xp.need);
    expect(screen.odds).toEqual(shopOddsFor(screen.level, toSandboxKit(lookup).rules));
  });

  it("says which played fights were won or lost, ending in the win streak the gold tab shows", () => {
    const played = screen.rounds.filter((r) => r.when === "past" && r.kind !== "carousel");
    expect(played.length).toBeGreaterThan(0);
    expect(played.every((r) => r.result === "won" || r.result === "lost")).toBe(true);
    expect(screen.rounds.filter((r) => r.when !== "past" || r.kind === "carousel").every((r) => r.result === undefined)).toBe(true);
    let streak = 0;
    for (const r of [...played].reverse()) {
      if (r.result !== "won") break;
      streak++;
    }
    expect(screen.winStreak).toBe(streak);
  });

  it("gives every player a level and marks one opponent as next", () => {
    for (const player of screen.players) expect(player.level).toBeGreaterThan(0);
    expect(screen.players.filter((p) => p.next && !p.you)).toHaveLength(1);
    expect(screen.players.find((p) => p.you)?.name).toBe("You");
  });
});

describe("shop odds for the odds strip", () => {
  const rules = toSandboxKit(getSetLookup(currentSetNumber())!).rules;

  it("rounds shares to whole percentages", () => {
    expect(oddsPercents([0.55, 0.3, 0.15, 0, 0])).toEqual([55, 30, 15, 0, 0]);
  });

  it("uses the set's saved odds for each level, one row per level, each adding up to about 100", () => {
    expect(rules.shopOdds).not.toBeNull();
    rules.shopOdds!.forEach((row, i) => {
      expect(shopOddsFor(i + 1, rules)).toEqual(row);
      const total = oddsPercents(row).reduce((a, b) => a + b, 0);
      expect(Math.abs(total - 100)).toBeLessThanOrEqual(2);
    });
    expect(shopOddsFor(99, rules)).toEqual(rules.shopOdds![rules.shopOdds!.length - 1]);
  });
});

describe("the made-up fallback for a set with no saved boards", () => {
  const lookup = getSetLookup(currentSetNumber())!;
  const board = madeUpExampleBoard(lookup)!;

  it("is marked made up, so pictures label it Example board, and is used whatever the need", () => {
    expect(board.madeUp).toBe(true);
    expect(board.name).toBe("Example board");
    expect(boardLabel(board)).toBe("Picture of the game · example board");
    expect(pickExample([board], { says: "never", test: () => false })).toBe(board);
  });

  it("still gives the practice plans and pictures what they need", () => {
    expect(board.early.pieces.some((p) => p.unit.id === board.holderId && p.items.length === 1)).toBe(true);
    expect(stepAt(board, board.midLevel)).toBe(board.final.pieces);
    expect(structuredClone(board)).toEqual(board);
  });
});

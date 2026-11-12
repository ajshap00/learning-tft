import { describe, expect, it } from "vitest";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { oddsPercents, shopOddsFor } from "@/lib/game/sandbox";
import { toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";

describe("demo game screen from the saved current set", () => {
  const lookup = getSetLookup(currentSetNumber())!;
  const screen = toDemoScreen(lookup)!;

  it("fields a team as big as the level, with pictures", () => {
    expect(screen.board).toHaveLength(screen.level);
    for (const piece of screen.board) expect(piece.unit.splashUrl).toMatch(/^https:\/\/ddragon\./);
  });

  it("puts melee units in the front row and ranged units in the back row, never on the same space", () => {
    const front = screen.board.filter((b) => !b.unit.ranged);
    const back = screen.board.filter((b) => b.unit.ranged);
    expect(front.length).toBeGreaterThan(0);
    expect(back.length).toBeGreaterThan(0);
    for (const piece of front) expect(piece.row).toBe(0);
    for (const piece of back) expect(piece.row).toBe(3);
    const spaces = new Set(screen.board.map((b) => `${b.row}-${b.col}`));
    expect(spaces.size).toBe(screen.board.length);
  });

  it("gives the carry a full set of items and counts the team's traits", () => {
    const carry = screen.board.find((b) => b.unit.ranged)!;
    expect(carry.items).toHaveLength(3);
    expect(screen.traits.length).toBeGreaterThan(0);
    expect(screen.traits.some((t) => t.active)).toBe(true);
    for (const trait of screen.traits) {
      if (trait.nextAt !== null) expect(trait.nextAt).toBeGreaterThan(trait.count);
    }
  });

  it("offers a shop of units that are not on the board, and eight players with one marked as you", () => {
    const onBoard = new Set(screen.board.map((b) => b.unit.id));
    expect(screen.shop).toHaveLength(5);
    for (const unit of screen.shop) expect(onBoard.has(unit.id)).toBe(false);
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
    const tail = played.slice(-2).map((r) => r.result);
    expect(tail).toEqual(["won", "won"]);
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

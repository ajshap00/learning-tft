import { describe, expect, it } from "vitest";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toDemoScreen } from "@/lib/sets/demo-screen";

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
});

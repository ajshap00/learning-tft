import { describe, expect, it } from "vitest";
import { boardName, goodFirstBoardIds, howToPlay, placeUnits, toBoardViews, type MetaBoardsFile } from "@/lib/boards/derive";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";

describe("board wording", () => {
  it("names a board by its top trait and carry, with a second trait when asked", () => {
    expect(boardName(["Alpha", "Beta"], "Hero")).toBe("Alpha with Hero");
    expect(boardName(["Alpha", "Beta"], "Hero", true)).toBe("Alpha and Beta with Hero");
    expect(boardName([], "Hero")).toBe("Built around Hero");
  });

  it("picks the plan by the carry's cost and names items and the tank", () => {
    const cheap = howToPlay({ carryName: "Hero", carryCost: 1, carryItems: ["A", "B", "C"], tankName: "Wall" });
    expect(cheap[0]).toMatch(/reroll for 3-star copies of Hero/);
    expect(cheap[1]).toBe("Put A, B and C on Hero.");
    expect(cheap[2]).toMatch(/Wall/);
    expect(howToPlay({ carryName: "Hero", carryCost: 3, carryItems: [], tankName: null })).toHaveLength(1);
    expect(howToPlay({ carryName: "Hero", carryCost: 5, carryItems: ["A"], tankName: null })[0]).toMatch(/^Save gold and level up to find Hero/);
    for (const cost of [1, 2, 3, 4, 5]) {
      const text = howToPlay({ carryName: "Hero", carryCost: cost, carryItems: ["A"], tankName: "Wall" }).join(" ");
      expect(text).not.toMatch(/\d+%|\brank|\bmmr|\belo\b/i);
    }
  });

  it("marks cheap-carry boards with the fewest traits as good first boards", () => {
    const ids = goodFirstBoardIds([
      { id: "a", carryCost: 4, activeTraitCount: 2 },
      { id: "b", carryCost: 3, activeTraitCount: 4 },
      { id: "c", carryCost: 1, activeTraitCount: 3 },
      { id: "d", carryCost: 2, activeTraitCount: 3 },
    ]);
    expect([...ids].sort()).toEqual(["c", "d"]);
    expect(goodFirstBoardIds([{ id: "a", carryCost: 5, activeTraitCount: 1 }]).size).toBe(0);
  });

  it("puts melee in front and ranged behind, centred, spilling a full row", () => {
    const placed = placeUnits([{ ranged: false }, { ranged: true }, { ranged: false }]);
    expect(placed.map((p) => [p.row, p.col])).toEqual([
      [0, 2],
      [0, 3],
      [3, 3],
    ]);
    const many = placeUnits(Array.from({ length: 9 }, () => ({ ranged: false })));
    expect(many.filter((p) => p.row === 0)).toHaveLength(7);
    expect(many.filter((p) => p.row === 1)).toHaveLength(2);
  });
});

describe("boards from the set catalogue", () => {
  const lookup = getSetLookup(currentSetNumber())!;
  const catalog = getCatalog(lookup);
  const units = catalog.units;
  const cheapCarry = units.find((u) => u.cost === 1)!;
  const dearCarry = units.find((u) => u.cost === 5)!;
  const others = units.filter((u) => u.id !== cheapCarry.id && u.id !== dearCarry.id).slice(0, 6);
  const item = catalog.recipes[0];
  const file: MetaBoardsFile = {
    checkedOn: "2026-01-01",
    patch: "1.1",
    sources: [],
    boards: [
      {
        id: "dear",
        carry: dearCarry.id,
        units: [dearCarry, ...others].map((u) => ({ unit: u.id, items: u.id === dearCarry.id ? [item.id] : [] })),
        seenOn: ["A", "B"],
        popularity: 2,
      },
      {
        id: "cheap",
        carry: cheapCarry.id,
        units: [cheapCarry, ...others.slice(0, 3)].map((u, i) => ({ unit: u.id, items: [], hex: { row: 0, col: i } })),
        seenOn: ["A", "B", "C"],
        popularity: 1,
      },
      { id: "broken", carry: "Nobody", units: [{ unit: "Nobody", items: [] }], seenOn: ["A", "B"], popularity: 3 },
    ],
  };
  const views = toBoardViews(file, lookup, catalog);

  it("keeps resolvable boards in popularity order, uses saved spaces, derives the rest", () => {
    expect(views.map((v) => v.id)).toEqual(["cheap", "dear"]);
    expect(views[0].pieces.map((p) => [p.row, p.col])).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ]);
    expect(views[1].pieces).toHaveLength(7);
    expect(views[1].carry.items.map((i) => i.id)).toEqual([item.id]);
    for (const v of views) {
      expect(v.name).toContain(v.carry.unit.name.replace(/\s*\(.*\)$/, ""));
      expect(v.howToPlay.length).toBeGreaterThanOrEqual(1);
    }
    expect(views[0].goodFirst).toBe(true);
    expect(views[1].goodFirst).toBe(false);
  });
});

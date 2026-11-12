import { describe, expect, it } from "vitest";
import { boardName, goodFirstBoardIds, lessonBoards, placeUnits, playSteps, toBoardViews, type MetaBoardsFile, type StepTrait, type StepUnit } from "@/lib/boards/derive";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";

describe("board wording", () => {
  it("names a board by its top trait and carry, with a second trait when asked", () => {
    expect(boardName(["Alpha", "Beta"], "Hero")).toBe("Alpha with Hero");
    expect(boardName(["Alpha", "Beta"], "Hero", true)).toBe("Alpha and Beta with Hero");
    expect(boardName([], "Hero")).toBe("Built around Hero");
  });

  const traits: StepTrait[] = [
    { id: "t-pair", name: "Pairs", breakpoints: [2, 4, 6] },
    { id: "t-trio", name: "Trios", breakpoints: [3, 5] },
    { id: "t-solo", name: "Solo", breakpoints: [1] },
    { id: "t-wide", name: "Wide", breakpoints: [2, 4] },
  ];
  const u = (id: string, cost: number, traitIds: string[], stars?: number): StepUnit => ({ id, name: id, cost, traitIds, ...(stars ? { stars } : {}) });
  const board = (carryCost: number, carryStars?: number): StepUnit[] => [
    u("A", 1, ["t-pair"]),
    u("B", 1, ["t-pair", "t-wide"], 3),
    u("C", 2, ["t-trio"]),
    u("D", 2, ["t-pair"]),
    u("E", 3, ["t-pair", "t-trio"]),
    u("F", 3, ["t-wide"]),
    u("G", 4, ["t-trio", "t-wide"]),
    u("Carry", carryCost, ["t-pair", "t-wide"], carryStars),
  ];

  it("picks the plan by the carry's cost and stars", () => {
    const cheap = playSteps({ units: board(1, 3), carryId: "Carry", traits });
    expect(cheap.map((s) => s.label)).toEqual(["Plan", "Early", "Middle", "Late"]);
    expect(cheap[0].text).toBe("Stay at a low level and save gold. Then reroll for 3-star Carry and B.");
    expect(playSteps({ units: board(3, 3), carryId: "Carry", traits })[0].text).toMatch(/normal pace.*reroll for a 3-star Carry/);
    expect(playSteps({ units: board(3), carryId: "Carry", traits })[0].text).toMatch(/a 2-star Carry/);
    expect(playSteps({ units: board(5), carryId: "Carry", traits })[0].text).toBe(
      "Keep your gold and level up quickly. Look for Carry once you reach level 8, where the whole board fits.",
    );
  });

  it("walks early, middle and late with the trait steps they reach", () => {
    const steps = playSteps({ units: board(5), carryId: "Carry", traits });
    // Cheapest three: A, B (cost 1) and C; A and B switch on Pairs at 2.
    expect(steps[1].text).toBe("Buy A, B and C first. Together they switch on Pairs.");
    // Middle: D, E, F take Pairs to 4 (A, B, D, E).
    expect(steps[2].text).toMatch(/^As you level, add D, E and F\. That takes Pairs to 4\./);
    // Dear carry: the dearest cheaper unit sharing a trait stands in.
    expect(steps[2].text).toMatch(/Until you find Carry, G can stand in its place\.$/);
    // Late: G and the carry; Wide reaches 4 (B, F, G, Carry).
    expect(steps[3].text).toBe("Finish with G and Carry. The full board needs level 8, and Wide reaches 4.");
  });

  it("says to bench the cheap units when they switch on nothing, and never names items or ranks", () => {
    const loose = [u("A", 1, ["t-trio"]), u("B", 1, ["t-wide"]), u("C", 2, ["t-pair"]), u("D", 4, ["t-trio"]), u("Carry", 4, ["t-trio"])];
    const steps = playSteps({ units: loose, carryId: "Carry", traits });
    expect(steps[1].text).toMatch(/keep them on your bench.*strongest upgraded units/);
    expect(steps[2].text).toMatch(/two stars.*Until you find Carry, A can stand in/);
    expect(playSteps({ units: board(3), carryId: "Carry", traits }).map((s) => s.text).join(" ")).not.toMatch(/stand in/);
    for (const cost of [1, 2, 3, 4, 5]) {
      const text = playSteps({ units: board(cost), carryId: "Carry", traits }).map((s) => s.text).join(" ");
      expect(text).not.toMatch(/\bput\b|\bitems?\b|\d+%|\brank|\bmmr|\belo\b/i);
    }
    expect(playSteps({ units: [], carryId: "X", traits })).toEqual([]);
  });

  it("keeps a dear carry in the late step even when dearer units fill it", () => {
    const units = [u("A", 1, ["t-pair"]), u("B", 1, ["t-pair"]), u("C", 2, ["t-trio"]), u("D", 2, ["t-trio"]), u("Carry", 4, ["t-trio"]), u("E", 5, ["t-solo"]), u("F", 5, ["t-wide"])];
    const steps = playSteps({ units, carryId: "Carry", traits });
    expect(steps[2].text).toMatch(/^As you level, add D\./);
    expect(steps[3].text).toMatch(/^Finish with Carry, E and F\./);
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

  it("lays out a board: sturdiest melee centred in front, ranged carry in a back corner", () => {
    const placed = placeUnits([
      { id: "m1", ranged: false, cost: 1 },
      { id: "r1", ranged: true, cost: 2 },
      { id: "m4", ranged: false, cost: 4 },
      { id: "carry", ranged: true, cost: 3, carry: true },
      { id: "m2", ranged: false, cost: 2 },
      { id: "r4", ranged: true, cost: 4 },
    ]);
    const at = Object.fromEntries(placed.map((p) => [p.unit.id, [p.row, p.col]]));
    expect(at).toEqual({ m4: [0, 3], m2: [0, 4], m1: [0, 2], carry: [3, 0], r4: [3, 1], r1: [3, 2] });
    // Same input, same board.
    expect(placeUnits([{ ranged: false, cost: 1 }, { ranged: true, cost: 2 }])).toEqual(placeUnits([{ ranged: false, cost: 1 }, { ranged: true, cost: 2 }]));
  });

  it("keeps rows in one block, puts a melee carry beside the tank and spills a full row", () => {
    const placed = placeUnits([
      { id: "tank", ranged: false, cost: 4 },
      { id: "carry", ranged: false, cost: 5, carry: true },
      { id: "r", ranged: true, cost: 1 },
    ]);
    const at = Object.fromEntries(placed.map((p) => [p.unit.id, [p.row, p.col]]));
    expect(at).toEqual({ tank: [0, 3], carry: [0, 2], r: [3, 3] });
    const many = placeUnits(Array.from({ length: 9 }, () => ({ ranged: false })));
    expect(many.filter((p) => p.row === 0).map((p) => p.col).sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(many.filter((p) => p.row === 1).map((p) => p.col).sort()).toEqual([2, 3]);
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      const cols = placeUnits(Array.from({ length: n }, () => ({ ranged: false }))).map((p) => p.col).sort((a, b) => a - b);
      expect(cols[cols.length - 1] - cols[0]).toBe(n - 1);
    }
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
      expect(v.steps.map((s) => s.label)).toEqual(["Plan", "Early", "Middle", "Late"]);
    }
    expect(views[0].goodFirst).toBe(true);
    expect(views[1].goodFirst).toBe(false);
  });
});

describe("lesson boards", () => {
  it("puts good first boards first, then the most popular, up to the limit", () => {
    const boards = [
      { id: "a", goodFirst: false, popularity: 1 },
      { id: "b", goodFirst: true, popularity: 5 },
      { id: "c", goodFirst: false, popularity: 2 },
      { id: "d", goodFirst: true, popularity: 3 },
      { id: "e", goodFirst: false, popularity: 4 },
    ];
    expect(lessonBoards(boards).map((b) => b.id)).toEqual(["d", "b", "a"]);
    expect(lessonBoards(boards, 2).map((b) => b.id)).toEqual(["d", "b"]);
    expect(lessonBoards([])).toEqual([]);
  });
});

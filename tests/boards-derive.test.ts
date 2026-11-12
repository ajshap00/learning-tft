import { describe, expect, it } from "vitest";
import { boardName, emblemTraits, lessonBoards, placeUnits, toBoardViews, unitEffects, type MetaBoardsFile } from "@/lib/boards/derive";
import { loadBoardNotes } from "@/lib/boards";
import type { ItemView, TraitView } from "@/lib/sets/catalog";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import rules from "@/data/rules.json";
import { checkTips } from "@/lib/boards/tips";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";

describe("board wording", () => {
  it("names a board by its top trait and carry, with a second trait when asked", () => {
    expect(boardName(["Alpha", "Beta"], "Hero")).toBe("Alpha with Hero");
    expect(boardName(["Alpha", "Beta"], "Hero", true)).toBe("Alpha and Beta with Hero");
    expect(boardName([], "Hero")).toBe("Built around Hero");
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


describe("what a unit's own trait or an emblem changes", () => {
  const trait = (id: string, name: string, summary: string, unitIds: string[], steps: TraitView["steps"] = []): TraitView => ({
    id, name, iconUrl: null, breakpoints: [1], summary, steps, unitIds,
  });
  const traits = [
    trait("big", "Huge", "Big One takes up 2 team slots and grants +2 to the Pack trait.", ["U1"]),
    trait("pack", "Pack", "Pack units hunt together.", ["U1", "U2", "U3"]),
    trait("odd", "Oddity", "Your team gains +1 max team size.", ["U4"]),
  ];
  const item = (name: string, description: string | null = null) => ({ id: name, name, description }) as unknown as ItemView;

  it("reads extra spaces and a trait bonus from the unit's own trait text", () => {
    expect(unitEffects({ name: "Big One", traits: [{ id: "big", name: "Huge" }, { id: "pack", name: "Pack" }] }, traits)).toEqual({ slots: 2, bonus: { pack: 2 }, unread: [] });
    expect(unitEffects({ name: "Plain", traits: [{ id: "pack", name: "Pack" }] }, traits)).toEqual({ slots: 1, bonus: {}, unread: [] });
  });

  it("flags team-size text it cannot read instead of guessing", () => {
    expect(unitEffects({ name: "Odd", traits: [{ id: "odd", name: "Oddity" }] }, traits).unread).toEqual(["Oddity's text on Odd"]);
  });

  it("an emblem adds its trait unless the holder has it; an unknown emblem or a team-size item is flagged", () => {
    const holder = { name: "Holder", traits: [{ id: "pack", name: "Pack" }] };
    expect(emblemTraits(holder, [item("Huge Emblem")], traits)).toEqual({ gained: [{ id: "big", name: "Huge", iconUrl: null }], unread: [] });
    expect(emblemTraits(holder, [item("Pack Emblem")], traits)).toEqual({ gained: [], unread: [] });
    expect(emblemTraits(holder, [item("Nobody Emblem"), item("Cape", "Your team gains +1 max team size.")], traits).unread).toEqual([
      "Nobody Emblem on Holder",
      "Cape on Holder",
    ]);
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
      {
        id: "guided",
        carry: dearCarry.id,
        units: [dearCarry, ...others.slice(0, 4)].map((u) => ({ unit: u.id, items: [] })),
        seenOn: ["A", "B"],
        popularity: 4,
        guide: {
          from: "A",
          style: { raw: "Fast 9", kind: "fast-level", level: 9 },
          difficulty: "EASY",
          early: [{ unit: others[0].id }],
          lateUpgrades: [],
          carousel: [item.id],
          augmentKinds: ["ECON"],
          leftOut: [],
        },
      },
    ],
  };
  const views = toBoardViews(file, lookup, catalog, { copiesForThreeStar: 9, maxInterestGold: 50 });

  it("keeps resolvable boards in popularity order, uses saved spaces, derives the rest", () => {
    expect(views.map((v) => v.id)).toEqual(["cheap", "dear", "guided"]);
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
      expect(v.steps[0].label).toBe("Plan");
      expect(checkTips(v.tipInput, v.steps)).toEqual([]);
    }
    // Without a guide: no style claim, no early step. Without notes no board is a good first board.
    expect(views[0].steps.map((s) => s.label)).toEqual(["Plan", "Middle", "Late"]);
    expect(views[0].steps[0].text).toMatch(/^Build the board around /);
    expect(views[0].difficulty).toBeNull();
    expect(views.some((v) => v.goodFirst)).toBe(false);
    expect(views.every((v) => v.playWhen.length === 0)).toBe(true);
    // With a guide: its difficulty is shown, its facts give the steps and fact lines.
    expect(views[2].difficulty).toBe("EASY");
    expect(views[2].steps.map((s) => s.label)).toEqual(["Plan", "Early", "Middle", "Late"]);
    expect(views[2].steps[0].text).toMatch(/^This is a fast 9 board/);
    expect(views[2].facts).toEqual([
      `On the carousel, the round where everyone picks a unit carrying an item, look for ${item.name}, in that order.`,
      "Augment kinds that suit it: economy.",
    ]);
  });
});

describe("the saved boards for the current set", () => {
  const lookup = getSetLookup(currentSetNumber())!;
  const file = path.join(process.cwd(), "data", "sets", String(currentSetNumber()), "meta-boards.json");
  const saved = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as MetaBoardsFile) : null;
  const { notes, problems } = saved ? loadBoardNotes(currentSetNumber(), lookup, saved) : { notes: null, problems: [] };
  const views = saved ? toBoardViews(saved, lookup, getCatalog(lookup), rules, notes) : [];

  it("has a board-notes file without problems, so its stage plans are used", () => {
    expect(problems).toEqual([]);
  });

  it("has tips that pass every check, so a wrong tip cannot ship", () => {
    for (const v of views) {
      expect({ board: v.id, problems: checkTips(v.tipInput, v.steps) }).toEqual({ board: v.id, problems: [] });
      expect(v.steps.length).toBeGreaterThan(0);
      // The level shown with the board is the team spaces its units fill.
      expect(v.level).toBe(v.tipInput.board.reduce((sum, u) => sum + (u.slots ?? 1), 0));
      // No item placement: no step says which item goes where.
      for (const step of v.steps) for (const item of v.pieces.flatMap((p) => p.items)) expect(step.text).not.toContain(item.name);
      // A board with notes walks the four stages after its Plan line; "Good first board" follows the notes' beginner flag.
      const note = notes?.boards[v.id];
      if (note) {
        expect(v.steps.map((s) => s.label)).toEqual(["Plan", "Stages 1-2", "Stage 3", "Stage 4", "Stage 5 and later"]);
        expect(v.steps[0].sentences).toHaveLength(1);
        expect(v.playWhen.length).toBeGreaterThan(0);
      }
      expect(v.goodFirst).toBe(note?.beginner === true);
    }
  });

  it("shows each guide's own board: the carry is the guide's and every unit is on it", () => {
    const data = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as MetaBoardsFile) : { boards: [] };
    for (const board of data.boards.filter((b) => b.guide)) {
      const view = views.find((v) => v.id === board.id);
      expect(view?.carry.unit.id).toBe(board.carry);
      expect(view?.pieces).toHaveLength(board.units.length);
      for (const left of board.guide!.leftOut) expect(lookup.unit(left)).toBeUndefined();
    }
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

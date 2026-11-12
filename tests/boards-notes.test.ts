import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { notesCatalogue, type MetaBoardsFile } from "@/lib/boards/derive";
import {
  augmentPriorityLine,
  playWhenLines,
  roundInStage,
  validateBoardNotes,
  type BoardNote,
  type BoardNotesFile,
  type NotesCatalogue,
  type NoteStep,
  type StageKey,
} from "@/lib/boards/notes";
import { bestTraitCount, checkTips, derivedNotes, fillTimings, itemHolders, playSteps, type PlayStep, type TipInput, type TipTrait, type TipUnit } from "@/lib/boards/tips";
import { currentSetNumber, getSetLookup } from "@/lib/sets";

/** Made-up set, as in boards-tips.test.ts. */
const odds = [
  [1, 0, 0, 0, 0],
  [1, 0, 0, 0, 0],
  [0.7, 0.3, 0, 0, 0],
  [0.5, 0.35, 0.15, 0, 0],
  [0.4, 0.35, 0.2, 0.05, 0],
  [0.3, 0.4, 0.25, 0.05, 0],
  [0.2, 0.3, 0.4, 0.1, 0],
  [0.15, 0.2, 0.3, 0.3, 0.05],
  [0.1, 0.15, 0.25, 0.3, 0.2],
];
const traits: TipTrait[] = [
  { id: "pair", name: "Pairs", breakpoints: [2, 4], members: 6 },
  { id: "trio", name: "Trios", breakpoints: [3, 5], members: 6, shopSteps: [3, 5] },
  { id: "wide", name: "Wide", breakpoints: [2, 4, 6], members: 8 },
];
const u = (id: string, cost: number, traitIds: string[], stars = 1): TipUnit => ({ id, name: `Unit ${id}`, cost, stars, traitIds });
const A = u("A", 1, ["pair"]);
const B = u("B", 1, ["pair", "wide"]);
const C = u("C", 2, ["trio", "wide"], 3);
const D = u("D", 3, ["trio"]);
const E = u("E", 4, ["trio", "wide"]);
const F = u("F", 4, ["pair"]);
const G = u("G", 5, ["wide"]);
const X = u("X", 2, ["pair"]);
const Y = u("Y", 1, ["trio"]);

const stages = (over: Partial<Record<StageKey, NoteStep[]>> = {}): Record<StageKey, NoteStep[]> => ({
  "1-2": [{ do: "streak" }, { do: "holdItems" }, { do: "fallback", if: "items-missing", then: "other-board" }],
  "3": [{ do: "trait", trait: "trio", count: 3, why: "shops", for: ["D"] }, { do: "level", to: 7, at: "3-5" }, { do: "save", for: "4-2" }],
  "4": [
    { do: "level", to: 8, at: "4-2" },
    { do: "roll", at: "4-2", level: 8, for: [{ unit: "E", stars: 2 }] },
    { do: "skipLuxury" },
  ],
  "5+": [{ do: "level", to: 9, at: "5-2" }],
  ...over,
});
const fastInput = (over: Partial<TipInput> = {}, stageOver: Partial<Record<StageKey, NoteStep[]>> = {}): TipInput => ({
  board: [A, B, C, D, E, F, G],
  carryId: "E",
  style: { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 },
  rollLevel: null,
  early: [{ ...A, holdsItems: true }, B, X],
  upgrades: [{ unit: u("H", 5, ["wide"]), replaces: G }],
  traits,
  shopOdds: odds,
  copiesForThreeStar: 9,
  maxInterestGold: 50,
  notes: { pattern: "fast-8-9", stages: stages(stageOver), holders: [Y], units: [] },
  ...over,
});
const textOf = (steps: PlayStep[], label: string) => steps.find((s) => s.label === label)?.text ?? "";

describe("the stage walk", () => {
  const input = fastInput();
  const steps = playSteps(input);

  it("passes every check", () => {
    expect(checkTips(input, steps)).toEqual([]);
  });

  it("keeps only the Plan's style line, then walks the four stages in order", () => {
    expect(steps.map((s) => s.label)).toEqual(["Plan", "Stages 1-2", "Stage 3", "Stage 4", "Stage 5 and later"]);
    expect(textOf(steps, "Plan")).toBe("This is a fast 8 board: you save gold early and spend it on levelling up rather than on rerolls (fresh shops).");
  });

  it("says what to play, who holds items and what to do if it goes badly in Stages 1-2", () => {
    expect(textOf(steps, "Stages 1-2")).toBe(
      "Early on, play Unit A, Unit B and Unit X when the shop offers them: together they switch on Pairs. " +
        "Try to win your early fights in a row: from 3 wins in a row, a win streak pays bonus gold every round it lasts. " +
        "Unit A holds your items until you find Unit E, so the items help you win fights in the meantime. " +
        "If your early items don't suit Unit E, play a different board rather than forcing this one.",
    );
  });

  it("gives a trait goal with a shop reason, levels and a save in Stage 3", () => {
    expect(textOf(steps, "Stage 3")).toBe(
      "Get Trios to 3 if you can: at that step some shops fill up with Trios units, which helps you collect Unit D copies. " +
        "Level to 7 at 3-5. Keep your health up and save gold for the roll at 4-2.",
    );
  });

  it("joins a level and a roll at the same round, with the odds as the reason, then adds the rest and the leavers in Stage 4", () => {
    expect(textOf(steps, "Stage 4")).toBe(
      "Level to 8 at 4-2, then roll for Unit E at 2 stars, since 4-cost units fill 30 in 100 shop slots there, against 10 at level 7. " +
        "Don't spend gold on other upgrades until that's done. " +
        "If you see more copies of Unit C, keep buying them: this board wants it at 3 stars, which takes 9 copies. " +
        "Fill the rest of the board with Unit F as you find one. " +
        "Unit X is not on the full board, so swap it out as the full board's units arrive.",
    );
  });

  it("finishes with the last level, the 5-costs and the swaps in Stage 5, and never says a fact twice", () => {
    expect(textOf(steps, "Stage 5 and later")).toBe("Level to 9 at 5-2. Add Unit G when you find one. Once the board is full, Wide reaches its 4-unit step. If you don't find Unit G, play Unit H instead.");
  });

  it("asks for 3-star copies once, beside the unit in an ordered list", () => {
    const ordered = fastInput({}, {
      "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", at: "4-2", level: 8, ordered: true, for: [{ unit: "C", stars: 3 }, { unit: "E", stars: 2 }] }],
      "3": [{ do: "level", to: 7, at: "3-5" }],
    });
    const out = playSteps(ordered);
    expect(checkTips(ordered, out)).toEqual([]);
    expect(textOf(out, "Stage 4")).toMatch(/^Level to 8 at 4-2, then roll for upgrades: Unit C to 3 stars first \(a 3-star takes 9 copies\), then Unit E to 2 stars\./);
  });

  it("explains a slow roll on a reroll board and backs up a missed 3-star", () => {
    const reroll = fastInput({
      style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 },
      rollLevel: 6,
      carryId: "C",
      early: [A, B, C],
      notes: {
        pattern: "reroll-2",
        holders: [],
        units: [],
        stages: {
          "1-2": [{ do: "level", to: 4, at: "2-1" }, { do: "level", to: 5, at: "2-5" }],
          "3": [{ do: "level", to: 6, at: "3-2" }, { do: "fallback", if: "shaky", by: "3-2", then: "four-cost-board" }, { do: "save", for: "4" }],
          "4": [{ do: "roll", level: 6, slow: true, for: [{ unit: "C", stars: 3 }] }, { do: "backup", unit: "D", stars: 2, for: "C" }],
          "5+": [{ do: "level", to: 7 }, { do: "trait", trait: "wide", count: 4 }],
        },
      },
    });
    const out = playSteps(reroll);
    expect(checkTips(reroll, out)).toEqual([]);
    expect(textOf(out, "Stage 3")).toBe(
      "Level to 6 at 3-2. If you're still losing fights with Unit C by 3-2, switch to a board built around 4-cost units instead. If you're winning, bank the gold for your Stage 4 rolls.",
    );
    expect(textOf(out, "Stage 4")).toMatch(
      /^From here, slow roll at level 6: each round, reroll only with the gold above 50, so you keep the most interest\. Keep going until Unit C reaches 3 stars, which takes 9 copies\. 2-cost units show up most at level 6 \(40 in 100 shop slots\)\. If Unit C won't reach 3 stars, Unit D at 2 stars can do the damage instead\./,
    );
    expect(textOf(out, "Stage 5 and later")).toMatch(/^Once your 3-stars are done, level to 7 and add Unit B, Unit E and Unit G, so you can play 4 Wide units\./);
  });
});

describe("item holders from two sources", () => {
  it("prefers holders both name, then the saved guide's, then the notes'; never the carry", () => {
    const base = fastInput();
    expect(itemHolders(base).map((x) => x.id)).toEqual(["A"]);
    expect(itemHolders({ ...base, early: [B, X] }).map((x) => x.id)).toEqual(["Y"]);
    expect(itemHolders({ ...base, notes: { ...base.notes!, holders: [Y, A] } }).map((x) => x.id)).toEqual(["A"]);
    expect(itemHolders({ ...base, early: [], notes: { ...base.notes!, holders: [E] } })).toEqual([]);
  });
});

describe("checkTips on the stage walk", () => {
  const run = (over: Partial<TipInput> = {}, stageOver: Partial<Record<StageKey, NoteStep[]>> = {}) => {
    const input = fastInput(over, stageOver);
    return checkTips(input, playSteps(input));
  };

  it("catches a unit on neither board nor a holder", () => {
    const off = u("Q", 3, ["pair"]);
    const notes = { ...fastInput().notes!, units: [off], stages: stages({ "3": [{ do: "play", units: ["Q"] }, { do: "level", to: 7, at: "3-5" }, { do: "save", for: "4-2" }] }) };
    expect(run({ notes })).toEqual(
      expect.arrayContaining([expect.stringMatching(/names Q, which is not on the board/)]),
    );
  });

  it("catches a pattern that contradicts the Plan's style", () => {
    expect(run({ notes: { ...fastInput().notes!, pattern: "reroll-3" } })).toEqual(expect.arrayContaining([expect.stringMatching(/contradicts the Plan's fast-level style/)]));
  });

  it("catches a level that goes down, a roll below the level reached, and a reroll-style roll on a fast board", () => {
    expect(run({}, { "5+": [{ do: "level", to: 6, at: "5-2" }] })).toEqual(expect.arrayContaining([expect.stringMatching(/level 6 comes after level 8/)]));
    expect(
      run({}, { "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", at: "4-5", level: 7, for: [{ unit: "E", stars: 2 }] }] }),
    ).toEqual(expect.arrayContaining([expect.stringMatching(/rolls at level 7, but the walk has reached level 8/), expect.stringMatching(/fast board rolls at level 7/)]));
  });

  it("catches a round outside its stage and a round that goes back", () => {
    expect(run({}, { "3": [{ do: "level", to: 7, at: "4-1" }] })).toEqual(expect.arrayContaining([expect.stringMatching(/round 4-1 is not in stage 3/)]));
    expect(run({}, { "4": [{ do: "level", to: 8, at: "4-5" }, { do: "roll", at: "4-2", level: 8, for: [{ unit: "E", stars: 2 }] }] })).toEqual(
      expect.arrayContaining([expect.stringMatching(/round 4-2 comes after 4-5/)]),
    );
  });

  it("catches a target off the board or above its shown stars, a false shop reason, an unreachable goal and a save with no roll", () => {
    expect(run({}, { "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", at: "4-2", level: 8, for: [{ unit: "D", stars: 3 }] }] })).toEqual(
      expect.arrayContaining([expect.stringMatching(/Unit D at 3 stars is more than the board shows/)]),
    );
    expect(run({}, { "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", at: "4-2", level: 8, for: [{ unit: "X", stars: 2 }] }] })).toEqual(
      expect.arrayContaining([expect.stringMatching(/roll target X is not on the full board/)]),
    );
    expect(run({}, { "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", at: "4-5", level: 8, for: [{ unit: "E", stars: 2 }] }] })).toEqual(
      expect.arrayContaining([expect.stringMatching(/saves for 4-2, but no roll follows/)]),
    );
    expect(run({}, { "3": [{ do: "trait", trait: "pair", count: 4, why: "shops" }, { do: "level", to: 7, at: "3-5" }, { do: "save", for: "4-2" }] })).toEqual(
      expect.arrayContaining([expect.stringMatching(/Pairs's 4-unit step is not about the shop/)]),
    );
    expect(run({ traits: traits.map((t) => (t.id === "trio" ? { ...t, members: 2 } : t)) })).toEqual(expect.arrayContaining([expect.stringMatching(/Trios cannot reach 3/)]));
  });

  it("catches a trait goal the card's units cannot reach at that level, counting 5-costs only from Stage 5", () => {
    // Pairs on the card: A, B, F, X (four), but only three fit beside nothing else at level 3.
    expect(run({}, { "3": [{ do: "level", to: 6, at: "3-2" }, { do: "trait", trait: "pair", count: 4 }, { do: "level", to: 7, at: "3-5" }, { do: "save", for: "4-2" }] })).toEqual([]);
    expect(run({}, { "1-2": [{ do: "level", to: 3, at: "2-1" }, { do: "trait", trait: "pair", count: 4 }] })).toEqual(
      expect.arrayContaining([expect.stringMatching(/the card's units reach 3 Pairs at level 3 in Stages 1-2, not 4/)]),
    );
    expect(bestTraitCount([G, B, C, E], "wide", 4, false)).toBe(3);
    expect(bestTraitCount([G, B, C, E], "wide", 4, true)).toBe(4);
    expect(bestTraitCount([{ ...G, slots: 2, bonus: { wide: 2 } }, B], "wide", 2, true)).toBe(3);
  });

  it("catches a fast board's level at a round the level guide does not give", () => {
    const levelGuide = { 7: ["3-5", "4-1"], 8: ["4-2", "4-5", "4-1"] };
    expect(run({ levelGuide })).toEqual([]);
    expect(run({ levelGuide }, { "4": [{ do: "level", to: 8, at: "4-3" }, { do: "roll", at: "4-3", level: 8, for: [{ unit: "E", stars: 2 }] }] })).toEqual(
      expect.arrayContaining([expect.stringMatching(/level 8 at 4-3 is not a round the level guide gives/)]),
    );
  });
});

describe("usual timings", () => {
  const timings = {
    "fast-8-9": [
      { level: 4, at: "2-1" },
      { level: 5, at: "2-5" },
      { level: 6, at: "3-2" },
      { level: 7, at: "3-5" },
      { level: 8, at: "4-2" },
      { level: 9, at: "5-2" },
    ],
    "reroll-2": [
      { level: 4, at: "2-1" },
      { level: 5, at: "2-5" },
      { level: 6, at: "3-2" },
      { level: 7, at: "4-5" },
    ],
  };

  it("fill the levels below the notes' first level, in their stages, after the opening advice", () => {
    const filled = fillTimings(stages(), timings["fast-8-9"]);
    expect(filled["1-2"].map((s) => s.do)).toEqual(["streak", "holdItems", "level", "level", "fallback"]);
    expect(filled["3"][0]).toEqual({ do: "level", to: 6, at: "3-2" });
    expect(filled["4"]).toEqual(stages()["4"]);
  });

  it("give a board without notes a checked stage walk: a fast board levels on time and rolls at its style level", () => {
    const base = fastInput({ notes: undefined });
    const notes = derivedNotes(base, timings)!;
    expect(notes.derived).toBe(true);
    const input = { ...base, notes };
    const out = playSteps(input);
    expect(checkTips(input, out)).toEqual([]);
    expect(out.map((s) => s.label)).toEqual(["Plan", "Stages 1-2", "Stage 3", "Stage 4", "Stage 5 and later"]);
    expect(textOf(out, "Stage 3")).toBe("Level to 6 at 3-2 and to 7 at 3-5.");
    expect(textOf(out, "Stage 4")).toMatch(/^Level to 8 at 4-2, then roll for Unit E, since 4-cost units fill 30 in 100 shop slots there, against 10 at level 7\./);
  });

  it("give a reroll board a roll for its carry at 2 stars, then a slow roll for its 3-stars, at its reroll level", () => {
    const base = fastInput({ notes: undefined, style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, rollLevel: 6, carryId: "C" });
    const notes = derivedNotes(base, timings)!;
    const input = { ...base, notes };
    const out = playSteps(input);
    expect(checkTips(input, out)).toEqual([]);
    expect(textOf(out, "Stage 3")).toMatch(/^Level to 6 at 3-2, then roll for Unit C at 2 stars, since 2-cost units show up most at level 6 \(40 in 100 shop slots\)\. From here, slow roll at level 6/);
    // No pattern timings, or no reroll level: no derived plan.
    expect(derivedNotes({ ...base, rollLevel: null }, timings)).toBeUndefined();
    expect(derivedNotes(base, {})).toBeUndefined();
  });
});

describe("board-notes.json", () => {
  const cat: NotesCatalogue = {
    unit: (id) => ["A", "B", "C"].includes(id),
    item: (id) => (id === "part" ? { component: true, emblem: false } : id === "sword" ? { component: false, emblem: false } : id === "badge" ? { component: false, emblem: true } : null),
    trait: (id) => (id === "pair" ? { breakpoints: [2, 4] } : null),
    boardIds: new Set(["b1"]),
  };
  const note: BoardNote = {
    pattern: "fast-8-9",
    beginner: false,
    playWhen: [{ kind: "item", item: "sword" }],
    itemHolders: ["A"],
    stages: {
      "1-2": [{ do: "streak" }],
      "3": [{ do: "level", to: 7, at: "3-5" }],
      "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", level: 8, at: "4-2", for: [{ unit: "B", stars: 2 }] }],
      "5+": [{ do: "level", to: 9, at: "5-2" }],
    },
    augmentPriority: [["ITEMS"], ["ECON"]],
  };
  const file = (n: Partial<BoardNote> = {}, id = "b1"): BoardNotesFile => ({ source: "notes", patch: "1.1", checkedOn: "2026-01-01", boards: { [id]: { ...note, ...n } } });

  it("accepts a good file", () => {
    expect(validateBoardNotes(file(), cat)).toEqual([]);
  });

  it("rejects unknown ids, kinds of item, bad rounds, falling levels, wrong steps and repeated augment kinds", () => {
    expect(validateBoardNotes(file({}, "nope"), cat)).toEqual([expect.stringMatching(/not a saved board/)]);
    expect(validateBoardNotes(file({ itemHolders: ["Z"] }), cat)).toEqual([expect.stringMatching(/unit Z is not in the catalogue/)]);
    expect(validateBoardNotes(file({ playWhen: [{ kind: "parts", item: "sword" }] }), cat)).toEqual([expect.stringMatching(/not an item part/)]);
    expect(validateBoardNotes(file({ playWhen: [{ kind: "emblem", item: "sword" }] }), cat)).toEqual([expect.stringMatching(/not an emblem/)]);
    const bad = (stage: StageKey, steps: NoteStep[]) => validateBoardNotes(file({ stages: { ...note.stages, [stage]: steps } }), cat);
    expect(bad("3", [{ do: "level", to: 7, at: "3-9" }])).toEqual([expect.stringMatching(/not stage-round/)]);
    expect(bad("3", [{ do: "level", to: 7, at: "4-1" }])).toEqual(expect.arrayContaining([expect.stringMatching(/not in stage 3/)]));
    expect(bad("5+", [{ do: "level", to: 6, at: "5-2" }])).toEqual([expect.stringMatching(/level 6 comes after level 8/)]);
    expect(bad("3", [{ do: "trait", trait: "pair", count: 3 }])).toEqual([expect.stringMatching(/3 is not a step of pair/)]);
    expect(bad("4", [{ do: "roll", level: 8, for: [{ unit: "B", stars: 4 }] }])).toEqual([expect.stringMatching(/4 stars is not 1 to 3/)]);
    expect(validateBoardNotes(file({ augmentPriority: [["ITEMS"], ["ITEMS"]] }), cat)).toEqual([expect.stringMatching(/listed twice/)]);
    expect(roundInStage("2-5", "1-2")).toBe(true);
    expect(roundInStage("6-1", "5+")).toBe(true);
    expect(roundInStage("4-1", "3")).toBe(false);
  });

  it("the saved file for the current set resolves against the catalogue and the saved boards", () => {
    const dir = path.join(process.cwd(), "data", "sets", String(currentSetNumber()));
    if (!existsSync(path.join(dir, "board-notes.json"))) return;
    const notes = JSON.parse(readFileSync(path.join(dir, "board-notes.json"), "utf8")) as BoardNotesFile;
    const boards = JSON.parse(readFileSync(path.join(dir, "meta-boards.json"), "utf8")) as MetaBoardsFile;
    expect(validateBoardNotes(notes, notesCatalogue(getSetLookup(currentSetNumber())!, boards))).toEqual([]);
  });
});

describe("card lines from notes", () => {
  it("writes conditions in our words, with a or an", () => {
    const name = (id: string) => ({ sword: "Big Sword", part: "Bow", badge: "Invoker Emblem", A: "Unit A", pair: "Pairs" })[id] ?? id;
    expect(
      playWhenLines(
        [
          { kind: "item", item: "sword" },
          { kind: "parts", item: "part" },
          { kind: "emblem", item: "badge" },
          { kind: "early-unit", unit: "A" },
          { kind: "early-trait", trait: "pair" },
          { kind: "augment", augment: "ITEMS" },
        ],
        name,
      ),
    ).toEqual([
      "you've built Big Sword early, because the carry leans on it",
      "you keep picking up Bows (an item part)",
      "you hold an Invoker Emblem (an item that adds a trait), which makes it much stronger",
      "you find Unit A early",
      "your early units are mostly Pairs",
      "you've taken an item augment early",
    ]);
  });

  it("ranks augment kinds, with equal kinds joined by or", () => {
    expect(augmentPriorityLine([["ITEMS", "EMBLEM"], ["ECON"], ["COMBAT"]])).toBe("Augment kinds that suit it, best first: item or emblem, then economy, then combat.");
    expect(augmentPriorityLine([["COMBAT"]])).toBe("Augment kinds that suit it: combat.");
    expect(augmentPriorityLine([])).toBeNull();
  });
});

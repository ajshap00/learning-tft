import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { notesCatalogue, type MetaBoardsFile } from "@/lib/boards/derive";
import {
  augmentPriorityLine,
  roundInStage,
  validateBoardNotes,
  type BoardNote,
  type BoardNotesFile,
  type NotesCatalogue,
  type NoteStep,
  type StageKey,
} from "@/lib/boards/notes";
import { bestTraitCount, checkTips, derivedNotes, fillTimings, itemHolders, playSteps, swapWritten, type PlayStep, type TipInput, type TipTrait, type TipUnit } from "@/lib/boards/tips";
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
    expect(textOf(steps, "Plan")).toBe("A fast 8 board: level up first, roll later.");
  });

  it("says what to play first in Stages 1-2, keeping three bullets: the missing-items fallback goes first", () => {
    expect(textOf(steps, "Stages 1-2")).toBe("Play Unit A, Unit B and Unit X early. Play your strongest board to build a win streak. Unit A holds items until you find Unit E.");
    expect(steps[1].sentences[1].parts).toEqual(["Play your strongest board to build a ", { term: "streak", text: "win streak" }, "."]);
  });

  it("gives a trait goal with a shop reason and the level in Stage 3; the save goes when the card runs long", () => {
    expect(textOf(steps, "Stage 3")).toBe("Aim for 3 Trios: shops then offer more Trios units, like Unit D. Level to 7 around 3-5.");
  });

  it("joins a level and a roll at the same round, with no other upgrades first, then 3-stars to keep buying, the rest and the leavers in Stage 4", () => {
    expect(textOf(steps, "Stage 4")).toBe("Level to 8 around 4-2 and roll for 2-star Unit E first. Keep buying Unit C: this board wants it at 3 stars. Add Unit F; swap out Unit X.");
  });

  it("finishes with the last level and the 5-costs, then the swaps, in Stage 5, and never says a fact twice", () => {
    expect(textOf(steps, "Stage 5 and later")).toBe("Level to 9 around 5-2 once Unit E is 2-star. Add Unit G when you find one. Play Unit H if you miss Unit G.");
  });

  it("rolls for upgrades in order, with each star level beside its unit", () => {
    const ordered = fastInput({}, {
      "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", at: "4-2", level: 8, ordered: true, for: [{ unit: "C", stars: 3 }, { unit: "E", stars: 2 }] }],
      "3": [{ do: "level", to: 7, at: "3-5" }],
    });
    const out = playSteps(ordered);
    expect(checkTips(ordered, out)).toEqual([]);
    // Over the bullet's 14 words together ("Unit C" is two words), so the level and the roll take a bullet each.
    expect(textOf(out, "Stage 4")).toBe("Level to 8 around 4-2. Then roll for 3-star Unit C, then 2-star Unit E. Add Unit D and Unit F; swap out Unit X.");
  });

  it("names a slow roll (linked to the glossary, not explained), a losing carry's fallback by a round and a save for a stage", () => {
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
    expect(textOf(out, "Plan")).toBe("A reroll board: stay at a low level and roll there for 3-star key units.");
    expect(textOf(out, "Stage 3")).toBe("Level to 6 around 3-2. If your health is low at 3-2, stop saving and stabilize. Save gold toward 50 for stage 4.");
    // A 2-cost carry slow rolled from the start: when to roll down instead comes next (docs/rules/spending.md rule 3), ahead of the backup.
    expect(textOf(out, "Stage 4")).toBe("Slow roll at level 6 for 3-star Unit C. Roll down if health gets low. Add Unit D and Unit F as you find them.");
    expect(out.find((s) => s.label === "Stage 4")!.sentences[0].parts).toEqual([{ term: "slow roll", text: "Slow roll" }, " at level 6 for 3-star Unit C."]);
    expect(textOf(out, "Stage 5 and later")).toMatch(/^Once the 3-stars are done or you settle for 2-stars, level to 7\. Add Unit E and Unit G for 4 Wide\./);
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
    expect(
      // No Stage 5 plan, so the card stays short enough to keep the save.
      run({}, { "3": [{ do: "level", to: 7, at: "3-5" }, { do: "save", for: "4-2" }], "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", at: "4-5", level: 8, for: [{ unit: "E", stars: 2 }] }], "5+": [] }),
    ).toEqual(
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
    "reroll-3": [
      { level: 4, at: "2-1" },
      { level: 5, at: "2-5" },
      { level: 6, at: "3-2" },
      { level: 7, at: "4-1" },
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
    expect(textOf(out, "Stage 3")).toBe("Level to 6 around 3-2, 7 around 3-5.");
    expect(textOf(out, "Stage 4")).toMatch(/^Level to 8 around 4-2 and roll for Unit E\./);
  });

  it("give a 2-cost reroll board a slow roll at its reroll level with when to roll down, and a 3-cost one a roll for its carry at 2 stars first", () => {
    const base = fastInput({ notes: undefined, style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, rollLevel: 6, carryId: "C" });
    const notes = derivedNotes(base, timings)!;
    const input = { ...base, notes };
    const out = playSteps(input);
    expect(checkTips(input, out)).toEqual([]);
    // docs/rules/spending.md rule 3: slow roll while healthy; roll down if health gets low or the window (late stage 3) ends with the carry 1-star.
    expect(textOf(out, "Stage 3")).toBe("Level to 6 around 3-2. Slow roll at level 6 for 3-star Unit C. Roll down if health gets low, or Unit C isn't 2-star late in stage 3.");
    // The levelling guide's reroll round wins over the round the level is reached when it is later (level 5 rolls around 3-1).
    const five = { ...base, rollLevel: 5 };
    const late = derivedNotes(five, timings, { 5: "3-1" })!;
    expect(late.stages["3"].find((s) => s.do === "roll")).toMatchObject({ level: 5, at: "3-1" });
    expect(late.stages["1-2"].some((s) => s.do === "roll")).toBe(false);
    expect(checkTips({ ...five, notes: late }, playSteps({ ...five, notes: late }))).toEqual([]);
    // A 3-cost carry is found at 2 stars first, then the 3-stars are slow rolled (data/levelling.json reroll rows).
    const three = fastInput({ notes: undefined, style: { raw: "3-Cost Reroll", kind: "reroll", carryCost: 3 }, rollLevel: 7, carryId: "D" });
    const threeNotes = derivedNotes(three, timings)!;
    const threeOut = playSteps({ ...three, notes: threeNotes });
    expect(checkTips({ ...three, notes: threeNotes }, threeOut)).toEqual([]);
    expect(textOf(threeOut, "Stage 4")).toMatch(/^Level to 7 around 4-1 and roll for 2-star Unit D\. Then slow roll at level 7 for 3-star Unit C\./);
    // No pattern timings, or no reroll level: no derived plan.
    expect(derivedNotes({ ...base, rollLevel: null }, timings)).toBeUndefined();
    expect(derivedNotes(base, {})).toBeUndefined();
  });
});

describe("board-notes.json", () => {
  const cat: NotesCatalogue = {
    unit: (id) => ["A", "B", "C"].includes(id),
    trait: (id) => (id === "pair" ? { breakpoints: [2, 4] } : null),
    boardIds: new Set(["b1"]),
  };
  const note: BoardNote = {
    pattern: "fast-8-9",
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

  it("accepts a note with no stages (augment facts only), but not one with a stage missing", () => {
    expect(validateBoardNotes(file({ stages: undefined }), cat)).toEqual([]);
    const partial: Partial<NonNullable<BoardNote["stages"]>> = { ...note.stages! };
    delete partial["3"];
    expect(validateBoardNotes(file({ stages: partial as BoardNote["stages"] }), cat)).toEqual([expect.stringMatching(/stage 3 is missing/)]);
  });

  it("rejects unknown ids, bad rounds, falling levels, wrong steps and repeated augment kinds", () => {
    expect(validateBoardNotes(file({}, "nope"), cat)).toEqual([expect.stringMatching(/not a saved board/)]);
    expect(validateBoardNotes(file({ itemHolders: ["Z"] }), cat)).toEqual([expect.stringMatching(/unit Z is not in the catalogue/)]);
    const bad = (stage: StageKey, steps: NoteStep[]) => validateBoardNotes(file({ stages: { ...note.stages!, [stage]: steps } }), cat);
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
  it("ranks augment kinds, with equal kinds joined by or", () => {
    expect(augmentPriorityLine([["ITEMS", "EMBLEM"], ["ECON"], ["COMBAT"]])).toBe("Augments, best first: item or emblem, then economy, then combat.");
    expect(augmentPriorityLine([["COMBAT"]])).toBe("Augments that suit it: combat.");
    expect(augmentPriorityLine([])).toBeNull();
  });
});

// Fixes made when the meta database's widely agreed boards got cards (2026-11-13): long lines split, not dropped.
describe("long stage lines", () => {
  it("joins a level run with a roll at its last level when it fits one bullet", () => {
    const input = fastInput({
      style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 },
      rollLevel: 5,
      carryId: "C",
      early: [A, B, C],
      notes: {
        pattern: "reroll-2",
        holders: [],
        units: [],
        stages: {
          "1-2": [{ do: "level", to: 4, at: "2-1" }, { do: "level", to: 5, at: "2-5" }, { do: "roll", level: 5, at: "2-5", for: [{ unit: "C", stars: 2 }] }],
          "3": [{ do: "level", to: 6, at: "3-2" }],
          "4": [{ do: "level", to: 7, at: "4-5" }],
          "5+": [],
        },
      },
    });
    const out = playSteps(input);
    expect(checkTips(input, out)).toEqual([]);
    expect(textOf(out, "Stages 1-2")).toContain("Level to 4 around 2-1, 5 around 2-5 and roll for 2-star Unit C.");
  });

  it("splits a level and a long roll list, and a long add-and-swap-out line, into two bullets", () => {
    const [Z, W, V] = [u("Z", 1, ["pair"]), u("W", 1, ["trio"]), u("V", 1, ["pair"])];
    const input = fastInput(
      { board: [A, B, { ...C, stars: 1 }, D, E, F, G], early: [{ ...A, holdsItems: true }, B, X, Y, Z, W, V] },
      { "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", at: "4-2", level: 8, for: [{ unit: "E", stars: 2 }] }] },
    );
    const out = playSteps(input);
    expect(checkTips(input, out)).toEqual([]);
    const s4 = out.find((s) => s.label === "Stage 4")!.sentences.map((x) => x.text);
    expect(s4).toContain("Swap out Unit X, Unit Y, Unit Z, Unit W and Unit V.");
    expect(s4.some((t) => t.startsWith("Add ") && !t.includes("swap out"))).toBe(true);
  });

  it("gives swaps for one unit one clause, and checks it the right way round", () => {
    const input = fastInput({ upgrades: [{ unit: u("H", 5, ["wide"]), replaces: G }, { unit: u("I", 5, ["wide"]), replaces: G }] });
    const out = playSteps(input);
    expect(checkTips(input, out)).toEqual([]);
    expect(textOf(out, "Stage 5 and later")).toContain("Play Unit H or Unit I if you miss Unit G.");
    expect(swapWritten("Play Unit H or Unit I if you miss Unit G.", "Unit I", "Unit G", "if you miss")).toBe(true);
    expect(swapWritten("Ahri or Alune can replace Cassiopeia; Rakan can replace Ornn.", "Rakan", "Ornn", "can replace")).toBe(true);
    expect(swapWritten("Ahri or Alune can replace Cassiopeia.", "Rakan", "Cassiopeia", "can replace")).toBe(false);
    expect(swapWritten("Play Ahri if you miss Cassiopeia.", "Ahri", "Cassiopeia", "can replace")).toBe(false);
  });
});

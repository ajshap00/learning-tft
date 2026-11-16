import { describe, expect, it } from "vitest";
import type { NoteStep, StageKey } from "@/lib/boards/notes";
import type { TipInput, TipUnit } from "@/lib/boards/tips";
import {
  checkWhen,
  commitSignal,
  contestFact,
  emblemFact,
  holderFact,
  partDependency,
  partShare,
  pivotFact,
  pivotSignal,
  rollLevelOf,
  signalText,
  stopSignal,
  whenLines,
  whenSignals,
  type BoardWhen,
  type PivotBoard,
  type PivotFact,
  type WhenContext,
  type WhenItem,
  type WhenSignal,
} from "@/lib/boards/when";

const u = (id: string, cost: number, traitIds: string[], stars = 1): TipUnit => ({ id, name: `Unit ${id}`, cost, stars, traitIds });
const A = u("A", 1, ["bloom"]);
const B = u("B", 1, ["bloom"]);
const C = u("C", 2, ["bloom", "wide"], 3);
const D = u("D", 3, ["wide"], 3);
const E = u("E", 4, ["wide"]);
const G = u("G", 5, ["wide"]);
const X = u("X", 2, ["bloom"]);

const items: Record<string, WhenItem> = {
  blade: { id: "blade", name: "Big Blade", component: false, parts: ["bow", "rod"] },
  string: { id: "string", name: "Long Bow", component: false, parts: ["bow", "vest"] },
  plate: { id: "plate", name: "Plate", component: false, parts: ["vest", "vest"] },
  bow: { id: "bow", name: "Bow", component: true, parts: [] },
  rod: { id: "rod", name: "Rod", component: true, parts: [] },
  vest: { id: "vest", name: "Vest", component: true, parts: [] },
  badge: { id: "badge", name: "Wide Emblem", component: false, parts: ["vest", "rod"], emblemTraitId: "wide" },
  bloomBadge: { id: "bloomBadge", name: "Bloom Emblem", component: false, parts: ["vest", "rod"], emblemTraitId: "bloom" },
  odd: { id: "odd", name: "Odd Emblem", component: false, parts: [], emblemTraitId: "nothing" },
};

/** A fast 8 plan: level 8 and roll for Unit E at 4-2, with a 3-2 fallback. */
const fastStages = (over: Partial<Record<StageKey, NoteStep[]>> = {}): Record<StageKey, NoteStep[]> => ({
  "1-2": [{ do: "level", to: 4, at: "2-1" }],
  "3": [{ do: "level", to: 6, at: "3-2" }, { do: "fallback", if: "shaky", by: "3-2", then: "four-cost-board" }],
  "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", level: 8, at: "4-2", for: [{ unit: "E", stars: 2 }] }],
  "5+": [{ do: "level", to: 9, at: "5-2" }],
  ...over,
});
const tipInput = (over: Partial<TipInput> = {}): TipInput => ({
  board: [A, C, E, G],
  carryId: "E",
  style: { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 },
  rollLevel: null,
  early: [A, B, X],
  upgrades: [],
  traits: [
    { id: "bloom", name: "Bloom", breakpoints: [3, 5], members: 6 },
    { id: "wide", name: "Wide", breakpoints: [2, 4], members: 6 },
  ],
  // Set 18's shop odds per level (data/sets/18/set-details.json): level 8 shows 30% 4-costs, level 9 15% 5-costs.
  shopOdds: [[1, 0, 0, 0, 0], [1, 0, 0, 0, 0], [0.75, 0.25, 0, 0, 0], [0.55, 0.3, 0.15, 0, 0], [0.45, 0.33, 0.2, 0.02, 0], [0.3, 0.4, 0.25, 0.05, 0], [0.19, 0.3, 0.4, 0.1, 0.01], [0.15, 0.2, 0.32, 0.3, 0.03], [0.1, 0.17, 0.25, 0.33, 0.15], [0.05, 0.1, 0.2, 0.4, 0.25]],
  copiesForThreeStar: 9,
  maxInterestGold: 50,
  notes: { pattern: "fast-8-9", stages: fastStages(), holders: [], units: [] },
  ...over,
});
const ctx = (over: Partial<WhenContext> = {}, input: Partial<TipInput> = {}): WhenContext => ({
  tipInput: tipInput(input),
  item: (id) => items[id] ?? null,
  trait: (id) => ({ bloom: { name: "Bloom", breakpoints: [3, 5] }, wide: { name: "Wide", breakpoints: [2, 4] } })[id] ?? null,
  // The card shows the carry with both items; item lines name only items the card shows (audit B-6).
  carryItems: ["blade", "string"],
  // The carry's two most recommended items (the emblem aside) are both built from Bow.
  recommended: ["blade", "bloomBadge", "string"],
  emblems: [],
  pool: [30, 25, 18, 10, 9],
  copiesToUpgrade: 3,
  emblemRequired: [],
  ...over,
});

/** A 2-cost reroll board: roll for 3-star Unit C at level 6 on 3-2. */
const reroll2: Partial<TipInput> = {
  board: [A, C, E, G],
  carryId: "C",
  style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 },
  rollLevel: 6,
  notes: {
    pattern: "reroll-2",
    stages: {
      "1-2": [{ do: "level", to: 4, at: "2-1" }, { do: "level", to: 5, at: "2-5" }],
      "3": [{ do: "level", to: 6, at: "3-2" }, { do: "roll", level: 6, at: "3-2", for: [{ unit: "C", stars: 3 }] }],
      "4": [{ do: "level", to: 7, at: "4-5" }],
      "5+": [{ do: "level", to: 8, at: "5-2" }],
    },
    holders: [],
    units: [],
  },
};
/** A 3-cost reroll board: save, then roll for 3-star Unit D at level 7 on 4-1. */
const reroll3: Partial<TipInput> = {
  board: [A, D, E, G],
  carryId: "D",
  style: { raw: "3-Cost Reroll", kind: "reroll", carryCost: 3 },
  rollLevel: 7,
  notes: {
    pattern: "reroll-3",
    stages: {
      "1-2": [{ do: "level", to: 4, at: "2-1" }],
      "3": [{ do: "level", to: 6, at: "3-2" }],
      "4": [{ do: "level", to: 7, at: "4-1" }, { do: "roll", level: 7, at: "4-1", for: [{ unit: "D", stars: 3 }] }],
      "5+": [{ do: "level", to: 8, at: "5-2" }],
    },
    holders: [],
    units: [],
  },
};
const spread = { recommended: ["blade", "plate"] };
const texts = (c: WhenContext, when: BoardWhen = whenSignals(c)) => {
  const box = whenLines(c, when);
  return [...box.play.map((l) => `PLAY ${l.text}`), ...box.skip.map((l) => `SKIP ${l.text}`)];
};
const decideTexts = (c: WhenContext) => whenLines(c, whenSignals(c)).decide.map((l) => l.text);
const checkDecide = (c: WhenContext, play: WhenSignal[], skip: WhenSignal[], decide: WhenSignal[]) => checkWhen(c, whenLines(c, { play, skip, decide }));
const check = (c: WhenContext, play: WhenSignal[], skip: WhenSignal[]) => checkWhen(c, whenLines(c, { play, skip }));

describe("When to play it: the box from the board's facts", () => {
  it("a fast board: dependencies first, then the gold for its roll; skip on the plan's fallback and the carry's contest; a missing part is a decision", () => {
    const c = ctx();
    expect(texts(c)).toEqual([
      // The items named are the ones the card shows on the carry (audit B-6).
      "PLAY Your early components include a Bow: Big Blade and Long Bow use one.",
      "PLAY You hold a Bloom Emblem: on the carry it takes Bloom to 3.",
      // Hold to the interest cap until the roll; the plan then levels to 9 at 5-2.
      "PLAY You can hold 50 gold, the interest cap, until 4-2, then reach level 9 at 5-2.",
      // The plan's own fallback: no upgrade asked for, only the roll it would otherwise save for.
      "SKIP Low on health at 3-2: the 4-2 roll comes too late; stop saving and stabilize.",
      // Unit C is a 3-star on the board: one rival already makes it much harder (docs/rules/spending.md rule 3b), so it
      // bears contest worse than the carry, a 4-cost 2-star that bears two rivals (config contestSpare).
      "SKIP Another player contests Unit C: two 3-stars need 18 of 25 copies.",
    ]);
    // One missing component is no reason to skip (audit B-7): it depends on the board's strength, under Commit or pivot.
    expect(decideTexts(c)).toContain("No Bow by 4-2: if your board is strong, still play it; a later Bow finishes Big Blade.");
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("marks glossary words once per box", () => {
    const c = ctx({ ...spread }, reroll2);
    const box = whenLines(c, whenSignals(c));
    expect(box.play[0].parts).toEqual(["You need to ", { term: "stabilize", text: "stabilize" }, " early: this board rolls at 3-2, at level 6."]);
    const contest = box.skip.find((l) => l.signal.kind === "contested")!;
    expect(contest.parts).toEqual(["Another player ", { term: "contested", text: "contests" }, " Unit C: two 3-stars need 18 of 25 copies."]);
    const pivot = ctx({ pivot: { board: "b", name: "Bloom", items: ["blade", "string"], of: 3, units: 1, match: "items", rerolls: false, level: 8, when: "now" } });
    const lines = whenLines(pivot, whenSignals(pivot));
    expect(lines.decide.find((l) => l.signal.kind === "pivot")!.parts).toEqual(["With two rivals on Unit E, ", { term: "pivot", text: "pivot" }, " to Bloom at level 8 if the roll misses, keeping two items."]);
  });

  it("a fast board without dependencies: its gold and shop odds, which early units stay, contest judged for a 2-star carry, low health before the roll", () => {
    const c = ctx({ ...spread }, { board: [A, E, G], notes: { pattern: "fast-8-9", stages: fastStages({ "3": [{ do: "level", to: 6, at: "3-2" }] }), holders: [], units: [] } });
    expect(texts(c)).toEqual([
      "PLAY You can hold 50 gold, the interest cap, until 4-2, then reach level 9 at 5-2.",
      "PLAY You open with Unit A, Unit B or Unit X: Unit A stays to the end.",
      "SKIP Two or more rivals contest Unit E: three 2-stars need 9 of 10 copies.",
    ]);
    // The gold line already says the board waits for 4-2; with no level after the roll, it gives the shop share.
    const flat = ctx({ ...spread }, { board: [A, E, G], notes: { pattern: "fast-8-9", stages: fastStages({ "3": [{ do: "level", to: 6, at: "3-2" }], "5+": [] }), holders: [], units: [] } });
    expect(texts(flat)[0]).toBe("PLAY You can hold 50 gold, the interest cap, until 4-2: level 8 shops are 30% 4-costs.");
    expect(checkWhen(flat, whenLines(flat, whenSignals(flat)))).toEqual([]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("a fast 9 board can wait for level 9 on a strong start; a 5-cost 2-star bears one rival", () => {
    const stages = fastStages({ "3": [], "4": [{ do: "level", to: 8, at: "4-2" }], "5+": [{ do: "level", to: 9, at: "5-2" }, { do: "roll", level: 9, at: "5-2", for: [{ unit: "G", stars: 1 }] }] });
    const c = ctx({ ...spread }, { board: [A, E, G], carryId: "G", style: { raw: "Fast 9", kind: "fast-level", level: 9 }, notes: { pattern: "fast-8-9", stages, holders: [], units: [] } });
    expect(texts(c)).toEqual([
      "PLAY You can reach level 9 by 5-2 with 50 gold, the interest cap, in hand.",
      // The early units come before the strong-start line, whose other half is the low-health skip line.
      "PLAY You open with Unit A, Unit B or Unit X: Unit A stays to the end.",
      "PLAY You have a strong start and high health: you can wait for level 9 at 5-2.",
      "SKIP Two or more rivals contest Unit G: three 2-stars would use all 9 copies.",
      "SKIP Your health is low in stage 4: you can't hold out for level 9 at 5-2.",
    ]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
    // A plan that streaks says so instead.
    const streaks = ctx({ ...spread }, { ...c.tipInput, notes: { pattern: "fast-8-9", stages: { ...stages, "1-2": [{ do: "streak" }, ...stages["1-2"]] }, holders: [], units: [] } });
    expect(texts(streaks)[2]).toBe("PLAY You open on a win streak: its gold helps pay for level 9 at 5-2.");
    expect(checkWhen(streaks, whenLines(streaks, whenSignals(streaks)))).toEqual([]);
  });

  it("says when a carry is rare at the level it rolls at: a 5-cost carry rolled for at level 8", () => {
    const stages = fastStages({ "3": [], "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", level: 8, at: "4-2", for: [{ unit: "G", stars: 1 }, { unit: "E", stars: 1 }] }] });
    const c = ctx({ ...spread }, { board: [A, E, G], carryId: "G", notes: { pattern: "fast-8-9", stages, holders: [], units: [] } });
    // Level 8 shops are 3% 5-costs, under BOARD_WHEN.econMinShare: the line says so and names the level that shows them more.
    expect(texts(c)[0]).toBe("PLAY You can level past 4-2: 5-costs are 3% of level 8 shops, 15% at level 9.");
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("a board that rolls in stage 3 is how you stabilize; a 2-cost 3-star bears no rival", () => {
    const c = ctx({ ...spread }, reroll2);
    expect(texts(c)).toEqual([
      "PLAY You need to stabilize early: this board rolls at 3-2, at level 6.",
      "PLAY You open with Unit A, Unit B or Unit X: Unit A stays to the end.",
      // docs/rules/spending.md rule 3b: one rival on a 3-star makes it much harder at any cost.
      "SKIP Another player contests Unit C: two 3-stars need 18 of 25 copies.",
    ]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("a 3-cost reroll board banks gold while buying copies, cannot bear one rival and cannot wait on low health", () => {
    const c = ctx({ ...spread }, reroll3);
    expect(texts(c)).toEqual([
      "PLAY You can bank 50 gold through stage 3 while buying copies for the 4-1 roll.",
      "PLAY You open with Unit A, Unit B or Unit X: Unit A stays to the end.",
      "SKIP Another player contests Unit D: two 3-stars would use all 18 copies.",
      "SKIP Your health is low in stage 3: saving for the 4-1 roll costs too many fights.",
    ]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
    // A fallback before the roll already says what to do when losing: no low-health line beside it.
    const shaky = ctx({ ...spread }, { ...reroll3, notes: { ...reroll3.notes!, stages: { ...reroll3.notes!.stages, "3": [{ do: "level", to: 6, at: "3-2" }, { do: "fallback", if: "shaky", by: "3-2", then: "four-cost-board" }] } } });
    expect(texts(shaky).filter((l) => l.startsWith("SKIP"))).toEqual([
      "SKIP Low on health at 3-2: the 4-1 roll comes too late; stop saving and stabilize.",
      "SKIP Another player contests Unit D: two 3-stars would use all 18 copies.",
    ]);
    expect(checkWhen(shaky, whenLines(shaky, whenSignals(shaky)))).toEqual([]);
  });

  it("says which early units stay on the final board, calling the carry 'the carry' the second time", () => {
    const all = ctx({ ...spread }, { ...reroll2, early: [A, C] });
    expect(signalText(all, { kind: "path", units: ["A", "C"] })).toBe("You find early Unit A or Unit C: both stay to the end.");
    const none = ctx({ ...spread }, { ...reroll2, early: [B, X] });
    expect(signalText(none, { kind: "path", units: ["B", "X"] })).toBe("You open with Unit B or Unit X: they lead in, then give way.");
    const carry = ctx({ ...spread }, { ...reroll2, early: [B, C, X] });
    expect(signalText(carry, { kind: "path", units: ["B", "C", "X"] })).toBe("You open with Unit B, Unit C or Unit X: only the carry stays.");
    const most = ctx({ ...spread }, { ...reroll2, early: [A, B, C] });
    expect(signalText(most, { kind: "path", units: ["A", "B", "C"] })).toBe("You open with Unit A, Unit B or Unit C: all but Unit B stay.");
    for (const c of [all, none, carry, most]) expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
    // A line that claims the wrong early units stay is caught.
    const box = whenLines(most, whenSignals(most));
    box.play[1] = { ...box.play[1], text: "You open with Unit A, Unit B or Unit C: Unit B stays." };
    expect(checkWhen(most, box)).toContainEqual(expect.stringMatching(/the early units that stay are Unit A, the carry/));
  });

  it("an emblem a source says the board needs comes first, play and skip, with the step it holds up", () => {
    const held = ctx({ emblems: [{ item: "badge", holder: "A" }], emblemRequired: ["badge"] }, { board: [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E, G] });
    expect(texts(held)).toEqual([
      "PLAY You hold a Wide Emblem: on Unit A it takes Wide to 4.",
      "PLAY Your early components include a Bow: Big Blade and Long Bow use one.",
      "PLAY You hold a Bloom Emblem: on the carry it takes Bloom to 3.",
      "SKIP No Wide Emblem by 4-2: without it Wide stops short of 4.",
      "SKIP Low on health at 3-2: the 4-2 roll comes too late; stop saving and stabilize.",
      "SKIP Another player contests Unit C: two 3-stars need 18 of 25 copies.",
    ]);
    expect(checkWhen(held, whenLines(held, whenSignals(held)))).toEqual([]);
    // A board that rolls in stage 3 gives the emblem no round.
    const early = ctx({ ...spread, emblems: [{ item: "badge", holder: "A" }], emblemRequired: ["badge"] }, { ...reroll2, board: [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E, G] });
    expect(signalText(early, whenSignals(early).skip[0])).toBe("No Wide Emblem: without it Wide stops short of 4.");
  });

  it("an emblem on the board that no source calls required only makes it stronger: a play line, no skip", () => {
    const held = ctx({ emblems: [{ item: "badge", holder: "A" }] }, { board: [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E, G] });
    const lines = texts(held);
    expect(lines).toContain("PLAY You hold a Wide Emblem: on Unit A it takes Wide to 4.");
    expect(lines.filter((l) => /Wide Emblem/.test(l) && l.startsWith("SKIP"))).toEqual([]);
    expect(checkWhen(held, whenLines(held, whenSignals(held)))).toEqual([]);
    expect(check(held, [{ kind: "emblem", item: "badge" }], [{ kind: "no-emblem", item: "badge", by: "4-2" }])).toEqual([expect.stringMatching(/does not depend on Wide Emblem/)]);
  });

  it("anchors a missing part to the stage 4 board on a level 9 plan, and gives a stage 2 roll no round", () => {
    const stages = fastStages({ "3": [], "4": [{ do: "level", to: 8, at: "4-2" }], "5+": [{ do: "level", to: 9, at: "5-2" }, { do: "roll", level: 9, at: "5-2", for: [{ unit: "G", stars: 1 }] }] });
    const nine = ctx({}, { board: [A, E, G], carryId: "G", style: { raw: "Fast 9", kind: "fast-level", level: 9 }, notes: { pattern: "fast-8-9", stages, holders: [], units: [] } });
    expect(decideTexts(nine)).toContain("No Bow by 4-2: if your board is strong, still play it; a later Bow finishes Big Blade.");
    expect(checkWhen(nine, whenLines(nine, whenSignals(nine)))).toEqual([]);
    const stage2 = { ...reroll2.notes!, stages: { ...reroll2.notes!.stages, "1-2": [{ do: "level", to: 5, at: "2-5" } as NoteStep, { do: "roll", level: 5, at: "2-5", for: [{ unit: "C", stars: 2 }] } as NoteStep], "3": [] } };
    const early = ctx({}, { ...reroll2, notes: stage2 });
    expect(decideTexts(early)).toContain("No Bow: if your board is strong, still play it; a later Bow finishes Big Blade.");
    expect(checkWhen(early, whenLines(early, whenSignals(early)))).toEqual([]);
  });
});

// Coordinator, 2026-11-14 (independent strategy review): rules that changed.
describe("review fixes", () => {
  it("judges contest on every unit the plan takes to 3 stars and names those that bear it worst, the carry first", () => {
    // Unit D (3-cost 3-star) bears one rival; the 2-cost carry's 3-star bears two: the line names Unit D.
    const mixed = ctx({ ...spread }, { ...reroll2, board: [A, C, D, E] });
    expect(texts(mixed).filter((l) => l.startsWith("SKIP"))).toContain("SKIP Another player contests Unit D: two 3-stars would use all 18 copies.");
    expect(checkWhen(mixed, whenLines(mixed, whenSignals(mixed)))).toEqual([]);
    // Two 3-cost 3-stars with the carry share the line.
    const D2 = u("D2", 3, ["wide"], 3);
    const pair = ctx({ ...spread }, { ...reroll3, board: [A, D, D2, E] });
    expect(texts(pair)).toContain("SKIP Another player contests Unit D or Unit D2: two 3-stars would use all 18 copies.");
    expect(checkWhen(pair, whenLines(pair, whenSignals(pair)))).toEqual([]);
  });

  it("keeps a Niche board's emblem only when one more unit reaches a step, and frames an item off the carry's list as a team item", () => {
    // Bloom is at 2 on the board with steps 3 and 5 (A, B and C): one more reaches 3, so it stays.
    const lifts = [
      { kind: "emblem" as const, items: ["badge"], count: 3000, avgPlace: 4.25, base: 4.78 },
      { kind: "item" as const, items: ["plate"], count: 5000, avgPlace: 4.4, base: 4.78 },
    ];
    // Wide: Units C, E and G give 3, steps 2 and 4: one more reaches 4.
    const c = ctx({ strength: "niche", lifts, recommended: ["blade", "string"] });
    const box = whenSignals(c);
    expect(signalText(c, box.play[0])).toBe("You hold a Wide Emblem: this board works best with one.");
    expect(signalText(c, box.play[1])).toBe("A Plate on the team helps too.");
    expect(checkWhen(c, whenLines(c, box))).toEqual([]);
    // With Wide at 2 (steps 2 and 4), one more unit reaches no step: the emblem line goes.
    const noStep = ctx({ strength: "niche", lifts }, { board: [A, C, E] });
    expect(whenSignals(noStep).play.filter((s) => s.kind === "viable" && s.lift === "emblem")).toEqual([]);
  });

  it("names who holds a team item: the unit holding it in the picture, else the board's unit that uses it best (audit B-19)", () => {
    const lifts = [{ kind: "item" as const, items: ["plate"], count: 5000, avgPlace: 4.4, base: 4.78 }];
    const held = ctx({ strength: "niche", lifts, heldItems: [{ item: "blade", holder: "E" }, { item: "plate", holder: "C" }], itemUsers: () => ["A"] });
    expect(signalText(held, whenSignals(held).play[0])).toBe("A Plate on Unit C: this board works best with one.");
    expect(checkWhen(held, whenLines(held, whenSignals(held)))).toEqual([]);
    const best = ctx({ strength: "niche", lifts, itemUsers: () => ["Q", "E", "A"] });
    // Unit Q is off the board and Unit E is the carry: Unit A is the board's best user.
    expect(signalText(best, whenSignals(best).play[0])).toBe("A Plate on Unit A: this board works best with one.");
    expect(checkWhen(best, whenLines(best, whenSignals(best)))).toEqual([]);
    const wrong = whenLines(best, whenSignals(best));
    wrong.play[0] = { ...wrong.play[0], signal: { ...wrong.play[0].signal, holder: "C" } as WhenSignal, text: "A Plate on Unit C: this board works best with one." };
    expect(checkWhen(best, wrong)).toContainEqual(expect.stringMatching(/a team item names who holds it \(A\)/));
  });

  it("counts a repeated item in a build line (audit B-19)", () => {
    const c = ctx({ strength: "niche" });
    expect(signalText(c, { kind: "viable", lift: "build", items: ["blade", "blade", "string"], unit: "E", gain: 0.5 })).toBe(
      "You can build two Big Blades and a Long Bow: this board works best with them.",
    );
  });

  it("names only items the card shows on the carry (audit B-6), and a missing part never rules the board out (audit B-7)", () => {
    // The card shows only Long Bow: the commit line never names Big Blade, though it is recommended first.
    const one = ctx({ carryItems: ["string"] });
    expect(commitSignal(one)).toMatchObject({ items: ["string"] });
    expect(whenLines(one, whenSignals(one)).play[0].text).toBe("Your early components include a Bow: Long Bow uses one.");
    // With an item that needs no Bow on the card, the missing-part line says to build it first.
    const three = ctx({ carryItems: ["blade", "string", "plate"] });
    expect(decideTexts(three)).toContain("No Bow by 4-2: if your board is strong, play it with Plate first; a later Bow finishes Big Blade.");
    expect(checkWhen(three, whenLines(three, whenSignals(three)))).toEqual([]);
    const off = whenLines(three, whenSignals(three));
    const at = off.decide.findIndex((l) => l.signal.kind === "no-part");
    off.decide[at] = { ...off.decide[at], text: "No Bow by 4-2: skip the board; a later Bow finishes Big Blade." };
    expect(checkWhen(three, off)).toContainEqual(expect.stringMatching(/never a reason to skip it alone/));
  });

  it("says an early unit a later upgrade replaces stays only into the shown board's level", () => {
    const c = ctx({ ...spread }, { upgrades: [{ unit: G, replaces: A }] });
    expect(texts(c)).toContain("PLAY You open with Unit A, Unit B or Unit X: Unit A stays into level 4.");
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("never pivots to a board whose own level rarely shows its carry, and lets a cheap carry pivot to a board that fields it", () => {
    const board = (over: Partial<PivotBoard> & { id: string; carry: string }): PivotBoard => ({
      name: over.id, units: [over.carry], items: ["i1", "i2", "i3"], allItems: ["i1", "i2", "i3"], carryCost: 4, carryLevel: 8, carryShare: 30,
      strength: "strong", level: 8, rerolls: false, needsEmblem: false, variant: false, popularity: 1, ...over,
    });
    const from = board({ id: "from", carry: "K" });
    expect(pivotFact(from, [from, board({ id: "rare", carry: "P", carryCost: 5, carryShare: 3 })])).toBeNull();
    const cheap = board({ id: "cheap", carry: "K", carryCost: 1, rerolls: true, level: 5, carryLevel: 5 });
    expect(pivotFact(cheap, [cheap, board({ id: "fields", carry: "P", units: ["P", "K"] })])).toMatchObject({ board: "fields", when: "later" });
    expect(pivotFact(from, [from, board({ id: "fields", carry: "P", units: ["P", "K"] })])).toBeNull();
    // From a reroll board, the fewest levels to climb first.
    const nine = board({ id: "nine", carry: "P", carryLevel: 9, level: 9 });
    const eight = board({ id: "eight", carry: "Q", items: ["i1", "i2", "x"], allItems: ["i1", "i2"] });
    expect(pivotFact(cheap, [cheap, nine, eight])?.board).toBe("eight");
  });

  it("never names a cheap unit off the board, nor another board's 3-star carry even on this one, as the holder", () => {
    const holder = (id: string, cost: number, items: string[]) => ({ ...u(id, cost, []), items });
    const r = ctx({ holderPool: [holder("Cheap", 2, ["blade", "string"]), holder("A", 1, ["blade", "string"])], itemUsers: () => [] }, { ...reroll2, board: [A, C, E, G] });
    // Unit A (1-cost, on the board) is cheaper than the 2-cost carry; Cheap is off the board under holderMinCost.
    expect(holderFact(r)).toBeNull();
    const onBoard = ctx({ holderPool: [holder("E", 4, ["blade", "string"])], itemUsers: () => [], rerollCarries: ["E"] }, reroll3);
    expect(holderFact(onBoard)).toBeNull();
  });
});

describe("item, emblem and contest facts", () => {
  it("finds an item part only when the carry's two most recommended items (emblems aside) both use it and so do most of its shown items", () => {
    expect(partDependency(ctx())).toEqual({ part: "bow", share: 1 });
    // Rank-weighted share: with n items the first weighs n, the last 1.
    expect(partShare(ctx({ recommended: ["blade", "plate", "string"] }), "bow")).toBeCloseTo(4 / 6);
    expect(partDependency(ctx({ recommended: ["blade", "plate", "string"] }))).toBeNull();
    expect(partDependency(ctx({ carryItems: ["plate"] }))).toBeNull();
    expect(partDependency(ctx({ recommended: ["blade"] }))).toBeNull();
  });

  it("backs an emblem a source calls required, one on the board that holds up a step, or one that on the carry reaches the next step", () => {
    expect(emblemFact(ctx(), "bloomBadge")).toEqual({ trait: "bloom", holder: "E", step: 3, depends: false, held: false });
    expect(emblemFact(ctx({ recommended: ["blade", "string"] }), "bloomBadge")).toBeNull();
    expect(emblemFact(ctx(), "badge")).toBeNull();
    const held = ctx({ emblems: [{ item: "badge", holder: "A" }] }, { board: [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E, G] });
    expect(emblemFact(held, "badge")).toEqual({ trait: "wide", holder: "A", step: 4, depends: false, held: true });
    expect(emblemFact({ ...held, emblemRequired: ["badge"] }, "badge")).toEqual({ trait: "wide", holder: "A", step: 4, depends: true, held: true });
    // Without the emblem the trait still reaches its step, or the holder has the trait already: no dependency.
    expect(emblemFact(ctx({ emblems: [{ item: "badge", holder: "A" }] }, { board: [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E] }), "badge")).toBeNull();
    expect(emblemFact(ctx({ emblems: [{ item: "badge", holder: "E" }] }), "badge")).toBeNull();
  });

  it("works out how many rivals a unit's star target bears from the shared pool", () => {
    const at = (cost: number, stars: number) => contestFact(ctx({}, { board: [u("Q", cost, [], stars), E], carryId: "E" }), "Q");
    // A 3-star bears no rival at any cost (docs/rules/spending.md rule 3b). A 2-star: rivals are the fewest that leave at
    // most BOARD_DECIDE.contestSpare of the pool spare (coordinator, 2026-11-14).
    expect(at(1, 3)).toEqual({ stars: 3, need: 9, pool: 30, rivals: 1 });
    expect(at(2, 3)).toEqual({ stars: 3, need: 9, pool: 25, rivals: 1 });
    expect(at(3, 3)).toEqual({ stars: 3, need: 9, pool: 18, rivals: 1 });
    expect(at(4, 1)).toEqual({ stars: 2, need: 3, pool: 10, rivals: 2 });
    expect(at(5, 1)).toEqual({ stars: 2, need: 3, pool: 9, rivals: 2 });
    expect(contestFact(ctx({ pool: [] }), "E")).toBeNull();
  });
});

describe("checkWhen", () => {
  const c = ctx();
  const box = whenSignals(c);

  it("catches the budget: too many or too few lines, too many words, a line twice", () => {
    expect(check(c, [...box.play, { kind: "path", units: ["A", "B"] }], box.skip)).toEqual([expect.stringMatching(/4 play lines/)]);
    expect(check(c, box.play, [])).toEqual([expect.stringMatching(/0 skip lines/)]);
    const long = { ...c, tipInput: { ...c.tipInput, early: [A, B, X, u("Y", 1, []), u("Z", 2, [])] } };
    expect(check(long, [box.play[0], { kind: "path", units: ["A", "B", "X", "Y", "Z"] }], box.skip)).toEqual([expect.stringMatching(/over 16/)]);
    expect(check(c, [box.play[2], box.play[2]], box.skip)).toEqual([expect.stringMatching(/twice/), expect.stringMatching(/twice/)]);
  });

  it("allows an item line only for the part the carry depends on, and an emblem line only where the data backs it", () => {
    expect(check(c, [{ kind: "part", item: "vest" }], box.skip)).toEqual([expect.stringMatching(/not the part the carry's main items share/)]);
    const flat = ctx({ ...spread });
    expect(checkDecide(flat, [{ kind: "part", item: "bow" }], whenSignals(flat).skip, [{ kind: "no-part", item: "bow" }])).toEqual([expect.stringMatching(/share no part/), expect.stringMatching(/share no part/)]);
    // A missing part is a Commit or pivot line, never a reason to skip (audit B-7).
    expect(check(c, box.play, [...box.skip, { kind: "no-part", item: "bow", by: "4-2" }])).toContainEqual(expect.stringMatching(/no-part signal in the skip list/));
    expect(check(c, box.play, [{ kind: "no-emblem", item: "bloomBadge", by: "4-2" }])).toEqual([expect.stringMatching(/does not depend on Bloom Emblem/)]);
    expect(check(c, [{ kind: "emblem", item: "odd" }], box.skip)).toEqual([expect.stringMatching(/neither holds up a trait step/)]);
    expect(checkDecide(c, box.play, box.skip, [{ kind: "no-part", item: "bow", by: "3-2" }])).toEqual([expect.stringMatching(/a missing part's round is 4-2/)]);
  });

  it("writes only rounds the plan names, and low health only before a roll in stage 4 or later", () => {
    expect(checkDecide(c, box.play, box.skip, [{ kind: "no-part", item: "bow", by: "2-5" }])).toEqual([expect.stringMatching(/2-5 is not a level, roll or fallback round/), expect.stringMatching(/a missing part's round is 4-2/)]);
    const r = ctx({ ...spread }, reroll2);
    expect(check(r, whenSignals(r).play, [{ kind: "low-health", by: "3-2", level: 6 }])).toEqual([expect.stringMatching(/only before a roll in stage 4 or later/)]);
  });

  it("matches the gold, streak, saving and stabilizing lines to the board's style, plan and shop odds", () => {
    const r = ctx({ ...spread }, reroll2);
    const contest: WhenSignal = { kind: "contested", units: ["C"], stars: 3, need: 9, pool: 25, rivals: 1 };
    expect(check(r, [{ kind: "econ", level: 6, cost: 2, odds: 40 }], [contest])).toEqual([expect.stringMatching(/only a fast board/)]);
    expect(check(r, [{ kind: "save", level: 6, through: 2 }], [contest])).toEqual([expect.stringMatching(/first roll is in stage 3/)]);
    expect(check(c, [{ kind: "streak", level: 8, at: "4-2", plan: false }], box.skip)).toEqual([expect.stringMatching(/only a level 9 board or a plan that streaks/)]);
    expect(check(c, [{ kind: "econ", level: 9, cost: 4, odds: 33 }], box.skip)).toEqual([expect.stringMatching(/level 9 is not the level the board rolls at/)]);
    // The shop share is the set's own: level 8 shows 30% 4-costs, not 40%.
    expect(check(c, [{ kind: "econ", level: 8, at: "4-2", cost: 4, odds: 40 }], box.skip)).toEqual([expect.stringMatching(/level 8 shops are 30% 4-costs/)]);
    expect(check(c, [{ kind: "stabilise", level: 8, stage: 4 }], box.skip)).toEqual([expect.stringMatching(/only a board that rolls before it levels/)]);
    expect(check(r, [{ kind: "stabilise", level: 6, at: "3-1" }], [contest])).toEqual([expect.stringMatching(/first roll is at 3-2/)]);
  });

  it("catches contest numbers the pool does not give, units off both boards, a fallback the plan lacks, kinds in the wrong list and item lines after the rest", () => {
    expect(check(c, box.play, [{ kind: "contested", units: ["E"], stars: 2, need: 3, pool: 10, rivals: 3 }])).toEqual([expect.stringMatching(/bears worst are C/), expect.stringMatching(/pool numbers for E say 3 of 10 for a 2-star, 2 rivals/)]);
    expect(check(c, [{ kind: "path", units: ["A", "Q"] }], box.skip)).toEqual(expect.arrayContaining([expect.stringMatching(/names Q/)]));
    expect(check(c, [{ kind: "path", units: ["A", "E"] }], box.skip)).toEqual([expect.stringMatching(/not an early unit/)]);
    expect(check(c, box.play, [{ kind: "losing", by: "3-2", then: "other-board" }])).toEqual([expect.stringMatching(/no such fallback/)]);
    expect(check(c, [{ kind: "losing", by: "3-2", then: "four-cost-board" }], [box.skip[1]])).toEqual([expect.stringMatching(/losing signal in the play list/)]);
    expect(check(c, [box.play[2], box.play[0]], box.skip)).toEqual([expect.stringMatching(/item and emblem lines come first/)]);
  });

  // Owner's brief, 2026-11-14: the heading already says which board it is, and a 2-star carry by 3-2 is not a baseline.
  it("caps the carry's name at once a list", () => {
    const named = whenLines(c, whenSignals(c));
    named.skip[0] = { ...named.skip[0], text: "Low on health at 3-2: skip Unit E and Unit E's 4-2 roll." };
    expect(checkWhen(c, named)).toEqual(["skip: names Unit E 2 times, over once"]);
    // A possessive counts too.
    named.skip[0] = { ...named.skip[0], text: "Low on health at 3-2: skip Unit E or Unit E's 4-2 roll." };
    expect(checkWhen(c, named)).toEqual(["skip: names Unit E 2 times, over once"]);
  });

  it("blocks a line that expects an upgrade before the plan's roll for it, or quits on a missing upgrade", () => {
    const r = ctx({ ...spread }, reroll3);
    const lines = whenLines(r, whenSignals(r));
    const at = (text: string) => {
      const box = { ...lines, skip: [{ ...lines.skip[0], text }] };
      return checkWhen(r, box).filter((p) => /upgrade|expects/.test(p));
    };
    // The plan rolls for 3-star Unit D at 4-1: a 2-star by 3-2 is a high roll, not a plan.
    expect(at("Have a 2-star Unit D by 3-2: commit to this board.")).toEqual([expect.stringMatching(/expects a 2-star Unit D by 3-2, before the plan's roll for it at 4-1/)]);
    expect(at("You are still losing at 3-2 with no 2-star Unit D: switch to a 4-cost carry.")).toEqual([expect.stringMatching(/names a missing upgrade as the reason/), expect.stringMatching(/expects a 2-star Unit D by 3-2/)]);
    // At or after the roll is fine.
    expect(at("Have a 3-star Unit D after 4-1: add the rest of the board.")).toEqual([]);
  });
});

// Owner, 2026-11-13: a Niche board's tips lead with the specific conditions that make it viable, from real numbers.
describe("a Niche board's viability conditions", () => {
  const lifts = [
    { kind: "emblem" as const, items: ["badge"], count: 3000, avgPlace: 4.25, base: 4.78 },
    { kind: "build" as const, items: ["blade", "plate"], unit: "E", count: 2000, avgPlace: 4.3, base: 4.78 },
    { kind: "item" as const, items: ["string"], count: 5000, avgPlace: 4.4, base: 4.78 },
  ];

  it("leads the play list with up to two conditions, with their numbers, ahead of the item lines", () => {
    const c = ctx({ strength: "niche", lifts });
    const when = whenSignals(c);
    expect(when.play.length).toBeLessThanOrEqual(3);
    expect(when.play.slice(0, 2).map((s) => s.kind)).toEqual(["viable", "viable"]);
    expect(signalText(c, when.play[0])).toBe("You hold a Wide Emblem: this board works best with one.");
    expect(signalText(c, when.play[1])).toBe("You can also build Big Blade and Plate: this board works best with them.");
    expect(checkWhen(c, whenLines(c, when))).toEqual([]);
  });

  it("gives other boards no viability lines, and checks every number against the board's own", () => {
    const strong = ctx({ strength: "strong", lifts });
    expect(whenSignals(strong).play.some((s) => s.kind === "viable")).toBe(false);
    const niche = ctx({ strength: "niche", lifts });
    const box = (play: WhenSignal[]): BoardWhen => ({ play, skip: whenSignals(niche).skip });
    const wrong: WhenSignal = { kind: "viable", lift: "item", items: ["string"], gain: 0.9 };
    expect(checkWhen(niche, whenLines(niche, box([wrong])))).toEqual(expect.arrayContaining([expect.stringContaining("the numbers say 0.38 places better")]));
    const made: WhenSignal = { kind: "viable", lift: "item", items: ["plate"], gain: 0.3 };
    expect(checkWhen(niche, whenLines(niche, box([made])))).toEqual(expect.arrayContaining([expect.stringContaining("no such condition")]));
    expect(checkWhen(strong, whenLines(strong, box([{ kind: "viable", lift: "item", items: ["string"], gain: 0.38 }])))).toEqual(expect.arrayContaining(["play: viability lines are only for Niche boards"]));
    // A Niche board must lead with one, and one whose numbers give none is reported, never given a vague line.
    expect(checkWhen(niche, whenLines(niche, box(whenSignals(strong).play)))).toContain("play: a Niche board leads with when it is worth playing");
    const bare = ctx({ strength: "niche", lifts: [] });
    expect(checkWhen(bare, whenLines(bare, whenSignals(bare)))).toContain("a Niche board with no viability condition in its numbers");
  });
});

describe("commit and pivot lines", () => {
  /** The commit line(s): the stop and pivot lines have tests of their own. */
  const decide = (c: WhenContext) => whenLines(c, whenSignals(c)).decide.filter((l) => l.signal.kind === "commit").map((l) => l.text);
  const withDecide = (c: WhenContext, extra: WhenSignal[]) => {
    const when = whenSignals(c);
    return checkWhen(c, whenLines(c, { ...when, decide: extra }));
  };

  it("commits a fast board on parts for the carry's top two items and the roll it commits to, with no copies asked of a 4-cost carry", () => {
    const c = ctx();
    expect(rollLevelOf(c)).toBe(8);
    expect(decide(c)).toEqual(["You hold components for Big Blade and Long Bow: commit to the level 8 roll at 4-2."]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("commits a reroll carry on a few copies with no more rivals than its skip line bears, never on the upgrade its roll is there to find", () => {
    const c = ctx({}, reroll3);
    // One item beside the copies, then the roll.
    expect(decide(c)).toEqual(["A few copies, components for Big Blade and no rival collecting: commit to the level 7 roll at 4-1."]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
    // A 2-cost 3-star bears no rival either (docs/rules/spending.md rule 3b), so the commit line tolerates none.
    const two = ctx({ ...spread }, reroll2);
    expect(decide(two)).toEqual(["A few copies and no rival collecting: commit to the level 6 roll at 3-2."]);
    expect(withDecide(two, [{ kind: "commit", unit: "C", rivals: 2, items: [], level: 6 }])).toEqual([expect.stringMatching(/the rivals it tolerates are not the skip line's/)]);
    for (const line of [...decide(c), ...decide(two)]) expect(line).not.toMatch(/\d-star/);
  });

  it("names items only for a carry that depends on an item part, and gives a board with nothing to name no commit line", () => {
    const flat = ctx({ ...spread }, reroll3);
    expect(decide(flat)).toEqual(["A few copies and no rival collecting: commit to the level 7 roll at 4-1."]);
    expect(withDecide(flat, [{ kind: "commit", unit: "D", rivals: 1, items: ["blade"] }])).toEqual([expect.stringMatching(/depends on no item part/)]);
    expect(commitSignal(ctx({ ...spread }))).toBeNull();
  });

  it("names the emblem the board depends on, never one that only makes it stronger", () => {
    const board = [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E, G];
    const needs = ctx({ emblems: [{ item: "badge", holder: "A" }], emblemRequired: ["badge"] }, { board });
    expect(decide(needs)).toEqual(["You hold a Wide Emblem and components for Big Blade: commit to the level 8 roll at 4-2."]);
    const stronger = ctx({ emblems: [{ item: "badge", holder: "A" }] }, { board });
    expect(commitSignal(stronger)).toEqual({ kind: "commit", items: ["blade", "string"], level: 8, at: "4-2" });
    expect(withDecide(stronger, [{ kind: "commit", emblem: "badge", items: [], level: 8 }])).toEqual([expect.stringMatching(/does not depend on Wide Emblem/)]);
  });

  it("catches copies asked of a carry not taken to 3 stars, items out of order, the wrong level or round and a commit with nothing in it", () => {
    const c = ctx();
    expect(withDecide(c, [{ kind: "commit", unit: "E", rivals: 2, items: [], level: 8 }])).toEqual([expect.stringMatching(/only of a carry the plan takes to 3 stars/)]);
    expect(withDecide(c, [{ kind: "commit", items: ["string"], level: 8 }])).toEqual([expect.stringMatching(/not the card's own items built from the part/)]);
    expect(withDecide(c, [{ kind: "commit", items: ["blade"], level: 9 }])).toEqual([expect.stringMatching(/rolls at level 8/)]);
    expect(withDecide(c, [{ kind: "commit", items: ["blade"], at: "2-5" }])).toEqual([expect.stringMatching(/round 2-5 is not a roll round/)]);
    expect(withDecide(c, [{ kind: "commit", items: [] }])).toEqual([expect.stringMatching(/names copies, an emblem or an item/)]);
  });

  const board = (over: Partial<PivotBoard> & { id: string; carry: string }): PivotBoard => ({
    name: `Board ${over.id}`,
    units: [over.carry, "U1", "U2", "U3"],
    items: ["i1", "i2", "i3"],
    strength: "strong",
    level: 8,
    rerolls: false,
    needsEmblem: false,
    variant: false,
    popularity: 1,
    carryCost: 4,
    carryShare: 30,
    ...over,
    allItems: over.allItems ?? over.items ?? ["i1", "i2", "i3"],
    carryLevel: over.carryLevel ?? over.level ?? 8,
  });
  const from = board({ id: "from", carry: "K", units: ["K", "U1", "U2", "U3", "U4", "U5", "U6"], items: ["i1", "i2", "i3"] });

  it("pivots only where the overlap reaches the thresholds in config/boards.ts", () => {
    const two = board({ id: "two", carry: "P", items: ["i1", "i3", "x"], units: ["P"] });
    expect(pivotFact(from, [from, two])).toEqual({ board: "two", name: "Board two", items: ["i1", "i3"], of: 3, units: 0, match: "items", rerolls: false, level: 8, when: "now" });
    // One shared item and four shared units: no pivot. Five shared units: a pivot on units.
    const thin = board({ id: "thin", carry: "P", items: ["i1", "x", "y"], units: ["P", "U1", "U2", "U3", "U4"] });
    expect(pivotFact(from, [from, thin])).toBeNull();
    const wide = board({ id: "wide", carry: "P", items: ["x"], units: ["P", "U1", "U2", "U3", "U4", "U5"], uses: ["x", "i1", "i2"] });
    expect(pivotFact(from, [from, wide])).toMatchObject({ board: "wide", units: 5, match: "units" });
    // Shared units alone are no pivot when the other carry cannot use the items moving over (another damage type).
    expect(pivotFact(from, [from, { ...wide, uses: ["x", "i1"] }])).toBeNull();
  });

  it("never pivots to a variation, a board with no numbers or a Niche one, the same carry, a board that fields the carry, one that needs an emblem, a reroll board that rolls lower, or from one reroll board to another", () => {
    const fits = { carry: "P", items: ["i1", "i2", "i3"] };
    for (const bad of [
      board({ id: "variant", ...fits, variant: true }),
      board({ id: "unrated", ...fits, strength: "unrated" }),
      board({ id: "niche", ...fits, strength: "niche" }),
      board({ id: "same", ...fits, carry: "K" }),
      board({ id: "fields", ...fits, units: ["P", "K"] }),
      board({ id: "emblem", ...fits, needsEmblem: true }),
      board({ id: "lower", ...fits, rerolls: true, level: 6 }),
    ])
      expect(pivotFact(from, [from, bad]), bad.id).toBeNull();
    // A fast board's 2-star carry is still found at a higher level, so a board that rolls lower without rerolling may stay.
    expect(pivotFact(from, [from, board({ id: "fast", ...fits, level: 7 })])).toMatchObject({ board: "fast", when: "now" });
    // Owner's brief, 2026-11-14: once the gold is in one reroll, another reroll board is no recovery.
    const reroller = board({ id: "rr", carry: "K", rerolls: true, level: 7 });
    expect(pivotFact(reroller, [reroller, board({ id: "rr2", ...fits, rerolls: true, level: 7 })])).toBeNull();
    // From a reroll board, a fast board is a long-term pivot; from a fast board, a higher level is too.
    expect(pivotFact(reroller, [reroller, board({ id: "f8", ...fits, level: 8 })])).toMatchObject({ when: "later", level: 8 });
    expect(pivotFact(from, [from, board({ id: "f9", ...fits, level: 9 })])).toMatchObject({ when: "later", level: 9 });
  });

  it("prefers the most shared items, then a board played the same way, more shared units, Strong, most played", () => {
    const a = board({ id: "a", carry: "P", items: ["i1", "i2", "x"], popularity: 1 });
    const b = board({ id: "b", carry: "Q", items: ["i1", "i2", "i3"], popularity: 9 });
    expect(pivotFact(from, [from, a, b])?.board).toBe("b");
    const reroll = board({ id: "reroll", carry: "Q", items: ["i1", "i2", "x"], rerolls: true, level: 8, units: ["Q", "U1", "U2"] });
    expect(pivotFact(from, [from, a, reroll])?.board).toBe("a");
    const playable = board({ id: "playable", carry: "R", items: ["i1", "i2", "x"], strength: "playable", popularity: 0 });
    expect(pivotFact(from, [from, playable, a])?.board).toBe("a");
  });

  const fact = (over: Partial<PivotFact> = {}): PivotFact => ({ board: "b", name: "Bloom", items: ["blade", "string"], of: 3, units: 1, match: "items", rerolls: false, level: 8, when: "now", ...over });

  it("writes a pivot for now with the skip line's rivals as its trigger, and a long-term one with its condition", () => {
    const all = ctx({ pivot: fact({ items: ["blade", "string", "plate"] }) });
    // A 2-star search rolls as usual and pivots if the roll misses (docs/rules/spending.md rule 3b).
    expect(signalText(all, pivotSignal(all)!)).toBe("With two rivals on Unit E, pivot to Bloom at level 8 if the roll misses, keeping your items.");
    const two = ctx({ pivot: fact() });
    expect(signalText(two, pivotSignal(two)!)).toBe("With two rivals on Unit E, pivot to Bloom at level 8 if the roll misses, keeping two items.");
    expect(checkWhen(two, whenLines(two, whenSignals(two)))).toEqual([]);
    const units = ctx({ pivot: fact({ items: [], units: 5, match: "units" }) });
    // "keeping 5 of these units" would run over the budget beside the condition, so the reason goes.
    expect(signalText(units, pivotSignal(units)!)).toBe("With two rivals on Unit E, pivot to Bloom at level 8 if the roll misses.");
    const later = ctx({ pivot: fact({ level: 9, when: "later" }) });
    expect(signalText(later, pivotSignal(later)!)).toBe("Long-term, if it's contested and you're healthy with gold for level 9: pivot to Bloom, keeping two items.");
    expect(checkWhen(later, whenLines(later, whenSignals(later)))).toEqual([]);
    expect(pivotSignal(ctx())).toBeNull();
    // A pivot for now says what to do: no stop line beside it. A long-term one keeps the stop line for the meantime.
    // The missing-part line follows the commit line it answers (audit B-7).
    expect(whenSignals(two).decide?.map((s) => s.kind)).toEqual(["commit", "no-part", "pivot"]);
    expect(whenSignals(later).decide?.map((s) => s.kind)).toEqual(["commit", "no-part", "stop", "pivot"]);
  });

  it("keeps 'pivot to' and the board when the line runs long, shortening the reason and then dropping it", () => {
    const pivot = (name: string) => ctx({ pivot: fact({ name }) });
    const count = pivot("Bloom Root");
    expect(signalText(count, pivotSignal(count)!)).toBe("With two rivals on Unit E, pivot to Bloom Root at level 8 if the roll misses, keeping two items.");
    expect(checkWhen(count, whenLines(count, whenSignals(count)))).toEqual([]);
    const bare = pivot("Bloom with Thorn and Root");
    expect(signalText(bare, pivotSignal(bare)!)).toBe("With two rivals on Unit E, pivot to Bloom with Thorn and Root at level 8 if the roll misses.");
    expect(checkWhen(bare, whenLines(bare, whenSignals(bare)))).toEqual([]);
    // A line that drops "pivot to" is reported.
    const two = pivot("Bloom");
    const box = whenLines(two, whenSignals(two));
    const at = box.decide.findIndex((l) => l.signal.kind === "pivot");
    box.decide[at] = { ...box.decide[at], text: "With two rivals on Unit E, Bloom at level 8 uses Big Blade and Long Bow too." };
    expect(checkWhen(two, box)).toContainEqual(expect.stringMatching(/does not say "pivot to Bloom"/));
  });

  it("catches a pivot line with no fact behind it, one that claims the same items on a partial overlap, or one with the wrong kind", () => {
    const line: WhenSignal = { kind: "pivot", unit: "E", board: "b", name: "Bloom", items: ["blade", "string"], of: 3, sharedUnits: 1, match: "items", reason: "named", rivals: 2, when: "now", level: 8 };
    expect(withDecide(ctx(), [line])).toEqual(expect.arrayContaining([expect.stringMatching(/no saved board fits the pivot rule/)]));
    const two = ctx({ pivot: fact() });
    expect(withDecide(two, [{ ...line, items: ["blade", "string"], of: 2, reason: "count" }])).toEqual([expect.stringMatching(/the pivot rule picks/), expect.stringMatching(/only when all 3 are shared/)]);
    expect(withDecide(two, [{ ...line, when: "later" }])).toEqual(expect.arrayContaining([expect.stringMatching(/is a "now" pivot at level 8/)]));
  });

  // Owner's brief, 2026-11-14: shared items alone are no pivot; say when to keep contesting, when to stop and who uses the items.
  describe("the stop line", () => {
    const holder = (id: string, cost: number, items: string[]) => ({ ...u(id, cost, []), items });
    const pool = [holder("H4", 4, ["blade", "string", "x"]), holder("L3", 3, ["blade", "string"]), holder("One", 4, ["blade"]), holder("C", 2, ["blade", "string"])];

    it("names a holder whose own recommended items use two of the carry's top items, findable at the board's level", () => {
      const c = ctx({ holderPool: pool, itemUsers: () => [] });
      // Unit E is a 4-cost: the 3-cost is cheaper, the one-item unit uses too few; level 8 shows 4-costs in 30% of slots.
      expect(holderFact(c)).toEqual({ unit: "H4", items: ["blade", "string"], onBoard: false });
      // A 2-star search rolls as usual with a backup (docs/rules/spending.md rule 3b); over the budget the items go first.
      expect(signalText(c, stopSignal(c)!)).toBe("With two rivals on Unit E, Unit H4 is your backup if the roll misses.");
      expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
    });

    it("prefers a holder already on the board, and never sends a reroll board off to another reroll carry", () => {
      const r = ctx({ holderPool: [...pool, holder("D2", 3, ["blade", "string"])], itemUsers: () => [] }, reroll3);
      // Unit D is the carry; Unit E (4-cost, on the board) does not use the items; H4 is off the board at level 7 (10% of slots).
      expect(holderFact(r)).toEqual({ unit: "H4", items: ["blade", "string"], onBoard: false });
      // Two rivals stop it whatever the copies (docs/rules/spending.md rule 3b); over the budget "stop and level" shortens
      // to "level up", then the items go from named to counted to none.
      expect(signalText(r, stopSignal(r)!)).toBe("With two rivals on Unit D, or one close in copies, level up: Unit H4 uses two of its items.");
      const onBoard = ctx({ holderPool: [...pool, holder("E", 4, ["blade", "string"])], itemUsers: () => [] }, reroll3);
      expect(holderFact(onBoard)).toEqual({ unit: "E", items: ["blade", "string"], onBoard: true });
      // On the board, but a 4-cost at level 7 is only at the 10% floor: the line says to level up to field it.
      expect(signalText(onBoard, stopSignal(onBoard)!)).toBe("With two rivals on Unit D, or one close in copies, level up: Unit E uses two of its items.");
      const rerollCarry = ctx({ holderPool: pool, itemUsers: () => [], rerollCarries: ["H4"] }, reroll3);
      expect(holderFact(rerollCarry)).toEqual({ unit: "L3", items: ["blade", "string"], onBoard: false });
      for (const c of [r, onBoard, rerollCarry]) expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
    });

    it("with no holder, says to level and play the strongest board", () => {
      const r = ctx({ holderPool: [], itemUsers: () => [] }, { ...reroll2 });
      expect(signalText(r, stopSignal(r)!)).toBe("With two rivals on Unit C, or one close in copies, level up and play your strongest board.");
      expect(checkWhen(r, whenLines(r, whenSignals(r)))).toEqual([]);
    });

    it("catches a holder the data does not back and a trigger that is not the skip line's", () => {
      const c = ctx({ holderPool: pool, itemUsers: () => [] });
      const line = stopSignal(c) as Extract<WhenSignal, { kind: "stop" }>;
      expect(withDecide(c, [{ ...line, holder: "L3" }])).toEqual(expect.arrayContaining([expect.stringMatching(/the holder is H4/)]));
      expect(withDecide(c, [{ ...line, rivals: 3 }])).toEqual(expect.arrayContaining([expect.stringMatching(/not the skip line's rivals/)]));
      expect(withDecide(c, [{ ...line, reroll: !line.reroll }])).toEqual(expect.arrayContaining([expect.stringMatching(/the copy test is only a 3-star carry.s/)]));
    });
  });

  it("gives an unrated board only lines from its own units and items, keeping a style line only when nothing else is left", () => {
    const fast = ctx({ ...spread, strength: "unrated" }, { board: [A, E, G], notes: { pattern: "fast-8-9", derived: true, stages: fastStages({ "3": [{ do: "level", to: 6, at: "3-2" }] }), holders: [], units: [] } });
    expect(texts(fast)).toEqual(["PLAY You open with Unit A, Unit B or Unit X: Unit A stays to the end.", "SKIP Two or more rivals contest Unit E: three 2-stars need 9 of 10 copies."]);
    expect(checkWhen(fast, whenLines(fast, whenSignals(fast)))).toEqual([]);
    const rated = { ...fast, strength: "playable" as const };
    expect(checkWhen(fast, whenLines(fast, whenSignals(rated)))).toEqual([expect.stringMatching(/play: an unrated board says what its own units and items show, not econ/)]);
    // No early units: the econ line stays rather than leave the list empty.
    const bare = { ...fast, tipInput: { ...fast.tipInput, early: [] } };
    expect(whenSignals(bare).play.map((s) => s.kind)).toEqual(["econ"]);
  });
});

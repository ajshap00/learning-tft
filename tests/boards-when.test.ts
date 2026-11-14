import { describe, expect, it } from "vitest";
import type { NoteStep, StageKey } from "@/lib/boards/notes";
import type { TipInput, TipUnit } from "@/lib/boards/tips";
import {
  checkWhen,
  commitSignal,
  contestFact,
  emblemFact,
  partDependency,
  partShare,
  pivotFact,
  pivotSignal,
  rollLevelOf,
  signalText,
  whenLines,
  whenSignals,
  type BoardWhen,
  type PivotBoard,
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
  shopOdds: null,
  copiesForThreeStar: 9,
  maxInterestGold: 50,
  notes: { pattern: "fast-8-9", stages: fastStages(), holders: [], units: [] },
  ...over,
});
const ctx = (over: Partial<WhenContext> = {}, input: Partial<TipInput> = {}): WhenContext => ({
  tipInput: tipInput(input),
  item: (id) => items[id] ?? null,
  trait: (id) => ({ bloom: { name: "Bloom", breakpoints: [3, 5] }, wide: { name: "Wide", breakpoints: [2, 4] } })[id] ?? null,
  carryItems: ["blade"],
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
const check = (c: WhenContext, play: WhenSignal[], skip: WhenSignal[]) => checkWhen(c, whenLines(c, { play, skip }));

describe("When to play it: the box from the board's facts", () => {
  it("a fast board: dependencies first, then economy; skip on the missing part, the plan's fallback and contest odds", () => {
    const c = ctx();
    expect(texts(c)).toEqual([
      "PLAY You have a Bow: Unit E's two main items need it.",
      "PLAY You hold a Bloom Emblem by 4-2: on Unit E it makes this board much stronger.",
      "PLAY You have strong econ or an econ augment: you roll for Unit E at level 8.",
      "SKIP You have no Bow: Unit E's two main items need it.",
      "SKIP You are still losing at 3-2 with no 2-star Unit E: switch to a 4-cost carry.",
      "SKIP Unit C is contested by two or more players: a 3-star needs 9 of 25 copies.",
    ]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("marks glossary words once per box", () => {
    const box = whenLines(ctx(), whenSignals(ctx()));
    expect(box.play[2].parts).toEqual(["You have strong ", { term: "econ", text: "econ" }, " or an econ augment: you roll for Unit E at level 8."]);
    expect(box.skip[2].parts).toEqual(["Unit C is ", { term: "contested", text: "contested" }, " by two or more players: a 3-star needs 9 of 25 copies."]);
  });

  it("a fast board without dependencies: econ, the early units as a way in, contest judged for a 2-star carry, low health before the roll", () => {
    const c = ctx({ ...spread }, { board: [A, E, G], notes: { pattern: "fast-8-9", stages: fastStages({ "3": [{ do: "level", to: 6, at: "3-2" }] }), holders: [], units: [] } });
    expect(texts(c)).toEqual([
      "PLAY You have strong econ or an econ augment: you roll for Unit E at level 8.",
      "PLAY Your early board has Unit A or Unit B: an easy way into Unit E.",
      // A 4-cost 2-star needs 3 of 10 copies: two rivals still leave enough.
      "SKIP Unit E is contested by three or more players: a 2-star needs 3 of 10 copies.",
      "SKIP Your health is low before 4-2: you can't wait that long to roll for Unit E.",
    ]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("a fast 9 board likes a win streak", () => {
    const c = ctx({ ...spread }, {
      board: [A, E, G],
      style: { raw: "Fast 9", kind: "fast-level", level: 9 },
      notes: { pattern: "fast-8-9", stages: fastStages({ "3": [], "4": [{ do: "level", to: 8, at: "4-2" }], "5+": [{ do: "level", to: 9, at: "5-2" }, { do: "roll", level: 9, at: "5-2", for: [{ unit: "G", stars: 1 }] }] }), holders: [], units: [] },
    });
    expect(texts(c).slice(0, 2)).toEqual([
      "PLAY You have strong econ or an econ augment: you roll for Unit G at level 9.",
      "PLAY You are win streaking with health to spare: level first, roll for Unit G later.",
    ]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("a board that rolls in stage 3 is how you stabilise; its 3-star contest is worded with the pool", () => {
    const c = ctx({ ...spread }, reroll2);
    expect(texts(c)).toEqual([
      "PLAY You need to stabilize early: you roll for Unit C at level 6 in stage 3.",
      "PLAY Your early board has Unit A or Unit B: an easy way into Unit C.",
      "SKIP Unit C is contested by two or more players: a 3-star needs 9 of 25 copies.",
    ]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("a 3-cost reroll board saves through stage 3, cannot bear one rival and cannot wait on low health", () => {
    const c = ctx({ ...spread }, reroll3);
    expect(texts(c)).toEqual([
      "PLAY You can save gold through stage 3: you roll for Unit D at level 7.",
      "PLAY Your early board has Unit A or Unit B: an easy way into Unit D.",
      "SKIP Unit D is contested by another player: a 3-star needs 9 of 18 copies.",
      "SKIP Your health is low before 4-1: you can't wait that long to roll for Unit D.",
    ]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("an emblem a source says the board needs comes first, play and skip, with the step it holds up", () => {
    const held = ctx({ emblems: [{ item: "badge", holder: "A" }], emblemRequired: ["badge"] }, { board: [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E, G] });
    expect(texts(held)).toEqual([
      "PLAY You hold a Wide Emblem by 4-2: on Unit A it takes Wide to 4.",
      "PLAY You have a Bow: Unit E's two main items need it.",
      "PLAY You hold a Bloom Emblem by 4-2: on Unit E it makes this board much stronger.",
      "SKIP You have no Wide Emblem by 4-2: this board depends on it.",
      "SKIP You have no Bow: Unit E's two main items need it.",
      "SKIP You are still losing at 3-2 with no 2-star Unit E: switch to a 4-cost carry.",
    ]);
    expect(checkWhen(held, whenLines(held, whenSignals(held)))).toEqual([]);
    // A board that rolls in stage 3 gives the emblem no round.
    const early = ctx({ ...spread, emblems: [{ item: "badge", holder: "A" }], emblemRequired: ["badge"] }, { ...reroll2, board: [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E, G] });
    expect(signalText(early, whenSignals(early).skip[0])).toBe("You have no Wide Emblem: this board depends on it.");
  });

  it("an emblem on the board that no source calls required only makes it stronger: a play line, no skip", () => {
    const held = ctx({ emblems: [{ item: "badge", holder: "A" }] }, { board: [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E, G] });
    const lines = texts(held);
    expect(lines).toContain("PLAY You hold a Wide Emblem by 4-2: this board is stronger with it on Unit A.");
    expect(lines.filter((l) => /depends on it/.test(l))).toEqual([]);
    expect(checkWhen(held, whenLines(held, whenSignals(held)))).toEqual([]);
    expect(check(held, [{ kind: "emblem", item: "badge", by: "4-2" }], [{ kind: "no-emblem", item: "badge", by: "4-2" }])).toEqual([expect.stringMatching(/does not depend on Wide Emblem/)]);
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
    expect(at(1, 3)).toEqual({ stars: 3, need: 9, pool: 30, rivals: 3 });
    expect(at(2, 3)).toEqual({ stars: 3, need: 9, pool: 25, rivals: 2 });
    expect(at(3, 3)).toEqual({ stars: 3, need: 9, pool: 18, rivals: 1 });
    expect(at(4, 1)).toEqual({ stars: 2, need: 3, pool: 10, rivals: 3 });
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
    expect(check(c, [box.play[0], { kind: "path", units: ["A", "B", "X"] }], box.skip)).toEqual([expect.stringMatching(/over 16/)]);
    expect(check(c, [box.play[2], box.play[2]], box.skip)).toEqual([expect.stringMatching(/twice/), expect.stringMatching(/twice/)]);
  });

  it("allows an item line only for the part the carry depends on, and an emblem line only where the data backs it", () => {
    expect(check(c, [{ kind: "part", item: "vest" }], box.skip)).toEqual([expect.stringMatching(/not the part the carry's main items share/)]);
    const flat = ctx({ ...spread });
    expect(check(flat, [{ kind: "part", item: "bow" }], [{ kind: "no-part", item: "bow" }])).toEqual([expect.stringMatching(/share no part/), expect.stringMatching(/share no part/)]);
    expect(check(c, box.play, [{ kind: "no-emblem", item: "bloomBadge", by: "4-2" }])).toEqual([expect.stringMatching(/does not depend on Bloom Emblem/)]);
    expect(check(c, [{ kind: "emblem", item: "odd" }], box.skip)).toEqual([expect.stringMatching(/neither holds up a trait step/)]);
  });

  it("writes only rounds the plan names, and an emblem's round only at a roll in stage 4 or later", () => {
    expect(check(c, [{ kind: "emblem", item: "bloomBadge", by: "2-5" }], box.skip)).toEqual([expect.stringMatching(/2-5 is not a level, roll or fallback round/), expect.stringMatching(/roll in stage 4 or later/)]);
    expect(check(c, box.play, [{ kind: "low-health", by: "3-2", units: ["E"] }])).toEqual([expect.stringMatching(/only before a roll in stage 4 or later/)]);
  });

  it("matches economy, streak, saving and stabilising to the board's style and plan", () => {
    const r = ctx({ ...spread }, reroll2);
    const contest: WhenSignal = { kind: "contested", unit: "C", stars: 3, need: 9, pool: 25, rivals: 2 };
    expect(check(r, [{ kind: "econ", units: ["C"], level: 6 }], [contest])).toEqual([expect.stringMatching(/only a fast board/)]);
    expect(check(r, [{ kind: "save", units: ["C"], level: 6, through: 2 }], [contest])).toEqual([expect.stringMatching(/first roll is in stage 3/)]);
    expect(check(c, [{ kind: "streak", units: ["E"] }], box.skip)).toEqual([expect.stringMatching(/only a level 9 board or a plan that streaks/)]);
    expect(check(c, [{ kind: "econ", units: ["E"], level: 9 }], box.skip)).toEqual([expect.stringMatching(/level 9 is not the level the board rolls at/)]);
    expect(check(c, [{ kind: "stabilise", units: ["E"], level: 8, stage: 4 }], box.skip)).toEqual([expect.stringMatching(/only a board that rolls before it levels/)]);
  });

  it("catches contest numbers the pool does not give, units off both boards, a fallback the plan lacks, kinds in the wrong list and item lines after the rest", () => {
    expect(check(c, box.play, [{ kind: "contested", unit: "C", stars: 3, need: 9, pool: 25, rivals: 1 }])).toEqual([expect.stringMatching(/pool numbers say 9 of 25 for a 3-star, 2 rivals/)]);
    expect(check(c, [{ kind: "path", units: ["A", "Q"] }], box.skip)).toEqual(expect.arrayContaining([expect.stringMatching(/names Q/)]));
    expect(check(c, [{ kind: "path", units: ["A", "E"] }], box.skip)).toEqual([expect.stringMatching(/not an early unit/)]);
    expect(check(c, box.play, [{ kind: "losing", by: "3-2", then: "other-board" }])).toEqual([expect.stringMatching(/no such fallback/)]);
    expect(check(c, [{ kind: "losing", by: "3-2", then: "four-cost-board" }], [box.skip[2]])).toEqual([expect.stringMatching(/losing signal in the play list/)]);
    expect(check(c, [box.play[2], box.play[0]], box.skip)).toEqual([expect.stringMatching(/item and emblem lines come first/)]);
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
    expect(signalText(c, when.play[0])).toBe("Worth it if you hold a Wide Emblem: games with one average 0.53 places better.");
    expect(signalText(c, when.play[1])).toBe("Unit E gets Big Blade and Plate: those games average 0.48 places better.");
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
  const decide = (c: WhenContext) => whenLines(c, whenSignals(c)).decide.map((l) => l.text);
  const withDecide = (c: WhenContext, extra: WhenSignal[]) => {
    const when = whenSignals(c);
    return checkWhen(c, whenLines(c, { ...when, decide: extra }));
  };

  it("commits a fast board on parts for the carry's top two items and its roll level, with no copies asked of a 4-cost carry", () => {
    const c = ctx();
    expect(rollLevelOf(c)).toBe(8);
    expect(decide(c)).toEqual(["You hold parts for Big Blade and Long Bow: commit and roll at level 8."]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("asks a reroll carry for a 2-star, and drops the second item, then the level, before the line runs over", () => {
    const c = ctx({}, reroll3);
    expect(decide(c)).toEqual(["You hold a 2-star Unit D and parts for Big Blade: commit to this board."]);
    expect(checkWhen(c, whenLines(c, whenSignals(c)))).toEqual([]);
  });

  it("names items only for a carry that depends on an item part, and gives a board with nothing to name no commit line", () => {
    const flat = ctx({ ...spread }, reroll3);
    expect(decide(flat)).toEqual(["You hold a 2-star Unit D: commit and roll at level 7."]);
    expect(withDecide(flat, [{ kind: "commit", unit: "D", copies: 3, items: ["blade"] }])).toEqual([expect.stringMatching(/depends on no item part/)]);
    expect(commitSignal(ctx({ ...spread }))).toBeNull();
  });

  it("names the emblem the board depends on, never one that only makes it stronger", () => {
    const board = [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E, G];
    const needs = ctx({ emblems: [{ item: "badge", holder: "A" }], emblemRequired: ["badge"] }, { board });
    expect(decide(needs)).toEqual(["You hold a Wide Emblem and parts for Big Blade: commit and roll at level 8."]);
    const stronger = ctx({ emblems: [{ item: "badge", holder: "A" }] }, { board });
    expect(commitSignal(stronger)).toEqual({ kind: "commit", items: ["blade", "string"], level: 8 });
    expect(withDecide(stronger, [{ kind: "commit", emblem: "badge", items: [], level: 8 }])).toEqual([expect.stringMatching(/does not depend on Wide Emblem/)]);
  });

  it("catches copies asked of a carry not taken to 3 stars, items out of order, the wrong level and a commit with nothing in it", () => {
    const c = ctx();
    expect(withDecide(c, [{ kind: "commit", unit: "E", copies: 3, items: [], level: 8 }])).toEqual([expect.stringMatching(/only of a carry the plan takes to 3 stars/)]);
    expect(withDecide(c, [{ kind: "commit", items: ["string"], level: 8 }])).toEqual([expect.stringMatching(/not the carry's most recommended/)]);
    expect(withDecide(c, [{ kind: "commit", items: ["blade"], level: 9 }])).toEqual([expect.stringMatching(/rolls at level 8/)]);
    expect(withDecide(c, [{ kind: "commit", items: [] }])).toEqual([expect.stringMatching(/names copies, an emblem or an item/)]);
    const r = ctx({}, reroll3);
    expect(withDecide(r, [{ kind: "commit", unit: "D", copies: 2, items: ["blade"] }])).toEqual([expect.stringMatching(/a 2-star is 3 copies, not 2/)]);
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
    ...over,
  });
  const from = board({ id: "from", carry: "K", units: ["K", "U1", "U2", "U3", "U4", "U5", "U6"], items: ["i1", "i2", "i3"] });

  it("pivots only where the overlap reaches the thresholds in config/boards.ts", () => {
    const two = board({ id: "two", carry: "P", items: ["i1", "i3", "x"], units: ["P"] });
    expect(pivotFact(from, [from, two])).toEqual({ board: "two", name: "Board two", items: ["i1", "i3"], of: 3, units: 0, match: "items" });
    // One shared item and four shared units: no pivot. Five shared units: a pivot on units.
    const thin = board({ id: "thin", carry: "P", items: ["i1", "x", "y"], units: ["P", "U1", "U2", "U3", "U4"] });
    expect(pivotFact(from, [from, thin])).toBeNull();
    const wide = board({ id: "wide", carry: "P", items: ["x"], units: ["P", "U1", "U2", "U3", "U4", "U5"] });
    expect(pivotFact(from, [from, wide])).toMatchObject({ board: "wide", units: 5, match: "units" });
  });

  it("never pivots to a variation, a board with no numbers or a Niche one, the same carry, a board that fields the carry, one that needs an emblem, or a reroll board that rolls lower", () => {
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
    expect(pivotFact(from, [from, board({ id: "fast", ...fits, level: 7 })])).toMatchObject({ board: "fast" });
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

  it("writes the pivot line from the fact: 'the same main items' only when all are shared, the two items when they fit", () => {
    const all = ctx({ pivot: { board: "b", name: "Bloom", items: ["blade", "string", "plate"], of: 3, units: 1, match: "items" } });
    expect(signalText(all, pivotSignal(all)!)).toBe("Unit E is contested: pivot to Bloom, which uses the same main items.");
    const two = ctx({ pivot: { board: "b", name: "Bloom", items: ["blade", "string"], of: 3, units: 1, match: "items" } });
    expect(signalText(two, pivotSignal(two)!)).toBe("Unit E is contested: pivot to Bloom, which uses Big Blade and Long Bow too.");
    expect(checkWhen(two, whenLines(two, whenSignals(two)))).toEqual([]);
    const units = ctx({ pivot: { board: "b", name: "Bloom", items: [], of: 3, units: 5, match: "units" } });
    expect(signalText(units, pivotSignal(units)!)).toBe("Unit E is contested: pivot to Bloom, which keeps 5 of these units.");
    expect(pivotSignal(ctx())).toBeNull();
  });

  it("keeps 'pivot to' and the board when the line runs long, shortening the reason and then dropping it", () => {
    const pivot = (name: string, items: string[]) => ctx({ pivot: { board: "b", name, items, of: 3, units: 1, match: "items" } });
    const count = pivot("Bloom with Thorn", ["blade", "string"]);
    expect(signalText(count, pivotSignal(count)!)).toBe("Unit E is contested: pivot to Bloom with Thorn, which uses two of the same items.");
    expect(checkWhen(count, whenLines(count, whenSignals(count)))).toEqual([]);
    const bare = pivot("Bloom with Unit F", ["blade", "string"]);
    expect(signalText(bare, pivotSignal(bare)!)).toBe("Unit E is contested: pivot to Bloom with Unit F.");
    expect(checkWhen(bare, whenLines(bare, whenSignals(bare)))).toEqual([]);
    // A line that drops "pivot to" is reported.
    const line: WhenSignal = { kind: "pivot", unit: "E", board: "b", name: "Bloom", items: ["blade", "string"], of: 3, sharedUnits: 1, match: "items", reason: "named" };
    const two = pivot("Bloom", ["blade", "string"]);
    const box = whenLines(two, { ...whenSignals(two), decide: [line] });
    box.decide[0] = { ...box.decide[0], text: "Unit E is contested: Bloom uses Big Blade and Long Bow too." };
    expect(checkWhen(two, box)).toContainEqual(expect.stringMatching(/does not say "pivot to Bloom"/));
  });

  it("catches a pivot line with no fact behind it, or one that claims the same items on a partial overlap", () => {
    const line: WhenSignal = { kind: "pivot", unit: "E", board: "b", name: "Bloom", items: ["blade", "string"], of: 3, sharedUnits: 1, match: "items", reason: "named" };
    expect(withDecide(ctx(), [line])).toEqual([expect.stringMatching(/no saved board fits the pivot rule/)]);
    const two = ctx({ pivot: { board: "b", name: "Bloom", items: ["blade", "string"], of: 3, units: 1, match: "items" } });
    expect(withDecide(two, [{ ...line, items: ["blade", "string"], of: 2, reason: "count" }])).toEqual([expect.stringMatching(/the pivot rule picks/), expect.stringMatching(/only when all 3 are shared/)]);
  });

  it("gives an unrated board only lines from its own units and items, keeping a style line only when nothing else is left", () => {
    const fast = ctx({ ...spread, strength: "unrated" }, { board: [A, E, G], notes: { pattern: "fast-8-9", derived: true, stages: fastStages({ "3": [{ do: "level", to: 6, at: "3-2" }] }), holders: [], units: [] } });
    expect(texts(fast)).toEqual(["PLAY Your early board has Unit A or Unit B: an easy way into Unit E.", "SKIP Unit E is contested by three or more players: a 2-star needs 3 of 10 copies."]);
    expect(checkWhen(fast, whenLines(fast, whenSignals(fast)))).toEqual([]);
    const rated = { ...fast, strength: "playable" as const };
    expect(checkWhen(fast, whenLines(fast, whenSignals(rated)))).toEqual([expect.stringMatching(/play: an unrated board says what its own units and items show, not econ/), expect.stringMatching(/skip: an unrated board/)]);
    // No early units: the econ line stays rather than leave the list empty.
    const bare = { ...fast, tipInput: { ...fast.tipInput, early: [] } };
    expect(whenSignals(bare).play.map((s) => s.kind)).toEqual(["econ"]);
  });
});

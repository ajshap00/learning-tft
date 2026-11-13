import { describe, expect, it } from "vitest";
import type { NoteStep, StageKey, WhenSignal } from "@/lib/boards/notes";
import type { TipInput, TipUnit } from "@/lib/boards/tips";
import { checkWhen, commitStage, derivedWhen, emblemFact, partDependency, partShare, signalText, whenLines, type WhenContext, type WhenItem } from "@/lib/boards/when";

const u = (id: string, cost: number, traitIds: string[], stars = 1): TipUnit => ({ id, name: `Unit ${id}`, cost, stars, traitIds });
const A = u("A", 1, ["bloom"]);
const B = u("B", 1, ["bloom"]);
const C = u("C", 2, ["bloom", "wide"], 3);
const E = u("E", 4, ["wide"]);
const G = u("G", 5, ["wide"]);
const X = u("X", 2, ["bloom"]);

const items: Record<string, WhenItem> = {
  blade: { id: "blade", name: "Big Blade", component: false, parts: ["bow", "rod"] },
  string: { id: "string", name: "Long Bow", component: false, parts: ["bow", "vest"] },
  plate: { id: "plate", name: "Plate", component: false, parts: ["vest", "vest"] },
  bloomBadge: { id: "bloomBadge", name: "Bloom Emblem", component: false, parts: ["vest", "rod"], emblemTraitId: "bloom" },
  bow: { id: "bow", name: "Bow", component: true, parts: [] },
  rod: { id: "rod", name: "Rod", component: true, parts: [] },
  vest: { id: "vest", name: "Vest", component: true, parts: [] },
  badge: { id: "badge", name: "Wide Emblem", component: false, parts: ["vest", "rod"], emblemTraitId: "wide" },
  odd: { id: "odd", name: "Odd Emblem", component: false, parts: [], emblemTraitId: "nothing" },
};

const stages = (over: Partial<Record<StageKey, NoteStep[]>> = {}): Record<StageKey, NoteStep[]> => ({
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
  notes: { pattern: "fast-8-9", stages: stages(), holders: [], units: [] },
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
  singleCarry: true,
  augmentRounds: ["2-1", "3-2", "4-2"],
  augmentGroups: [["ITEMS"], ["COMBAT"], ["ECON"]],
  carouselRound: 4,
  timings: [
    { level: 4, at: "2-1" },
    { level: 6, at: "3-2" },
    { level: 7, at: "3-5" },
    { level: 8, at: "4-2" },
  ],
  ...over,
});
const check = (play: WhenSignal[], skip: WhenSignal[] = [{ kind: "contested", units: ["E"], at: "3-5" }], c = ctx()) => checkWhen(c, whenLines(c, { play, skip }), true);
const good: WhenSignal[] = [
  { kind: "item", item: "blade", by: "2-5" },
  { kind: "trait", trait: "bloom", count: 3, by: "2-5" },
  { kind: "level-9", by: "5-2" },
];

describe("When to play it: the lines", () => {
  it("writes each signal as one short line: the signal, the round, the reason", () => {
    const c = ctx();
    expect(signalText(c, good[0])).toBe("You have Big Blade or both its parts by 2-5: Unit E needs it.");
    expect(signalText(c, { kind: "unit", unit: "C", stars: 2, by: "3-2" })).toBe("You hold a 2-star Unit C by 3-2: it needs 3 stars.");
    expect(signalText(c, { kind: "part", item: "bow", count: 2, by: "2-5" })).toBe("You hold 2 or more Bows by 2-5: Unit E's two main items need them.");
    expect(signalText(c, { kind: "no-part", item: "bow", by: "3-1" })).toBe("You have no Bow by 3-1: Unit E's two main items need it.");
    expect(signalText(c, { kind: "emblem", item: "bloomBadge", by: "4-2" })).toBe("You hold a Bloom Emblem by 4-2: on Unit E it makes this board much stronger.");
    expect(signalText(c, { kind: "contested", units: ["E"], at: "3-5" })).toBe("Another player is collecting Unit E when you scout at 3-5: it is your carry.");
    expect(signalText(c, { kind: "losing", by: "3-2", then: "four-cost-board" })).toBe("You are still losing at 3-2 with no 2-star Unit E: switch to a 4-cost carry.");
    expect(signalText(c, { kind: "augment", kinds: ["ITEMS", "COMBAT"], at: "2-1" })).toBe("You are offered an item or combat augment at 2-1: both suit this board.");
  });

  it("marks glossary words once per box", () => {
    const box = whenLines(ctx(), { play: [{ kind: "streak", by: "2-5" }, { kind: "pairs", units: ["C"], by: "3-2" }], skip: [{ kind: "contested", units: ["C"], at: "3-2" }] });
    expect(box.play[0].parts).toEqual(["You are on a ", { term: "streak", text: "win streak" }, " by 2-5: this board wants an early lead."]);
    expect(box.skip[0].parts).toEqual(["Another player is collecting Unit C when you ", { term: "scout", text: "scout" }, " at 3-2: it needs 3 stars."]);
  });

  it("passes a good box", () => {
    expect(check(good)).toEqual([]);
    expect(commitStage(ctx())).toBe(4);
  });

  it("builds a box from the fetched facts for a board without notes, only where each line is backed, dependencies first", () => {
    const derived = { notes: { pattern: "fast-8-9" as const, derived: true as const, stages: stages(), holders: [], units: [] } };
    const c = ctx({}, derived);
    const when = derivedWhen(c);
    expect(when).toEqual({
      play: [
        { kind: "part", item: "bow", by: "2-5" },
        { kind: "early", units: ["A", "B"], by: "2-1" },
      ],
      skip: [
        { kind: "no-part", item: "bow", by: "3-1" },
        { kind: "contested", units: ["E"], at: "3-5" },
      ],
    });
    expect(checkWhen(c, whenLines(c, when), false)).toEqual([]);
    // Items spread over several parts, no timings, a second carry: nothing to say.
    expect(derivedWhen(ctx({ recommended: ["blade", "plate"], timings: [], singleCarry: false }))).toEqual({ play: [], skip: [] });
    // An emblem the board's trait step depends on comes first, play and skip.
    const held = ctx({ emblems: [{ item: "badge", holder: "A" }] }, { ...derived, board: [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E, G] });
    const box = whenLines(held, derivedWhen(held));
    expect(box.play.map((l) => l.text)).toEqual([
      "You hold a Wide Emblem by 4-2: on Unit A it takes Wide to 4.",
      "You hold a Bow by 2-5: Unit E's two main items need it.",
      "By 2-1 you hold two of Unit A or Unit B: they open this board.",
    ]);
    expect(box.skip.map((l) => l.text)).toEqual([
      "You don't have a Wide Emblem by 4-2: this board depends on it.",
      "You have no Bow by 3-1: Unit E's two main items need it.",
      "Another player is collecting Unit E when you scout at 3-5: it is your carry.",
    ]);
    expect(checkWhen(held, box, false)).toEqual([]);
  });
});

describe("item and emblem dependencies", () => {
  it("finds an item part only when the carry's two most recommended items (emblems aside) both use it and so do most of its shown items", () => {
    expect(partDependency(ctx())).toEqual({ part: "bow", share: 1 });
    // Rank-weighted share: with n items the first weighs n, the last 1.
    expect(partShare(ctx({ recommended: ["blade", "plate", "string"] }), "bow")).toBeCloseTo(4 / 6);
    expect(partDependency(ctx({ recommended: ["blade", "plate", "string"] }))).toBeNull();
    expect(partDependency(ctx({ carryItems: ["plate"] }))).toBeNull();
    expect(partDependency(ctx({ recommended: ["blade"] }))).toBeNull();
  });

  it("backs an emblem when the board's trait step depends on it, or when on the carry it reaches the next step", () => {
    expect(emblemFact(ctx(), "bloomBadge")).toEqual({ trait: "bloom", holder: "E", step: 3, depends: false });
    // Not recommended for the carry, or the carry has the trait already: nothing.
    expect(emblemFact(ctx({ recommended: ["blade", "string"] }), "bloomBadge")).toBeNull();
    expect(emblemFact(ctx(), "badge")).toBeNull();
    const held = ctx({ emblems: [{ item: "badge", holder: "A" }] }, { board: [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E, G] });
    expect(emblemFact(held, "badge")).toEqual({ trait: "wide", holder: "A", step: 4, depends: true });
    // Without the emblem the trait still reaches its step: no dependency.
    const spare = ctx({ emblems: [{ item: "badge", holder: "A" }] }, { board: [{ ...A, traitIds: ["bloom", "wide"], emblemTraitIds: ["wide"] }, C, E] });
    expect(emblemFact(spare, "badge")).toBeNull();
  });
});

describe("checkWhen", () => {
  it("catches the budget: too many lines, too many words", () => {
    expect(check([...good, { kind: "streak", by: "2-5" }])).toEqual([expect.stringMatching(/4 play lines/)]);
    expect(check(good, [{ kind: "low-health", by: "3-2" }, { kind: "low-health", by: "3-5" }, { kind: "low-health", by: "4-1" }, { kind: "low-health", by: "4-2" }])).toEqual([expect.stringMatching(/4 skip lines/)]);
    expect(check([good[0], { kind: "pairs", units: ["A", "B", "C", "X"], by: "3-2", any: true, why: "needs-time" }])).toEqual([expect.stringMatching(/over 16/)]);
  });

  it("catches units off both boards, stars the board does not show and a 3-star reason for a unit that is not 3-star", () => {
    expect(check([good[0], { kind: "unit", unit: "Q", by: "3-2" }])).toEqual(expect.arrayContaining([expect.stringMatching(/names Q/)]));
    expect(check([good[0], { kind: "unit", unit: "A", by: "3-2", why: "three-star" }])).toEqual([expect.stringMatching(/says 3 stars/)]);
  });

  it("allows item lines only for the part the carry depends on, and emblem lines only where the data backs them", () => {
    expect(check([{ kind: "item", item: "badge", by: "2-5" }, good[1]])).toEqual([expect.stringMatching(/not one of the carry's items/), expect.stringMatching(/not built from the part the carry depends on/)]);
    expect(check([{ kind: "part", item: "vest", by: "2-5" }, good[1]])).toEqual([expect.stringMatching(/not the part the carry's main items share/)]);
    expect(check([{ kind: "part", item: "bow", by: "2-5" }, good[1]], [{ kind: "no-part", item: "bow", by: "3-1" }])).toEqual([]);
    // A carry whose good items spread over several parts gets no item line at all.
    const spread = ctx({ recommended: ["blade", "plate"] });
    expect(check(good, undefined, spread)).toEqual([expect.stringMatching(/share no part, so no item line/)]);
    expect(check([good[1], good[2]], [{ kind: "no-part", item: "bow", by: "3-1" }], spread)).toEqual([expect.stringMatching(/share no part/)]);
    // An emblem that lifts the carry's trait a step may be a play line, never a "depends on it" skip.
    expect(check([{ kind: "emblem", item: "bloomBadge", by: "4-2" }, good[1]])).toEqual([]);
    expect(check(good, [{ kind: "no-emblem", item: "bloomBadge", by: "4-2" }])).toEqual([expect.stringMatching(/does not depend on Bloom Emblem/)]);
    expect(check([{ kind: "emblem", item: "badge", by: "4-2" }, good[1]])).toEqual([expect.stringMatching(/neither holds up a trait step/)]);
    expect(check([{ kind: "emblem", item: "odd", by: "4-2" }, good[1]])).toEqual([expect.stringMatching(/neither holds up a trait step/)]);
  });

  it("lists item and emblem lines first, and names a contested unit only when it needs 3 stars or carries alone", () => {
    expect(check([good[1], good[0]])).toEqual([expect.stringMatching(/item and emblem lines come first/)]);
    expect(check(good, undefined, ctx({ singleCarry: false }))).toEqual([expect.stringMatching(/neither needs 3 stars nor carries alone/)]);
    expect(check(good, [{ kind: "contested", units: ["C"], at: "3-2" }], ctx({ singleCarry: false }))).toEqual([]);
  });

  it("catches a trait count the early units miss, a wrong augment kind or round, gold off the cap, a fallback the plan lacks", () => {
    expect(check([good[0], { kind: "trait", trait: "bloom", count: 5, by: "2-5" }])).toEqual([expect.stringMatching(/reach 3 Bloom, not 5/)]);
    expect(check([good[0], { kind: "augment", kinds: ["ECON"], at: "2-5" }])).toEqual([expect.stringMatching(/ECON augments/), expect.stringMatching(/not an augment round/)]);
    expect(check([good[0], { kind: "gold", gold: 40, by: "3-1" }])).toEqual([expect.stringMatching(/not the interest cap/)]);
    expect(check(good, [{ kind: "losing", by: "3-5", then: "four-cost-board" }])).toEqual([expect.stringMatching(/no such fallback/)]);
    expect(check(good, [{ kind: "losing", by: "3-2", then: "four-cost-board" }])).toEqual([]);
  });

  it("catches a round after the stage the board commits in, kinds in the wrong list and a skip that contradicts a play", () => {
    expect(check([good[0], { kind: "streak", by: "5-1" }])).toEqual([expect.stringMatching(/after stage 4/)]);
    expect(check([good[0], { kind: "low-health", by: "3-2" }])).toEqual([expect.stringMatching(/low-health signal in the play list/)]);
    expect(check(good, [{ kind: "no-item", item: "blade", by: "2-3" }])).toEqual([expect.stringMatching(/gives up on the item before/)]);
    expect(check([{ kind: "part", item: "bow", by: "2-5" }, good[1]], [{ kind: "no-part", item: "bow", by: "2-3" }])).toEqual([expect.stringMatching(/gives up on the item before/)]);
    expect(check([{ kind: "save", through: 3 }, good[0]], undefined, ctx({}, { style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, notes: { pattern: "reroll-2", stages: stages({ "4": [] }), holders: [], units: [] } }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/only a fast board saves gold/)]),
    );
  });
});

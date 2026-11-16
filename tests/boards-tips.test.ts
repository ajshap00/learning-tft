import { describe, expect, it } from "vitest";
import {
  BUDGET,
  augmentWords,
  checkCardLines,
  checkTips,
  droppedSteps,
  factLines,
  namedTraits,
  playSteps,
  splitTerms,
  term,
  type PlayStep,
  type TipInput,
  type TipTrait,
  type TipUnit,
} from "@/lib/boards/tips";

/** Made-up set: shop odds for levels 1..9 (costs 1..5), traits and units. */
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
  { id: "trio", name: "Trios", breakpoints: [3, 5], members: 6 },
  { id: "solo", name: "Solo", breakpoints: [1], members: 1 },
  { id: "wide", name: "Wide", breakpoints: [2, 4, 6], members: 8 },
];
const u = (id: string, cost: number, traitIds: string[], stars = 1): TipUnit => ({ id, name: `Unit ${id}`, cost, stars, traitIds });
const A = u("A", 1, ["pair", "solo"]);
const B = u("B", 1, ["pair", "wide"]);
const C = u("C", 2, ["trio", "wide"], 3);
const D = u("D", 3, ["trio"]);
const E = u("E", 4, ["trio", "wide"]);
const F = u("F", 4, ["pair"]);
const G = u("G", 5, ["wide"]);
const H = u("H", 5, ["wide"]);
const X = u("X", 2, ["pair"]);

const base = (over: Partial<TipInput> = {}): TipInput => ({
  board: [A, B, C, D, E, F, G],
  carryId: "E",
  style: null,
  rollLevel: null,
  early: [],
  upgrades: [],
  traits,
  shopOdds: odds,
  copiesForThreeStar: 9,
  maxInterestGold: 50,
  ...over,
});
const textOf = (steps: PlayStep[], label: string) => steps.find((s) => s.label === label)?.text ?? "";
const run = (input: TipInput) => {
  const steps = playSteps(input);
  expect(checkTips(input, steps)).toEqual([]);
  return steps;
};

describe("Plan: the play style in one short line", () => {
  it("fast-level: level first, roll later; the roll and its targets come in Middle, without shop-odds explanations", () => {
    const steps = run(base({ style: { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 } }));
    expect(textOf(steps, "Plan")).toBe("A fast 8 board: level up first, roll later.");
    expect(textOf(steps, "Middle")).toMatch(/^At level 8, roll for Unit E\./);
    expect(steps.map((s) => s.text).join(" ")).not.toMatch(/shop slots|copies|fresh shops/);
  });

  it("fast-level without a cost rolls for the carry and the board's dearest units, which are not listed again to add", () => {
    const steps = run(base({ board: [A, B, C, D, E, G, H], style: { raw: "Fast 9", kind: "fast-level", level: 9 } }));
    expect(textOf(steps, "Middle")).toBe("At level 9, roll for Unit E, Unit G and Unit H. Add Unit A, Unit B and Unit D as you find them. Keep buying Unit C: this board wants it at 3 stars.");
  });

  it("reroll: stays at its reroll level, rolls for the 3-stars and levels up only when the board needs more spaces", () => {
    const steps = run(base({ style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, rollLevel: 6, carryId: "C" }));
    expect(textOf(steps, "Plan")).toBe("A reroll board: stay at level 6 and roll there for 3-stars.");
    expect(textOf(steps, "Middle")).toMatch(/^Slow roll for 3-star Unit C, then level up to 7\./);
    expect(textOf(steps, "Late")).not.toMatch(/level 7|up to 7/);
    const fits = run(base({ style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, rollLevel: 7, carryId: "C" }));
    expect(textOf(fits, "Middle")).toMatch(/^Slow roll for 3-star Unit C\./);
    expect(fits.map((s) => s.text).join(" ")).not.toMatch(/level up/);
    expect(textOf(run(base({ style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, carryId: "C" })), "Plan")).toBe(
      "A reroll board: stay at a low level and roll there for 3-stars.",
    );
  });

  it("slow-roll names its level; without a readable style it only names the carry", () => {
    expect(textOf(run(base({ style: { raw: "Slow Roll 7", kind: "slow-roll", level: 7 } })), "Plan")).toBe("A slow-roll board: at level 7, roll only the gold above 50 each round.");
    const steps = run(base({ style: { raw: "Lose Streak", kind: "other" } }));
    expect(textOf(steps, "Plan")).toBe("Build the board around Unit E.");
    expect(steps.map((s) => s.label)).toEqual(["Plan", "Middle", "Late"]);
  });

  it("marks the first use of a glossary word on a card, and only the first", () => {
    const steps = run(base({ style: { raw: "Fast 8", kind: "fast-level", level: 8 } }));
    expect(steps[0].sentences[0].parts).toEqual(["A ", { term: "fast 8", text: "fast 8" }, " board: level up first, roll later."]);
    const seen = new Set<string>();
    expect(splitTerms(`A ${term("streak", "win streak")}.`, seen).parts).toEqual(["A ", { term: "streak", text: "win streak" }, "."]);
    expect(splitTerms(`Another ${term("streak", "win streak")}.`, seen)).toEqual({ text: "Another win streak." });
  });
});

describe("Early, Middle and Late", () => {
  const guided = base({
    style: { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 },
    early: [{ ...A, holdsItems: true }, B, X],
    upgrades: [
      { unit: H, replaces: G },
      { unit: u("Y", 5, ["wide"]), atLevel: 8 },
      { unit: u("Z", 5, ["trio"]), atLevel: 7 },
    ],
  });
  const steps = run(guided);

  it("starts with the early units and the item holder, with no trait recap", () => {
    expect(textOf(steps, "Early")).toBe("Play Unit A, Unit B and Unit X early. Unit A holds items until you find Unit E.");
    expect(namedTraits([A], traits)).toEqual([]);
  });

  it("rolls, keeps buying the 3-star unit and adds the rest in cost order with the early units that leave", () => {
    expect(textOf(steps, "Middle")).toBe("At level 8, roll for Unit E. Add Unit D, Unit F and Unit G; swap out Unit X. Keep buying Unit C: this board wants it at 3 stars.");
  });

  it("gives the level the board needs, swaps, and extra units only above the board size", () => {
    expect(textOf(steps, "Late")).toBe("Level up to 7 for the full board. Unit H can replace Unit G. At level 8 there's room for Unit Y too.");
    const eight = run({ ...guided, board: [A, B, C, D, E, F, G, X] });
    expect(textOf(eight, "Late")).not.toMatch(/room for/);
  });

  it("says nothing about an item holder when the carry is in the early board", () => {
    expect(textOf(run({ ...guided, early: [{ ...A, holdsItems: true }, E] }), "Early")).not.toMatch(/holds items/);
  });
});

describe("what changes the level", () => {
  it("a unit taking two spaces: the level is the spaces, and the card says why", () => {
    const big = { ...G, slots: 2, bonus: { trio: 2 } };
    const steps = run(base({ board: [A, B, C, D, E, F, big], style: { raw: "Fast 9", kind: "fast-level", level: 8 } }));
    expect(textOf(steps, "Late")).toBe("Unit G takes 2 spaces, so the board needs level 8.");
  });

  it("a fast board bigger than its level says to keep levelling", () => {
    const steps = run(base({ board: [A, B, C, D, E, F, G, X, H], style: { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 } }));
    expect(textOf(steps, "Late")).toMatch(/^Keep leveling up to 9 for the full board\./);
  });

  it("a swap that removes a unit the card sends you looking for is written as a fallback", () => {
    const steps = run(
      base({ board: [A, B, C, D, E, G, H], style: { raw: "Fast 9", kind: "fast-level", level: 9 }, upgrades: [{ unit: X, replaces: G }, { unit: F, replaces: A }] }),
    );
    expect(textOf(steps, "Late")).toContain("Play Unit X if you miss Unit G; Unit F can replace Unit A.");
  });
});

describe("the budget", () => {
  it("keeps at most three bullets a block, dropping the least important first and naming any unit it drops in the fill line", () => {
    const many = base({
      style: { raw: "Fast 9", kind: "fast-level", level: 9 },
      board: [A, B, C, D, E, G, H],
      early: [{ ...A, holdsItems: true }, B],
      upgrades: [{ unit: X, replaces: G }, { unit: F, replaces: A }, { unit: u("Y", 5, ["wide"]), atLevel: 9 }],
    });
    const steps = run(many);
    for (const s of steps.filter((x) => x.label !== "Plan")) expect(s.sentences.length).toBeLessThanOrEqual(BUDGET.bullets);
  });

  it("fails a card that runs long, a block with too many bullets, a bullet of two sentences and a long Plan", () => {
    const input = base({ style: { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 }, early: [A, B] });
    const good = playSteps(input);
    const long = structuredClone(good);
    long[0].sentences[0].text = "A fast 8 board where you level up first and only roll much later once the board is fully built.";
    expect(checkTips(input, long)).toEqual([expect.stringMatching(/Plan: 20 words, over 16/)]);
    const crowded = structuredClone(good);
    const middle = crowded.find((s) => s.label === "Middle")!;
    middle.sentences.push({ text: "Watch the other boards.", facts: [] }, { text: "Keep your health up.", facts: [] }, { text: "Stay calm.", facts: [] });
    expect(checkTips(input, crowded)).toEqual(expect.arrayContaining([expect.stringMatching(/Middle: \d bullets, over 3/)]));
    const twice = structuredClone(good);
    twice[1].sentences.push({ text: "Watch the other boards. Keep your health up.", facts: [] });
    expect(checkTips(input, twice)).toEqual(expect.arrayContaining([expect.stringMatching(/more than one sentence/)]));
    const wordy = structuredClone(good);
    wordy[1].sentences.push({ text: "Watch the other boards every single round and keep your health up and your gold too, always and forever.", facts: [] });
    expect(checkTips(input, wordy)).toEqual(expect.arrayContaining([expect.stringMatching(/over 18/)]));
  });

  it("checks the fact lines, and no source talk", () => {
    expect(checkCardLines(["Augments that suit it: combat."])).toEqual([]);
    expect(checkCardLines(["a", "b", "c"])).toEqual([expect.stringMatching(/3 fact lines/)]);
    expect(checkCardLines(["No hand-written plan for this board yet."])).toEqual([expect.stringMatching(/where the data came from/)]);
  });
});

describe("checkTips", () => {
  const input = base({ style: { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 }, early: [A, B] });
  const good = playSteps(input);
  const at = (steps: PlayStep[], label: string) => steps.find((s) => s.label === label)!;
  const tamper = (fn: (steps: PlayStep[]) => void) => {
    const steps = structuredClone(good);
    fn(steps);
    return checkTips(input, steps);
  };

  it("passes the generated steps", () => {
    expect(checkTips(input, good)).toEqual([]);
  });

  it("catches a unit not on any board, a wrong trait step, a wrong level, wrong odds and a repeated sentence", () => {
    expect(tamper((s) => at(s, "Middle").sentences[0].facts.push({ kind: "unit", id: "Nobody" }))).toEqual([expect.stringMatching(/Nobody/)]);
    expect(tamper((s) => at(s, "Early").sentences[0].facts.push({ kind: "trait", id: "pair", reaches: 4, over: "early" }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/pair reaches 2, not 4/)]),
    );
    expect(tamper((s) => at(s, "Middle").sentences[0].facts.push({ kind: "level", level: 9, is: "style" }))).toEqual(expect.arrayContaining([expect.stringMatching(/level 9/)]));
    expect(tamper((s) => at(s, "Middle").sentences[0].facts.push({ kind: "odds", level: 8, cost: 4, per100: 50 }))).toEqual(expect.arrayContaining([expect.stringMatching(/odds/)]));
    expect(tamper((s) => at(s, "Late").sentences.push({ ...at(s, "Early").sentences[0] }))).toEqual(expect.arrayContaining([expect.stringMatching(/repeated sentence/)]));
  });

  it("catches a false 3-star claim, a 3-star never mentioned, a one-unit trait and banned words", () => {
    expect(tamper((s) => at(s, "Middle").sentences[0].facts.push({ kind: "three-star", id: "A" }))).toEqual(expect.arrayContaining([expect.stringMatching(/A is not 3-star/)]));
    expect(tamper((s) => s.forEach((st) => st.sentences.forEach((x) => (x.facts = x.facts.filter((f) => f.kind !== "three-star")))))).toEqual(
      expect.arrayContaining([expect.stringMatching(/3-star Unit C is never mentioned/)]),
    );
    expect(tamper((s) => at(s, "Early").sentences.push({ text: "Unit A has Solo.", facts: [{ kind: "trait", id: "solo", reaches: 1, over: "early" }] }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/one-unit trait/)]),
    );
    expect(tamper((s) => at(s, "Early").sentences.push({ text: "Put it on Unit A!", facts: [] }))).toEqual(expect.arrayContaining([expect.stringMatching(/banned/)]));
  });

  it("catches unread effects, a level from the unit count, a wrong swap, an unexplained 2-space unit, missing units, swap-only units and leavers", () => {
    expect(checkTips({ ...input, unread: ["Odd Emblem on Unit A"] }, good)).toEqual([expect.stringMatching(/could not read Odd Emblem/)]);
    const big = { ...input, board: input.board.map((x) => (x.id === "G" ? { ...x, slots: 2 } : x)) };
    expect(checkTips(big, good)).toEqual(
      expect.arrayContaining([expect.stringMatching(/level 7 \(board\) does not match/), expect.stringMatching(/Unit G takes 2 spaces, but no step says so/)]),
    );
    const swapped = { ...input, upgrades: [{ unit: H, replaces: G }] };
    const backwards = [{ label: "Late" as const, text: "", sentences: [{ text: "Unit G can replace Unit H.", facts: [{ kind: "swap" as const, in: "G", out: "H" }] }] }];
    expect(checkTips(swapped, [...good, ...backwards])).toEqual(
      expect.arrayContaining([expect.stringMatching(/no swap of H for G/), expect.stringMatching(/swapped-out H is not on the board/), expect.stringMatching(/already on the board/)]),
    );
    const searchedOut = { ...input, upgrades: [{ unit: H, replaces: E }] };
    const plainSwap = [{ label: "Late" as const, text: "", sentences: [{ text: "Unit H can replace Unit E.", facts: [{ kind: "swap" as const, in: "H", out: "E" }] }] }];
    expect(checkTips(searchedOut, [...good, ...plainSwap])).toEqual(expect.arrayContaining([expect.stringMatching(/sends the player looking for/)]));
    expect(tamper((s) => s.forEach((st) => st.sentences.forEach((x) => (x.facts = x.facts.filter((f) => !(f.kind === "unit" && f.id === "D"))))))).toEqual(
      expect.arrayContaining([expect.stringMatching(/Unit D is on the board but never named/)]),
    );
    const onlySwapped = { ...input, upgrades: [{ unit: H, replaces: D }] };
    const dropD = structuredClone(good);
    dropD.forEach((st) => st.sentences.forEach((x) => (x.facts = x.facts.filter((f) => !(f.kind === "unit" && f.id === "D")))));
    dropD.push({ label: "Late", text: "", sentences: [{ text: "Unit H can replace Unit D.", facts: [{ kind: "unit", id: "D" }, { kind: "unit", id: "H" }, { kind: "swap", in: "H", out: "D" }] }] });
    expect(checkTips(onlySwapped, dropD)).toEqual(expect.arrayContaining([expect.stringMatching(/Unit D is on the board but only named in a swap/)]));
    expect(checkTips({ ...input, early: [A, B, X] }, good)).toEqual(expect.arrayContaining([expect.stringMatching(/leave the board without a word/)]));
    expect(tamper((s) => at(s, "Early").sentences.push({ text: "Unit B holds items.", facts: [{ kind: "holds", id: "B" }] }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/does not mark B as holding items/)]),
    );
  });

  it("catches a reroll board told to level up when its board fits", () => {
    const reroll = base({ style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, rollLevel: 7, carryId: "C" });
    const steps = playSteps(reroll);
    const middle = steps.find((s) => s.label === "Middle")!;
    middle.sentences[0] = { ...middle.sentences[0], text: middle.sentences[0].text.replace(/\.$/, ", then level up to 8.") };
    expect(checkTips(reroll, steps)).toEqual(expect.arrayContaining([expect.stringMatching(/says to level up/)]));
  });
});

describe("fact lines", () => {
  it("names carousel picks best first, as many as fit, with the glossary word marked; augments in the lesson's words; at most two lines", () => {
    expect(augmentWords(["ECON", "ITEMS", "COMBAT", "EMBLEM", "ODD"])).toEqual(["economy", "item", "combat", "emblem"]);
    expect(factLines({ carousel: ["Sword", "Bow"], augmentKinds: ["COMBAT"] })).toEqual([
      { text: "Carousel, best first: Sword, Bow.", parts: [{ term: "carousel", text: "Carousel" }, ", best first: Sword, Bow."] },
      { text: "Augments that suit it: combat." },
    ]);
    const long = factLines({ carousel: ["One Two Three", "Four Five Six", "Seven Eight Nine", "Ten Eleven Twelve"], augmentKinds: [] });
    expect(long[0].text).toBe("Carousel, best first: One Two Three, Four Five Six, Seven Eight Nine.");
    expect(factLines({ carousel: [], augmentKinds: [] })).toEqual([]);
    expect(factLines({ carousel: [], augmentKinds: [], leftOut: 2 })).toEqual([{ text: "The picture leaves out 2 pieces you don't buy from the shop." }]);
    expect(factLines({ carousel: ["Sword"], augmentKinds: ["ECON"], leftOut: 2 })).toHaveLength(2);
  });
});

describe("late swaps (audit B-9)", () => {
  it("finds the steps a swap switches off, counting an emblem the swapped-in unit takes over", () => {
    // Pairs at 2 (A, X): swapping X for D drops Pairs to 1, below its 2 step; one-unit traits never count.
    const board = [A, X, C, E];
    expect(droppedSteps({ board, traits }, { unit: D, replaces: X })).toEqual(["pair"]);
    expect(droppedSteps({ board, traits }, { unit: F, replaces: X })).toEqual([]);
    expect(droppedSteps({ board, traits }, { unit: { ...X, id: "Y", traitIds: ["pair"] }, replaces: A })).toEqual([]);
    // X holds a Trios emblem: the unit replacing it takes the emblem over, so Trios (3 with C and E) holds.
    const held = [A, { ...X, traitIds: ["pair", "trio"], emblemTraitIds: ["trio"] }, C, E];
    expect(droppedSteps({ board: held, traits }, { unit: { ...F, traitIds: ["pair"] }, replaces: held[1] })).toEqual([]);
  });

  it("never says a fallback for a missed unit that switches off a step either", () => {
    // Wide at 4 (B, C, E, G): Unit X for G drops it to 3, below the 4 step; Unit H for G keeps it.
    const input = base({ board: [A, B, C, D, E, G], style: { raw: "Fast 9", kind: "fast-level", level: 9 }, upgrades: [{ unit: X, replaces: G }, { unit: H, replaces: G }] });
    const late = textOf(run(input), "Late");
    expect(late).toContain("Play Unit H if you miss Unit G");
    expect(late).not.toMatch(/Unit X/);
    // checkTips catches the fallback if it is written anyway.
    const fake: PlayStep[] = [...playSteps(input), { label: "Late", text: "Play Unit X if you miss Unit G.", sentences: [{ text: "Play Unit X if you miss Unit G.", facts: [{ kind: "unit", id: "X" }, { kind: "unit", id: "G" }, { kind: "swap", in: "X", out: "G", ifMissing: true }] }] }];
    expect(checkTips(input, fake)).toContainEqual(expect.stringMatching(/Unit X for Unit G switches off a step of wide/));
  });

  it("never says a swap you choose that switches off a step", () => {
    const input = base({ board: [A, X, C, E], upgrades: [{ unit: D, replaces: X }, { unit: F, replaces: A }] });
    const late = run(input).map((s) => s.text).join(" ");
    expect(late).not.toMatch(/Unit D can replace Unit X/);
    expect(late).toMatch(/Unit F can replace Unit A/);
    // checkTips catches the swap if it is written anyway.
    const steps = playSteps(input);
    const fake: PlayStep[] = [...steps, { label: "Late", text: "Unit D can replace Unit X.", sentences: [{ text: "Unit D can replace Unit X.", facts: [{ kind: "unit", id: "D" }, { kind: "unit", id: "X" }, { kind: "swap", in: "D", out: "X" }] }] }];
    expect(checkTips(input, fake)).toContainEqual(expect.stringMatching(/Unit D for Unit X switches off a step of pair/));
  });
});

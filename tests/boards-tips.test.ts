import { describe, expect, it } from "vitest";
import { augmentWords, checkTips, factLines, namedTraits, playSteps, type PlayStep, type TipInput, type TipTrait, type TipUnit } from "@/lib/boards/tips";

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

describe("Plan", () => {
  it("fast-level with a stated carry cost: the style in plain words, then reroll for the carry with the shop odds as the reason", () => {
    const steps = run(base({ style: { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 } }));
    expect(textOf(steps, "Plan")).toBe(
      "This is a fast 8 board: you save gold early and spend it on levelling up rather than on rerolls (fresh shops). " +
        "At level 8, spend your savings on rerolls to find Unit E, since 4-cost units fill 30 in 100 shop slots there, against 10 at level 7.",
    );
  });

  it("fast-level without a cost rerolls for the board's dearest units", () => {
    const steps = run(base({ board: [A, B, C, D, E, G, H], style: { raw: "Fast 9", kind: "fast-level", level: 9 } }));
    expect(textOf(steps, "Plan")).toMatch(/At level 9, spend your savings on rerolls to find Unit G and Unit H, since 5-cost units fill 20 in 100 shop slots there, against 5 at level 8\.$/);
    // The roll targets are not listed again as units to add while levelling.
    expect(textOf(steps, "Middle")).not.toMatch(/Unit G|Unit H/);
  });

  it("reroll at the level where that cost shows up most names the odds; the 3-star units come from the board", () => {
    const steps = run(base({ style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, rollLevel: 6, carryId: "C" }));
    expect(textOf(steps, "Plan")).toBe(
      "This is a reroll board: you stay at level 6, where 2-cost units show up most (40 in 100 shop slots), and spend gold on rerolls (fresh shops), not levels. " +
        "Each 3-star takes 9 copies, so keep rolling until Unit C reaches 3 stars, then level up to 7 to fit the full board.",
    );
    // The 3-star fact is said once: Middle does not repeat it.
    expect(textOf(steps, "Middle")).not.toMatch(/3 stars/);
    // The full board's level is said in Plan, so Late does not say it again.
    expect(textOf(steps, "Late")).not.toMatch(/level 7/);
  });

  it("reroll whose board fits at the reroll level never says to level up afterwards", () => {
    const steps = run(base({ style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, rollLevel: 7, carryId: "C" }));
    expect(textOf(steps, "Plan")).toMatch(/keep rolling until Unit C reaches 3 stars\.$/);
    expect(textOf(steps, "Plan")).not.toMatch(/level up/);
  });

  it("reroll at another level gives no odds reason; without a level it says a low level", () => {
    expect(textOf(run(base({ style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, rollLevel: 5, carryId: "C" })), "Plan")).toMatch(
      /^This is a reroll board: you stay at level 5 and spend gold/,
    );
    expect(textOf(run(base({ style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, carryId: "C" })), "Plan")).toMatch(/stay at a low level/);
  });

  it("slow-roll uses the interest gold from the rules", () => {
    expect(textOf(run(base({ style: { raw: "Slow Roll 7", kind: "slow-roll", level: 7 } })), "Plan")).toMatch(
      /^This is a slow-roll board: at level 7 you reroll a little every round with only the gold above 50, so you still earn the most interest\./,
    );
  });

  it("without a readable style it makes no style claim", () => {
    const steps = run(base({ style: { raw: "Lose Streak", kind: "other" } }));
    expect(textOf(steps, "Plan")).toBe("Build the board around Unit E, and aim to get Unit C to 3 stars, which takes 9 copies each.");
    expect(steps.map((s) => s.label)).toEqual(["Plan", "Middle", "Late"]);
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

  it("starts with the early units and the trait they switch on, never a one-unit trait; names the item holder", () => {
    expect(textOf(steps, "Early")).toBe(
      "Early on, play Unit A, Unit B and Unit X when the shop offers them: together they switch on Pairs. " +
        "Unit A holds your items until you find Unit E, so the items help you win fights in the meantime.",
    );
    expect(namedTraits([A], traits)).toEqual([]);
  });

  it("adds the rest in cost order, says which early units leave, and asks for copies of the 3-star unit", () => {
    expect(textOf(steps, "Middle")).toBe(
      "As you level up, add Unit C, Unit D, Unit F and Unit G. Unit X is not on the full board, so swap it out as the full board's units arrive. " +
        "If you see more copies of Unit C, keep buying them: this board wants it at 3 stars, which takes 9 copies.",
    );
  });

  it("gives the level only when Plan has not, the traits the full board reaches, swaps, and extra units only above the board size", () => {
    expect(textOf(steps, "Late")).toBe(
      "The full board has 7 units, so you need level 7. Once the board is full, Wide reaches its 4-unit step and Trios its 3-unit step. " +
        "Unit H can stand in for Unit G. At level 8 you have room for one more unit, and Unit Y is a good pick.",
    );
    const eight = run({ ...guided, board: [A, B, C, D, E, F, G, X] });
    expect(textOf(eight, "Late")).toMatch(/^Once the board is full, /);
    expect(textOf(eight, "Late")).not.toMatch(/level 8 you have room/);
  });

  it("says nothing about an item holder when the carry is in the early board", () => {
    const steps2 = run({ ...guided, early: [{ ...A, holdsItems: true }, E] });
    expect(textOf(steps2, "Early")).not.toMatch(/holds your items/);
  });
});


describe("what changes the level and trait counts", () => {
  it("a unit taking two spaces and adding to a trait: the level is the spaces, the trait count includes the bonus, and both are explained", () => {
    const big = { ...G, slots: 2, bonus: { trio: 2 } };
    const steps = run(base({ board: [A, B, C, D, E, F, big], style: { raw: "Fast 9", kind: "fast-level", level: 8 } }));
    // Trios: C, D, E = 3, plus 2 = 5.
    expect(textOf(steps, "Late")).toBe(
      "Unit G takes up 2 spaces and adds 2 to Trios, so these 7 units need level 8. Once the board is full, Trios reaches its 5-unit step and Wide its 4-unit step.",
    );
  });

  it("a fast board bigger than its level says to keep levelling", () => {
    const steps = run(base({ board: [A, B, C, D, E, F, G, X, H], style: { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 } }));
    expect(textOf(steps, "Late")).toMatch(/^The full board has 9 units, so after level 8 keep levelling up to 9\./);
  });

  it("a trait count that needs an emblem in the picture says so, with the step without it", () => {
    const holder = { ...E, traitIds: [...E.traitIds, "pair"], emblemTraitIds: ["pair"] };
    const steps = run(base({ board: [A, B, C, D, holder, F, G] }));
    // Pairs: A, B, F + emblem on E = 4; without it 3, so step 2.
    expect(textOf(steps, "Late")).toContain("That Pairs count includes the emblem in the picture; without one, Pairs stops at its 2-unit step.");
  });

  it("a swap that removes a unit the Plan sends you looking for is written as a fallback", () => {
    const steps = run(
      base({ board: [A, B, C, D, E, G, H], style: { raw: "Fast 9", kind: "fast-level", level: 9 }, upgrades: [{ unit: X, replaces: G }, { unit: F, replaces: A }] }),
    );
    expect(textOf(steps, "Late")).toContain("If you don't find Unit G, play Unit X instead. Unit F can stand in for Unit A.");
  });
});

describe("checkTips", () => {
  const input = base({ style: { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 }, early: [A, B] });
  const good = playSteps(input);
  const tamper = (fn: (steps: PlayStep[]) => void) => {
    const steps = structuredClone(good);
    fn(steps);
    return checkTips(input, steps);
  };

  it("passes the generated steps", () => {
    expect(checkTips(input, good)).toEqual([]);
  });

  it("catches a unit not on any board, a wrong trait step, a wrong level, wrong odds and a repeated fact", () => {
    expect(tamper((s) => s[0].sentences[1].facts.push({ kind: "unit", id: "Nobody" }))).toEqual([expect.stringMatching(/Nobody/)]);
    expect(tamper((s) => s[1].sentences[0].facts.push({ kind: "trait", id: "pair", reaches: 4, over: "early" }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/pair reaches 2, not 4/)]),
    );
    expect(tamper((s) => s[0].sentences[1].facts.push({ kind: "level", level: 9, is: "style" }))).toEqual(expect.arrayContaining([expect.stringMatching(/level 9/)]));
    expect(tamper((s) => s[0].sentences[1].facts.push({ kind: "odds", level: 8, cost: 4, per100: 50 }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/odds/)]),
    );
    expect(tamper((s) => s.push({ ...s[0], label: "Late" }))).toEqual(expect.arrayContaining([expect.stringMatching(/repeated sentence/)]));
  });

  it("catches a false 3-star claim, a 3-star never mentioned, a one-unit trait and banned words", () => {
    expect(tamper((s) => s[0].sentences[1].facts.push({ kind: "three-star", id: "A" }))).toEqual(expect.arrayContaining([expect.stringMatching(/A is not 3-star/)]));
    expect(tamper((s) => s.forEach((st) => st.sentences.forEach((x) => (x.facts = x.facts.filter((f) => f.kind !== "three-star")))))).toEqual(
      expect.arrayContaining([expect.stringMatching(/3-star Unit C is never mentioned/)]),
    );
    expect(tamper((s) => s[1].sentences.push({ text: "Unit A has Solo.", facts: [{ kind: "trait", id: "solo", reaches: 1, over: "early" }] }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/one-unit trait/)]),
    );
    expect(tamper((s) => s[1].sentences.push({ text: "Put it on Unit A!", facts: [] }))).toEqual(expect.arrayContaining([expect.stringMatching(/banned/)]));
  });

  it("catches unread effects, a level from the unit count, a wrong swap, an unexplained 2-space unit, missing units and leavers", () => {
    expect(checkTips({ ...input, unread: ["Odd Emblem on Unit A"] }, good)).toEqual([expect.stringMatching(/could not read Odd Emblem/)]);
    const big = { ...input, board: input.board.map((x) => (x.id === "G" ? { ...x, slots: 2 } : x)) };
    expect(checkTips(big, good)).toEqual(
      expect.arrayContaining([expect.stringMatching(/level 7 \(board\) does not match/), expect.stringMatching(/Unit G takes 2 spaces, but no step says so/)]),
    );
    const swapped = { ...input, upgrades: [{ unit: H, replaces: G }] };
    const backwards = [{ label: "Late" as const, text: "", sentences: [{ text: "Unit G can stand in for Unit H.", facts: [{ kind: "swap" as const, in: "G", out: "H" }] }] }];
    expect(checkTips(swapped, [...good, ...backwards])).toEqual(
      expect.arrayContaining([expect.stringMatching(/no swap of H for G/), expect.stringMatching(/swapped-out H is not on the board/), expect.stringMatching(/already on the board/)]),
    );
    const searchedOut = { ...input, upgrades: [{ unit: H, replaces: E }] };
    const plainSwap = [{ label: "Late" as const, text: "", sentences: [{ text: "Unit H can stand in for Unit E.", facts: [{ kind: "swap" as const, in: "H", out: "E" }] }] }];
    expect(checkTips(searchedOut, [...good, ...plainSwap])).toEqual(expect.arrayContaining([expect.stringMatching(/sends the player looking for/)]));
    expect(tamper((s) => s.forEach((st) => st.sentences.forEach((x) => (x.facts = x.facts.filter((f) => !(f.kind === "unit" && f.id === "D"))))))).toEqual(
      expect.arrayContaining([expect.stringMatching(/Unit D is on the board but never named/)]),
    );
    const withLeaver = { ...input, early: [A, B, X] };
    expect(checkTips(withLeaver, good)).toEqual(expect.arrayContaining([expect.stringMatching(/leave the board without a word/)]));
    expect(tamper((s) => s[1].sentences.push({ text: "Unit B holds items.", facts: [{ kind: "holds", id: "B" }] }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/does not mark B as holding items/)]),
    );
  });

  it("catches a reroll board told to level up when its board fits, and an early trait left unnamed", () => {
    const reroll = base({ style: { raw: "2-Cost Reroll", kind: "reroll", carryCost: 2 }, rollLevel: 7, carryId: "C" });
    const steps = playSteps(reroll);
    steps[0].sentences[1] = { ...steps[0].sentences[1], text: steps[0].sentences[1].text.replace(/\.$/, ", then level up to fit the rest of the board.") };
    expect(checkTips(reroll, steps)).toEqual([expect.stringMatching(/says to level up/)]);
    const early = base({ early: [A, B, C, D] });
    const quiet = playSteps(early);
    const e = quiet.find((s) => s.label === "Early")!;
    e.sentences[0].facts = e.sentences[0].facts.filter((f) => f.kind !== "trait");
    expect(checkTips(early, quiet)).toEqual(expect.arrayContaining([expect.stringMatching(/switch on Pairs, but it is not named/)]));
  });
});

describe("fact lines", () => {
  it("explains the carousel once and uses the augments lesson's words", () => {
    expect(augmentWords(["ECON", "ITEMS", "COMBAT", "EMBLEM", "ODD"])).toEqual(["economy", "item", "combat", "emblem"]);
    expect(factLines({ carousel: ["Sword", "Bow"], augmentKinds: ["COMBAT"] })).toEqual([
      "On the carousel, the round where everyone picks a unit carrying an item, look for Sword and Bow, in that order.",
      "Augment kinds that suit it: combat.",
    ]);
    expect(factLines({ carousel: [], augmentKinds: [] })).toEqual([]);
    expect(factLines({ carousel: [], augmentKinds: [], leftOut: 2 })).toEqual(["The full board also has 2 pieces you don't buy from the shop, so the picture leaves them out."]);
  });
});

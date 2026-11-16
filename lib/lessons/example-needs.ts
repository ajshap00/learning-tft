import { pickExample, stepAt, type ExampleBoard, type ExampleNeed } from "@/lib/boards/examples";
import type { ItemView } from "@/lib/sets/catalog";
import { GAME_SCREEN_NEED } from "@/lib/sets/demo-screen";
import { carryBehindTank, carryBuilds, finalPiece, itemsMatchJobs, LEVEL_SLOTS_START, meleeCarryCover, openingItem, PICTURE_WHAT, practiceUnits, tankBuild, traitTrio } from "./example-boards";
import { slamFromCarry } from "./slam-or-wait";

/**
 * Every place the site draws an example board, with what it needs from one
 * (lib/boards/examples `pickExample`: the first general board, most popular
 * first, that meets the need). The test over the saved data
 * (tests/example-boards.test.ts) walks this list, so a per-patch refresh that
 * leaves a picture without a board fails there with the need in words.
 * Needs that read items take the set's item parts.
 */
export type ExampleUse =
  | "game-screen"
  | "board-stages"
  | "level-slots"
  | "trait-tracker"
  | "positioning"
  | "melee-carry"
  | "fight-review"
  | "item-handout"
  | "item-combine"
  | "slam-or-wait"
  | "team-strength"
  | "opening-check"
  | "spend-or-save"
  | "practice";

export function exampleNeeds(components: readonly ItemView[]): Record<ExampleUse, ExampleNeed> {
  return {
    "game-screen": GAME_SCREEN_NEED,
    "board-stages": {
      says: "a board whose stage walk swaps 2 or more early units out, whose final board has a unit costing at least 2 more than the cheapest early unit, whose early item holder is not the carry (so the items move), and with a front-line unit at each of its three steps",
      test: boardStagesNeed,
    },
    "level-slots": {
      says: `a final board of level 8 or more, so most levels show a change, whose stage walk fills level ${LEVEL_SLOTS_START} (the level the picture opens at)`,
      test: (b) => b.final.level >= 8 && stepAt(b, LEVEL_SLOTS_START).length === LEVEL_SLOTS_START,
    },
    "trait-tracker": { says: "a trait that switches on at 2 with 3 or more units on the final board", test: (b) => traitTrio(b) !== null },
    positioning: { says: "a ranged carry in the back two rows and the tank in the front two, by the spaces our positioning rules give them", test: carryBehindTank },
    "melee-carry": { says: "a melee carry with the main tank on a space touching it, by the spaces our positioning rules give them", test: (b) => meleeCarryCover(b) !== null },
    "fight-review": { says: "a ranged carry in the back two rows and the tank in the front two, by the spaces our positioning rules give them", test: carryBehindTank },
    "item-handout": { says: "the carry's saved items all damage items that suit it, the tank's all defensive", test: itemsMatchJobs },
    "item-combine": { says: "a carry holding items made from two pictured parts", test: (b) => carryBuilds(b, components).length >= 2 },
    "slam-or-wait": {
      says: "a carry item on its saved build that shares a part with a weaker item on its recommended list",
      test: (b) => {
        const carry = finalPiece(b, b.carryId);
        return Boolean(carry && slamFromCarry(carry.items, carry.unit.recommendedItems ?? [], components));
      },
    },
    "team-strength": { says: "a tank with a saved build", test: (b) => (tankBuild(b)?.items.length ?? 0) > 0 },
    "opening-check": { says: "an early item holder holding an item made from two parts", test: (b) => openingItem(b) !== null && b.early.pieces.length >= 3 },
    "spend-or-save": {
      says: "three units costing 1 or 2 and one costing 3 or more",
      test: (b) => b.final.pieces.concat(b.early.pieces).filter((p) => p.unit.cost <= 2).length >= 3 && b.final.pieces.some((p) => p.unit.cost >= 3),
    },
    practice: {
      says: "an early board with a ranged item holder in the back row (holding an item made from two parts), a melee unit in the front row, another 1-cost unit and one more",
      test: (b) => practiceUnits(b, components) !== null,
    },
  };
}

/** The board-stages picture's need: a board whose plan visibly transitions (see its `says`). */
export function boardStagesNeed(b: ExampleBoard): boolean {
  if (!b.walk || !b.holderId || b.holderId === b.carryId) return false;
  const earlyIds = new Set(b.early.pieces.map((p) => p.unit.id));
  const swappedOut = new Set(b.walk.leaves.filter((l) => earlyIds.has(l.id)).map((l) => l.id));
  const cheapestEarly = Math.min(...b.early.pieces.map((p) => p.unit.cost));
  const dearestFinal = Math.max(...b.final.pieces.map((p) => p.unit.cost));
  const frontLine = (pieces: ExampleBoard["final"]["pieces"]) => pieces.some((p) => !p.unit.ranged);
  return (
    swappedOut.size >= 2 &&
    dearestFinal >= cheapestEarly + 2 &&
    [b.early.pieces, b.transition.pieces, b.final.pieces].every(frontLine) &&
    b.transition.pieces.some((p) => !earlyIds.has(p.unit.id))
  );
}

/** The example board for each use (null when none qualifies; the test fails then). */
export function pickExamples(boards: readonly ExampleBoard[], components: readonly ItemView[]): Record<ExampleUse, ExampleBoard | null> {
  const needs = exampleNeeds(components);
  return Object.fromEntries((Object.keys(needs) as ExampleUse[]).map((use) => [use, pickExample(boards, needs[use])])) as Record<ExampleUse, ExampleBoard | null>;
}

/**
 * Each picture's states: the good end ("saved": the saved board or part of it
 * as saved; "subset": an earlier step of it, ./example-steps) and the states
 * that are deliberately not a good board ("mistake" or "before": the teaching
 * point), each with how the picture says so (its label, or its caption).
 * tests/example-boards.test.ts checks every use has a good end and every
 * other state says what it is.
 */
export type ExampleState = { state: string; kind: "saved" | "subset" | "mistake" | "before"; shownAs?: string };

export const EXAMPLE_STATES: Record<ExampleUse, ExampleState[]> = {
  "game-screen": [{ state: "the board at its mid step, as its stage walk has it at that round, with bench, items and shop that agree with it", kind: "subset" }],
  "board-stages": [
    { state: "early: the guide's early board", kind: "subset" },
    { state: "mid: the board at the end of the stage where its walk swaps early units out, swaps done", kind: "subset" },
    { state: "late: the final board", kind: "saved" },
  ],
  "level-slots": [{ state: "the board at each level, as its stage walk has it while it holds that level; final once the walk has added every unit", kind: "subset" }],
  "trait-tracker": [
    { state: "three final units sharing a trait", kind: "saved" },
    { state: "two of four spaces filled at the start", kind: "before", shownAs: "caption: Board: 2 of 4 spaces" },
  ],
  positioning: [
    { state: "tank and carry on the spaces our positioning rules give them (the answer)", kind: "saved" },
    { state: "tank and carry swapped at the start", kind: "mistake", shownAs: PICTURE_WHAT.swapped },
  ],
  "melee-carry": [{ state: "the final board, the melee carry and the tank beside it outlined", kind: "saved" }],
  "fight-review": [
    { state: "the final board on the spaces our positioning rules give it", kind: "saved" },
    { state: "a lost fight: fallen units grayed", kind: "mistake", shownAs: PICTURE_WHAT.lostFight },
  ],
  "item-handout": [
    { state: "the carry's and tank's saved items, handed out as saved (the answer)", kind: "saved" },
    { state: "items on the bench, not yet handed out, can be spread wrongly", kind: "before", shownAs: "caption: verdict for each hand-out" },
  ],
  "item-combine": [{ state: "the carry's saved items, one at a time", kind: "saved" }],
  "slam-or-wait": [
    { state: "the waited item on the carry's saved build", kind: "saved" },
    { state: "the slammed item, weaker on its recommended list", kind: "before", shownAs: "caption: waiting would make an item that suits your carry a little better" },
  ],
  "team-strength": [
    { state: "the tank's saved build", kind: "saved" },
    { state: "item slots with example numbers", kind: "before", shownAs: "note: Example numbers, not the game's" },
  ],
  "opening-check": [
    { state: "the guide's early board, the holder's item", kind: "subset" },
    { state: "made-up switches for stars and the item", kind: "before", shownAs: "note: made-up switches" },
  ],
  "spend-or-save": [
    { state: "the board's units on the bench", kind: "subset" },
    { state: "a made-up moment", kind: "before", shownAs: PICTURE_WHAT.madeUpMoment },
  ],
  practice: [
    { state: "early units on their early spaces, parts of the board's items", kind: "subset" },
    { state: "positioning task: melee behind and ranged in front", kind: "mistake", shownAs: "task: Move it to the front row" },
  ],
};

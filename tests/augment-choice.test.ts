import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import rules from "@/data/rules.json";
import {
  GENERIC_VIEW,
  SLOTS,
  augmentRoundList,
  cardAt,
  fitInput,
  fitOf,
  streakWords,
  validateAugmentExamples,
  type AugmentExamplesFile,
  type ExampleSituation,
  type ExamplesCatalogue,
} from "@/lib/lessons/augment-choice";
import { augmentChoiceView, lessonAugmentView, loadAugmentExamples } from "@/lib/lessons/augment-examples";
import { fightsBefore } from "@/lib/game/player-damage";
import { currentSetNumber, getSetLookup } from "@/lib/sets";

/** A made-up set: augments, units and traits with no real names. */
const AUGMENTS: Record<string, { name: string; tier: "silver" | "gold" | "prismatic"; text: string; placeholderIcon?: boolean; rounds?: string[] | null }> = {
  cash: { name: "Cash", tier: "gold", text: "Gain 20 gold." },
  rolls: { name: "Rolls", tier: "gold", text: "Gain 6 free shop rerolls." },
  punch: { name: "Punch", tier: "gold", text: "Your team gains 10% Attack Damage." },
  parts: { name: "Parts", tier: "gold", text: "Gain 2 random components." },
  sparks: { name: "Sparks", tier: "gold", text: "Spark units gain 20% Attack Speed. Gain a Bolt and a Flash.", placeholderIcon: true },
  mist: { name: "Mist", tier: "gold", text: "Mist units gain 300 Health.", placeholderIcon: true },
  badge: { name: "Badge", tier: "gold", text: "Gain a random Emblem." },
  shiny: { name: "Shiny", tier: "prismatic", text: "Gain 40 gold." },
  banned: { name: "Banned", tier: "gold", text: "Your team gains 2% Damage Amp." },
  blank: { name: "Blank", tier: "gold", text: "Gain 5 gold.", placeholderIcon: true },
  early: { name: "Early", tier: "gold", text: "Gain 8 gold.", rounds: ["2-1"] },
  unknown: { name: "Unknown", tier: "gold", text: "Gain 9 gold.", rounds: null },
};
const ALL_ROUNDS = ["2-1", "3-2", "4-2"];
const UNITS: Record<string, string[]> = { A: ["spark"], B: ["spark"], C: ["spark", "mist"], D: ["mist"], E: [] };
const TRAITS: Record<string, { name: string; breakpoints: number[] }> = { spark: { name: "Spark", breakpoints: [3, 5] }, mist: { name: "Mist", breakpoints: [2, 4] } };

const cat: ExamplesCatalogue = {
  augment: (id) => (AUGMENTS[id] ? { placeholderIcon: false, rounds: ALL_ROUNDS, ...AUGMENTS[id] } : null),
  unit: (id) => (UNITS[id] ? { traits: UNITS[id] } : null),
  trait: (id) => TRAITS[id] ?? null,
  traitNames: ["Spark", "Mist"],
  unitNames: ["Bolt", "Flash"],
  itemNames: ["Belt"],
  boardUnits: (id) => (id === "board1" ? new Set(Object.keys(UNITS)) : null),
  boardStyle: (id) => (id === "board1" ? { kind: "reroll" } : null),
};

/** A moment; `committed` (the trait rule's mark) is dropped when `over` picks another rule and does not set it. */
const situation = (over: Partial<ExampleSituation> = {}): ExampleSituation => {
  const s = situationWith(over);
  if (s.rule !== "trait" && !("committed" in over)) delete s.committed;
  return s;
};
const situationWith = (over: Partial<ExampleSituation>): ExampleSituation => ({
  id: "trait",
  label: "Strong trait",
  rule: "trait",
  tier: "gold",
  round: "3-2",
  health: 80,
  gold: 20,
  level: 5,
  streak: 2,
  from: "board1",
  trait: "spark",
  committed: true,
  board: ["A", "B", "C", "D"],
  bench: ["E", "E"],
  offers: {
    economy: [{ id: "cash", why: "Fine." }, { id: "rolls", why: "Fine." }],
    fight: [{ id: "punch", why: "Fine." }, { id: "parts", why: "Fine." }],
    plan: [{ id: "sparks", why: "Best." }, { id: "badge", why: "Pass." }],
  },
  ...over,
});
const file = (situations: ExampleSituation[] = [situation()], augments: AugmentExamplesFile["augments"] = {}): AugmentExamplesFile => ({
  checkedOn: "2026-01-01",
  augments: {
    cash: { kind: "economy", pays: "gold", short: "Gain 20 gold." },
    rolls: { kind: "economy", pays: "rerolls", short: "6 free rerolls." },
    punch: { kind: "combat", short: "+10% Attack Damage." },
    parts: { kind: "item", short: "2 random parts." },
    sparks: { kind: "trait", trait: "spark", short: "Spark units attack 20% faster." },
    badge: { kind: "direction", short: "A random emblem." },
    ...augments,
  },
  situations,
});
const check = (f: AugmentExamplesFile) => validateAugmentExamples(f, cat, rules);

describe("augment fit rules", () => {
  it("follow the lesson: fight when low, economy when early or ahead, the trait you play, rerolls for pairs, a direction with no plan", () => {
    expect(fitOf("low", { kind: "combat" })).toBe("best");
    expect(fitOf("low", { kind: "item" })).toBe("best");
    expect(fitOf("low", { kind: "economy", pays: "gold" })).toBe("poor");
    expect(fitOf("low", { kind: "direction" })).toBe("poor");
    expect(fitOf("early", { kind: "economy", pays: "gold" })).toBe("best");
    expect(fitOf("ahead", { kind: "economy", pays: "xp" })).toBe("best");
    expect(fitOf("ahead", { kind: "combat" })).toBe("okay");
    expect(fitOf("trait", { kind: "trait", playsTrait: true, committed: true })).toBe("best");
    expect(fitOf("trait", { kind: "trait", playsTrait: false })).toBe("poor");
    expect(fitOf("pairs", { kind: "economy", pays: "rerolls" })).toBe("best");
    expect(fitOf("pairs", { kind: "economy", pays: "gold" })).toBe("okay");
    expect(fitOf("no-plan", { kind: "direction" })).toBe("best");
    expect(fitOf("no-plan", { kind: "combat" })).toBe("okay");
  });

  it("rates a trait card best only for the trait the final board is built around, not for one that is merely on", () => {
    // Committed to the trait: its card wins.
    expect(fitOf("trait", { kind: "trait", playsTrait: true, committed: true })).toBe("best");
    expect(fitOf("trait", { kind: "trait", playsTrait: true })).toBe("okay");
    // A strong trait board kept for now, before a planned move: economy pays for the move; the trait card helps only for now.
    expect(fitOf("temporary", { kind: "economy", pays: "xp" })).toBe("best");
    expect(fitOf("temporary", { kind: "trait", playsTrait: true })).toBe("okay");
    expect(fitOf("temporary", { kind: "combat" })).toBe("okay");
    // Undecided: a card that helps whichever board you end with.
    expect(fitOf("flexible", { kind: "item" })).toBe("best");
    expect(fitOf("flexible", { kind: "combat" })).toBe("best");
    expect(fitOf("flexible", { kind: "trait", playsTrait: true })).toBe("okay");
    expect(fitOf("flexible", { kind: "economy", pays: "gold" })).toBe("okay");
    for (const rule of ["temporary", "flexible"] as const) expect(fitOf(rule, { kind: "trait", playsTrait: false, startsTrait: true })).toBe("poor");
  });

  it("never rates an emblem card poor by itself: only low health, the moment's stated reason, does", () => {
    for (const rule of ["early", "ahead", "trait", "temporary", "flexible", "pairs", "late-nine", "late-fight", "late-items"] as const) expect(fitOf(rule, { kind: "direction" })).toBe("okay");
    expect(fitOf("low", { kind: "direction" })).toBe("poor");
  });

  it("at the last augment round the team plan decides: economy for level 9, combat for a reroll or level 8 board, items when key items are missing", () => {
    expect(fitOf("late-nine", { kind: "economy", pays: "gold" })).toBe("best");
    expect(fitOf("late-nine", { kind: "combat" })).toBe("okay");
    expect(fitOf("late-fight", { kind: "combat" })).toBe("best");
    expect(fitOf("late-fight", { kind: "item" })).toBe("okay");
    expect(fitOf("late-fight", { kind: "economy", pays: "xp" })).toBe("okay");
    expect(fitOf("late-items", { kind: "item" })).toBe("best");
    expect(fitOf("late-items", { kind: "combat" })).toBe("okay");
    for (const rule of ["late-nine", "late-fight", "late-items"] as const) {
      expect(fitOf(rule, { kind: "direction" })).toBe("okay");
      expect(fitOf(rule, { kind: "trait", playsTrait: true })).toBe("okay");
      expect(fitOf(rule, { kind: "trait", playsTrait: false })).toBe("poor");
    }
  });

  it("a trait card for a trait you do not play is okay only while the board is open and your units with the card's own can switch it on", () => {
    for (const rule of ["early", "no-plan"] as const) {
      expect(fitOf(rule, { kind: "trait", playsTrait: false, startsTrait: true })).toBe("okay");
      expect(fitOf(rule, { kind: "trait", playsTrait: false, startsTrait: false })).toBe("poor");
    }
    for (const rule of ["ahead", "low", "trait", "pairs", "late-nine"] as const) expect(fitOf(rule, { kind: "trait", playsTrait: false, startsTrait: true })).toBe("poor");
  });

  it("works out the trait facts from the board, the bench and the units the card gives", () => {
    const steps = (id: string) => TRAITS[id]?.breakpoints ?? [];
    const traits = (id: string) => UNITS[id] ?? [];
    const card = { kind: "trait" as const, trait: "spark" };
    expect(fitInput(card, { board: ["A", "B", "C"], bench: [] }, traits, steps)).toMatchObject({ playsTrait: true, startsTrait: true });
    expect(fitInput(card, { board: ["A", "D"], bench: ["B"] }, traits, steps)).toMatchObject({ playsTrait: false, startsTrait: false });
    expect(fitInput({ ...card, gives: ["C"] }, { board: ["A", "D"], bench: ["B"] }, traits, steps)).toMatchObject({ playsTrait: false, startsTrait: true });
    expect(fitInput({ kind: "economy", pays: "gold" }, { board: ["A"], bench: [] }, traits, steps)).toEqual({ kind: "economy", pays: "gold" });
    // Committed only when the moment marks the card's own trait.
    expect(fitInput(card, { board: ["A", "B", "C"], bench: [], trait: "spark", committed: true }, traits, steps)).toMatchObject({ committed: true });
    expect(fitInput(card, { board: ["A", "B", "C"], bench: [], trait: "spark" }, traits, steps)).toMatchObject({ committed: false });
    expect(fitInput(card, { board: ["A", "B", "C"], bench: [], trait: "mist", committed: true }, traits, steps)).toMatchObject({ committed: false });
  });

  it("counts the player fights before a round from the rules", () => {
    expect(fightsBefore("2-1", rules)).toEqual([]);
    expect(fightsBefore("3-2", rules)).toHaveLength(6);
    expect(fightsBefore("4-2", rules)).toHaveLength(11);
  });

  it("reads the augment rounds and words a streak", () => {
    expect(augmentRoundList(rules.augmentRounds).length).toBeGreaterThanOrEqual(1);
    expect(augmentRoundList("2-1, 3-2 and 4-2")).toEqual(["2-1", "3-2", "4-2"]);
    expect(streakWords(3)).toBe("3 wins in a row");
    expect(streakWords(-1)).toBe("1 loss in a row");
    expect(streakWords(0)).toBe("No streak");
  });
});

describe("generic augment picture (a set without examples)", () => {
  it("each situation has one best card, a reroll keeps the kind, and an off-plan trait card never fits", () => {
    for (const s of GENERIC_VIEW.situations) {
      const firsts = SLOTS.map((slot) => cardAt(s.offers[slot], 0));
      expect(firsts.filter((c) => c.fit === "best")).toHaveLength(1);
      expect(cardAt(s.offers.plan, 1).fit).toBe("poor");
      for (const slot of SLOTS) {
        expect(cardAt(s.offers[slot], 1).kind).toBe(cardAt(s.offers[slot], 0).kind);
        expect(cardAt(s.offers[slot], 2).id).toBe(cardAt(s.offers[slot], 0).id);
      }
    }
  });
});

describe("augment-examples.json checks", () => {

  it("checks the units a trait card gives: in the set data, named in its game text, trait cards only", () => {
    const named: ExamplesCatalogue = { ...cat, unit: (id) => (UNITS[id] ? { traits: UNITS[id], name: id === "A" ? "Bolt" : id === "B" ? "Flash" : id } : null) };
    const withGives = (gives: string[], kind: "trait" | "economy" = "trait") =>
      validateAugmentExamples(file([situation()], kind === "trait" ? { sparks: { kind: "trait", trait: "spark", gives, short: "Spark units attack 20% faster." } } : { cash: { kind: "economy", pays: "gold", gives, short: "Gain 20 gold." } }), named, rules);
    expect(withGives(["A", "B"])).toEqual([]);
    expect(withGives(["Z"])).toEqual(expect.arrayContaining([expect.stringMatching(/gives Z, which is not in the set data/)]));
    expect(withGives(["C"])).toEqual(expect.arrayContaining([expect.stringMatching(/gives C, which its game text does not name/)]));
    expect(withGives(["A"], "economy")).toEqual(expect.arrayContaining([expect.stringMatching(/gives is for trait cards only/)]));
  });
  it("accepts a good file", () => {
    expect(check(file())).toEqual([]);
  });

  it("rejects an augment that is not in the set data, a placeholder icon outside trait cards, and one on the avoid list", () => {
    const s = situation();
    expect(check(file([{ ...s, offers: { ...s.offers, plan: [...s.offers.plan, { id: "ghost", why: "?" }] } }], { ghost: { kind: "direction", short: "?" } }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/ghost: is not in the set data/)]),
    );
    expect(check(file([{ ...s, offers: { ...s.offers, economy: [...s.offers.economy, { id: "blank", why: "?" }] } }], { blank: { kind: "economy", pays: "gold", short: "5 gold." } }))).toEqual([
      expect.stringMatching(/blank: has no real icon/),
    ]);
    const avoided = { ...file([{ ...s, offers: { ...s.offers, fight: [...s.offers.fight, { id: "banned", why: "?" }] } }], { banned: { kind: "combat", short: "Damage Amp." } }), avoid: ["banned"] };
    expect(check(avoided)).toEqual([expect.stringMatching(/banned: is on the file's avoid list/)]);
  });

  it("rejects an offer whose cards are not all one tier", () => {
    const s = situation();
    expect(check(file([{ ...s, offers: { ...s.offers, economy: [{ id: "shiny", why: "?" }] } }], { shiny: { kind: "economy", pays: "gold", short: "40 gold." } }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/shiny is prismatic, not gold/)]),
    );
  });

  it("rejects a card that can't appear at the moment's round, and one whose rounds are unknown, in the offers and the quiz", () => {
    const s = situation();
    const withEconomy = (id: string, quiz = false) =>
      check(
        file(
          [
            {
              ...s,
              offers: { ...s.offers, economy: [{ id, why: "?" }] },
              ...(quiz ? { quiz: { offer: [id, "punch", "sparks"] as [string, string, string], best: "sparks", situation: "It's 3-2.", objective: "trait" as const, notes: { [id]: "x", punch: "y" }, takeaway: "z" } } : {}),
            },
          ],
          { [id]: { kind: "economy", pays: "gold", short: "Some gold." } },
        ),
      ).join("\n");
    expect(withEconomy("early")).toMatch(/early can't appear at 3-2 \(only 2-1\)/);
    expect(withEconomy("early", true)).toMatch(/quiz card early can't appear at 3-2/);
    expect(withEconomy("unknown")).toMatch(/unknown has no augment rounds in the set data/);
    // At its own round the same card is fine (the file's other economy cards drop out of every offer, so they are unused).
    const atTwoOne = check(file([situation({ id: "e", rule: "early", round: "2-1", health: 100, streak: 0, trait: undefined, committed: undefined, offers: { ...s.offers, economy: [{ id: "early", why: "?" }] } })], { early: { kind: "economy", pays: "gold", short: "Some gold." } }));
    expect(atTwoOne.filter((p) => !/is in no situation/.test(p))).toEqual([]);
  });

  it("needs the trait rule's trait marked as the final board's, and checks the temporary and flexible boards", () => {
    expect(check(file([situation({ committed: undefined })])).join("\n")).toMatch(/the trait rule needs the trait marked committed/);
    // A strong trait board kept for now: economy is the one best fit; it needs health to spare and the trait on.
    const temporary = situation({ id: "t", rule: "temporary", health: 70 });
    expect(check(file([temporary]))).toEqual([]);
    expect(check(file([{ ...temporary, health: 50 }])).join("\n")).toMatch(/temporary means at least 60 health/);
    expect(check(file([{ ...temporary, board: ["A", "B", "D", "E"] }])).join("\n")).toMatch(/does not play spark/);
    expect(check(file([{ ...temporary, committed: true }])).join("\n")).toMatch(/committed goes only with the trait rule/);
    // Undecided: the fight card is the one best fit.
    expect(check(file([situation({ id: "f", rule: "flexible" })]))).toEqual([]);
  });

  it("rejects an offer without exactly one best card", () => {
    const s = situation();
    // The trait card swapped for the direction card: nothing fits best.
    expect(check(file([{ ...s, offers: { ...s.offers, plan: [{ id: "badge", why: "?" }, { id: "sparks", why: "?" }] } }]))).toEqual([expect.stringMatching(/0 best fits/)]);
    // The same cards at low health: the combat card is the one best fit.
    // No one can be down to 40 by 3-2, so low there means near the lowest the round allows.
    const low = situation({ id: "low", rule: "low", round: "3-2", health: 56, streak: -4, trait: undefined });
    expect(check(file([low]))).toEqual([]);
  });

  it("keys the last augment round on the team plan, checked against the saved board's play style", () => {
    const late = (over: Partial<ExampleSituation>) => situation({ id: "late", rule: "late-fight", round: "4-2", health: 50, streak: 0, trait: undefined, ...over });
    const s = situation();
    // A reroll board at 4-2: the combat card is the one best fit.
    expect(check(file([late({})]))).toEqual([]);
    // Missing key items, whatever the board: the item card leads the fight slot.
    expect(check(file([late({ rule: "late-items", offers: { ...s.offers, fight: [{ id: "parts", why: "?" }, { id: "punch", why: "?" }] } })]))).toEqual([]);
    // Level 9 wants a board that levels to 9 and health to spare.
    const nine = late({ rule: "late-nine", health: 70 });
    expect(check(file([nine])).join("\n")).toMatch(/late-nine needs a board that levels to 9/);
    const levelsTo = (level: number) => ({ ...cat, boardStyle: () => ({ kind: "fast-level", level }) });
    expect(validateAugmentExamples(file([nine]), levelsTo(9), rules)).toEqual([]);
    expect(validateAugmentExamples(file([late({ rule: "late-nine", health: 50 })]), levelsTo(9), rules).join("\n")).toMatch(/late-nine means at least 60 health/);
    expect(validateAugmentExamples(file([late({})]), levelsTo(9), rules).join("\n")).toMatch(/late-fight needs a reroll or level 8 board/);
    expect(validateAugmentExamples(file([late({})]), levelsTo(8), rules)).toEqual([]);
    // The early rules stop before the last round, and the late ones start there.
    expect(check(file([situation({ round: "4-2", streak: 0 })])).join("\n")).toMatch(/at 4-2 the team plan decides/);
    expect(check(file([late({ round: "3-2" })])).join("\n")).toMatch(/late-fight is for the last augment round, 4-2/);
  });

  it("a quiz-only moment needs a quiz block", () => {
    const quiz = {
      offer: ["cash", "punch", "sparks"] as [string, string, string],
      best: "sparks",
      situation: "It's 3-2, and three of your units are Spark.",
      objective: "trait" as const,
      notes: { cash: "Later.", punch: "Less." },
      takeaway: "Boost the trait you play.",
    };
    expect(check(file([situation({ quiz, quizOnly: true })]))).toEqual([]);
    expect(check(file([situation({ quizOnly: true })])).join("\n")).toMatch(/quiz-only moment needs a quiz block/);
  });

  it("checks a quiz block: one card per slot, exactly one best fit and it is `best`, notes, a short situation, a pictured board from the moment", () => {
    const quiz = {
      offer: ["cash", "punch", "sparks"] as [string, string, string],
      best: "sparks",
      situation: "It's 3-2, and three of your units are Spark.",
      objective: "trait" as const,
      notes: { cash: "Later.", punch: "Less." },
      takeaway: "Boost the trait you play.",
    };
    expect(check(file([situation({ quiz })]))).toEqual([]);
    expect(check(file([situation({ quiz: { ...quiz, question: "Which card fits?", board: { units: ["A", "B", "C"], marked: ["C"], traits: ["spark"] } } })]))).toEqual([]);
    // A best that the lesson's rules do not rate best.
    expect(check(file([situation({ quiz: { ...quiz, best: "punch", notes: { cash: "x", sparks: "y" } } })])).join("\n")).toMatch(/best fits by the lesson's rules are sparks, not exactly punch/);
    // Two cards of one slot, a missing note.
    expect(check(file([situation({ quiz: { ...quiz, offer: ["cash", "rolls", "sparks"], notes: { cash: "x", rolls: "y" } } })])).join("\n")).toMatch(/one card from each slot/);
    expect(check(file([situation({ quiz: { ...quiz, notes: { cash: "Later." } } })])).join("\n")).toMatch(/punch has no note/);
    // A situation of three sentences, none at all, a question that asks nothing, an unknown objective.
    expect(check(file([situation({ quiz: { ...quiz, situation: "It's 3-2. You have Spark. Pick one." } })])).join("\n")).toMatch(/situation is longer than 2 sentences/);
    expect(check(file([situation({ quiz: { ...quiz, situation: " " } })])).join("\n")).toMatch(/has no situation/);
    expect(check(file([situation({ quiz: { ...quiz, question: "Pick one." } })])).join("\n")).toMatch(/must be a question/);
    expect(check(file([situation({ quiz: { ...quiz, objective: "luck" as never } })])).join("\n")).toMatch(/objective "luck" is unknown/);
    // A pictured board: units from the moment's board, marks among them, traits the board plays.
    const pictured = check(file([situation({ quiz: { ...quiz, board: { units: ["A", "E"], marked: ["B"], traits: ["mist"] } } })])).join("\n");
    expect(pictured).toMatch(/quiz board unit E is not on the moment's board/);
    expect(pictured).toMatch(/marked unit B is not on the quiz board/);
    expect(pictured).not.toMatch(/trait mist/);
    expect(check(file([situation({ board: ["A", "B", "C"], quiz: { ...quiz, board: { units: ["A"], traits: ["mist"] } } })])).join("\n")).toMatch(/quiz board trait mist is not one the board plays/);
  });

  it("rejects a kind label its text contradicts", () => {
    expect(check(file(undefined, { punch: { kind: "economy", pays: "gold", short: "+10% Attack Damage." } }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/punch: labelled economy, but its text has no economy words/), expect.stringMatching(/punch is a economy card in the fight slot/)]),
    );
    expect(check(file(undefined, { parts: { kind: "combat", short: "2 random parts." } }))).toEqual([expect.stringMatching(/parts: labelled combat/)]);
    expect(check(file(undefined, { cash: { kind: "economy", pays: "rerolls", short: "Gain 20 gold." } }))).toEqual([expect.stringMatching(/cash: pays rerolls/)]);
    expect(check(file(undefined, { sparks: { kind: "trait", trait: "mist", short: "Spark units attack 20% faster." } }))).toEqual(
      expect.arrayContaining([expect.stringMatching(/labelled a Mist augment/)]),
    );
    expect(check(file(undefined, { cash: { kind: "economy", pays: "gold", short: "Gain 25 gold." } }))).toEqual([expect.stringMatching(/short text says 25/)]);
  });

  it("rejects facts that disagree with the rules", () => {
    const bad = (over: Partial<ExampleSituation>) => check(file([situation(over)]));
    expect(bad({ round: "3-3" })).toEqual(expect.arrayContaining([expect.stringMatching(/3-3 is not an augment round/), expect.stringMatching(/cash can't appear at 3-3/)]));
    expect(bad({ health: 120 })).toEqual([expect.stringMatching(/health 120/)]);
    expect(bad({ streak: 7 })).toEqual([expect.stringMatching(/streak of 7 is longer than the 6 player fights/)]);
    expect(bad({ round: "2-1", streak: 1, health: 100 })).toEqual([expect.stringMatching(/streak of 1 is longer than the 0 player fights/)]);
    expect(bad({ round: "2-1", streak: 0, health: 90 })).toEqual([expect.stringMatching(/health 90 at 2-1 is lower than the damage rules allow/)]);
    expect(bad({ streak: -3, health: 95 })).toEqual([expect.stringMatching(/health 95 at 3-2 is higher than 3 lost fights allow/)]);
    expect(bad({ level: 3 })).toEqual([expect.stringMatching(/4 units on the board does not fit level 3/)]);
    // A unit that takes two team spaces counts twice against the level.
    const wide: ExamplesCatalogue = { ...cat, unit: (id) => (UNITS[id] ? { traits: UNITS[id], ...(id === "D" ? { slots: 2 } : {}) } : null) };
    expect(validateAugmentExamples(file([situation({ level: 4 })]), wide, rules)).toEqual([expect.stringMatching(/4 units on the board \(5 team spaces\) does not fit level 4/)]);
    expect(validateAugmentExamples(file([situation({ level: 5 })]), wide, rules)).toEqual([]);
    expect(bad({ bench: ["E", "E", "E"] })).toEqual([expect.stringMatching(/3 copies of E/)]);
    expect(bad({ board: ["A", "B", "C", "D", "Z"], level: 6 })).toEqual(expect.arrayContaining([expect.stringMatching(/unit Z is not in the set data/)]));
    expect(bad({ from: "board9" })).toEqual([expect.stringMatching(/board9 is not a saved board/)]);
  });

  it("rejects facts that do not show the situation's rule", () => {
    const bad = (over: Partial<ExampleSituation>) => check(file([situation(over)]));
    expect(bad({ board: ["A", "B", "D", "E"] })).toEqual(expect.arrayContaining([expect.stringMatching(/does not play spark/)]));
    expect(bad({ rule: "low", trait: undefined })).toEqual(expect.arrayContaining([expect.stringMatching(/low health means/)]));
    expect(bad({ rule: "pairs", trait: undefined })).toEqual(expect.arrayContaining([expect.stringMatching(/2 or more pairs/)]));
    expect(bad({ rule: "no-plan", trait: undefined })).toEqual(expect.arrayContaining([expect.stringMatching(/no plan means no trait switched on/)]));
  });
});

describe("the saved augment examples for the current set", () => {
  const setNumber = currentSetNumber();
  const saved = existsSync(path.join(process.cwd(), "data", "sets", String(setNumber), "augment-examples.json"));
  const lookup = getSetLookup(setNumber);

  it("resolve against the set data, the saved boards and the rules", () => {
    if (!saved || !lookup) return;
    expect(loadAugmentExamples(setNumber, lookup).problems).toEqual([]);
  });

  it("cover every rule the lesson names, at the augment rounds, with real cards", () => {
    if (!saved || !lookup) return;
    const view = augmentChoiceView(setNumber, lookup)!;
    expect(view.real).toBe(true);
    expect(view.situations.length).toBeGreaterThanOrEqual(4);
    expect(new Set(view.situations.map((s) => s.rule))).toEqual(new Set(["early", "low", "trait", "temporary", "flexible", "pairs", "no-plan", "late-nine", "late-fight", "late-items"]));
    // At the last augment round the team plan decides, so every moment there takes a late rule.
    const last = augmentRoundList(rules.augmentRounds).slice(-1)[0];
    for (const s of view.situations) expect(s.rule.startsWith("late-"), s.id).toBe(s.facts?.round === last);
    const rounds = augmentRoundList(rules.augmentRounds);
    for (const s of view.situations) {
      expect(rounds).toContain(s.facts?.round);
      expect(s.board.length).toBeGreaterThan(0);
      const firsts = SLOTS.map((slot) => s.offers[slot][0]);
      expect(firsts.filter((c) => c.fit === "best"), s.id).toHaveLength(1);
      expect(new Set(SLOTS.flatMap((slot) => s.offers[slot].map((c) => c.tier))).size, s.id).toBe(1);
      // The lesson picture rerolls each slot; a quiz-only moment shows only its quiz offer, and some tiers have one card of a kind at a round.
      for (const slot of SLOTS) expect(s.offers[slot].length, `${s.id} ${slot} has a reroll`).toBeGreaterThanOrEqual(s.quizOnly ? 1 : 2);
    }
  });

  it("never teach that an active trait means its card: a trait card wins only where the moment marks its trait committed, and the plan changes the answer", () => {
    if (!saved || !lookup) return;
    const { file } = loadAugmentExamples(setNumber, lookup);
    if (!file) return;
    for (const s of file.situations) {
      const best = s.quiz ? file.augments[s.quiz.best] : undefined;
      if (best?.kind === "trait") expect(s.committed === true && s.trait === best.trait, s.id).toBe(true);
    }
    // The same three cards with the same trait on: committed, kept for now, or undecided each pick a different card.
    const offered = (rule: string) => file.situations.filter((s) => s.rule === rule && s.quiz?.offer.some((id) => file.augments[id].kind === "trait" && file.augments[id].trait === s.trait));
    const twin = (s: ExampleSituation) => file.situations.find((c) => c.rule === "trait" && c.trait === s.trait && [...c.quiz!.offer].sort().join() === [...s.quiz!.offer].sort().join());
    for (const rule of ["temporary", "flexible"]) {
      const paired = offered(rule).filter((s) => twin(s));
      expect(paired.length, `a ${rule} moment with a committed twin`).toBeGreaterThan(0);
      for (const s of paired) expect(twin(s)!.quiz!.best, s.id).not.toBe(s.quiz!.best);
    }
  });

  it("the lesson picture leaves out quiz-only moments, and the quiz keeps them all", () => {
    if (!saved || !lookup) return;
    const all = augmentChoiceView(setNumber, lookup)!;
    const lesson = lessonAugmentView(setNumber, lookup)!;
    expect(lesson.situations.length).toBeGreaterThanOrEqual(4);
    expect(lesson.situations.some((s) => s.quizOnly)).toBe(false);
    expect(lesson.situations.map((s) => s.id)).toEqual(all.situations.filter((s) => !s.quizOnly).map((s) => s.id));
    expect(all.situations.some((s) => s.quizOnly)).toBe(true);
    expect(new Set(lesson.situations.map((s) => s.rule))).toEqual(new Set(["early", "low", "trait", "pairs", "no-plan", "late-nine", "late-fight", "late-items"]));
  });
});

import { describe, expect, it } from "vitest";
import { QUIZ } from "@/config/quiz";
import { listWords } from "@/lib/format";
import { damageFit, holderFit, statFit } from "@/lib/game/item-fit";
import { seededRng } from "@/lib/game/sandbox";
import {
  holdableItems,
  interestFor,
  makeCompletesTrait,
  makeCarryItem,
  makeKeepInterest,
  makePartsMake,
  makeSpendOrSave,
  makeWhoHoldsIt,
  spendableKeepingInterest,
  MAKERS,
} from "@/lib/quizzes/makers";
import { availableKinds } from "@/lib/quizzes/bank";
import { makeRun } from "@/lib/quizzes/select";
import { getQuizKit } from "@/lib/quizzes/load";
import { KIND_SUBJECT, QUIZ_SUBJECTS, sectionOf, type QuizQuestion } from "@/lib/quizzes/types";
import { MOVE_WORDS, allSituations, decide, situationKey } from "@/lib/lessons/spend-or-save";
import { currentSetNumber, getSetLookup } from "@/lib/sets";

const kit = getQuizKit()!;

function many(make: (seed: number) => QuizQuestion | null, n = 40): QuizQuestion[] {
  return Array.from({ length: n }, (_, i) => make(i + 1)).filter((q): q is QuizQuestion => q !== null);
}

function wellFormed(q: QuizQuestion) {
  const ids = q.options.map((o) => o.id);
  expect(new Set(ids).size, q.key).toBe(ids.length);
  expect(ids, q.key).toContain(q.correctOptionId);
  expect(new Set(q.options.map((o) => o.text)).size, q.key).toBe(ids.length);
  expect(q.prompt.length).toBeGreaterThan(0);
  expect(q.explanation.length).toBeGreaterThan(0);
  expect(`${q.prompt} ${q.explanation} ${q.context ?? ""}`).not.toMatch(/\bwrong\b|\bbad\b/i);
  // Teaching after the answer: notes only for the other options, each a real line; a takeaway on every question.
  for (const [id, note] of Object.entries(q.optionNotes ?? {})) {
    expect(ids, `${q.key} note for ${id}`).toContain(id);
    expect(id, q.key).not.toBe(q.correctOptionId);
    expect(note.trim().length, q.key).toBeGreaterThan(10);
    expect(note, q.key).not.toMatch(/\bwrong\b|\bbad\b|undefined|NaN/i);
  }
  expect(q.takeaway?.trim().length ?? 0, `${q.key} takeaway`).toBeGreaterThan(10);
  expect(q.takeaway ?? "", q.key).not.toMatch(/undefined|NaN/);
}

describe("quiz kit", () => {
  it("has units, traits, recipes with part pictures and the authored scenarios", () => {
    expect(kit.units.length).toBeGreaterThan(10);
    expect(kit.recipes.length).toBeGreaterThan(10);
    for (const item of kit.recipes) {
      for (const part of item.recipe!) expect(kit.components.some((c) => c.id === part.id)).toBe(true);
    }
    expect(kit.scenarios.length).toBeGreaterThanOrEqual(12);
  });

  it("every generated question kind can be made from the current set", () => {
    const kinds = availableKinds(kit);
    for (const kind of Object.keys(MAKERS)) expect(kinds, kind).toContain(kind);
    expect(Object.keys(MAKERS)).toHaveLength(20);
  });
});

describe("parts-make", () => {
  const qs = many((s) => makePartsMake(kit, seededRng(s)));

  it("shows two parts and four items, the answer being the item they make", () => {
    expect(qs.length).toBe(40);
    for (const q of qs) {
      wellFormed(q);
      expect(q.options).toHaveLength(4);
      expect(q.picture?.type).toBe("parts");
      if (q.picture?.type !== "parts") continue;
      const answer = kit.recipes.find((r) => r.id === q.correctOptionId)!;
      const want = q.picture.parts.map((p) => p.id).sort();
      expect(answer.recipe!.map((p) => p.id).sort()).toEqual(want);
      // No other option is made from the same two parts.
      for (const o of q.options.filter((o) => o.id !== q.correctOptionId)) {
        expect(o.item!.recipe!.map((p) => p.id).sort()).not.toEqual(want);
      }
    }
  });

  it("is seeded: same seed, same question", () => {
    expect(makePartsMake(kit, seededRng(5))).toEqual(makePartsMake(kit, seededRng(5)));
  });
});

describe("who-holds-it", () => {
  it("uses only items whose saved stats are all defensive or all offensive", () => {
    const items = holdableItems(kit);
    expect(items.length).toBeGreaterThanOrEqual(6);
    for (const item of items) expect(["defensive", "offensive"]).toContain(item.statKind);
    // Emblems mainly give a trait, so they are never asked as a stat item.
    for (const item of items) expect(item.category ?? "finished", item.name).toBe("finished");
  });

  const holds = many((s) => makeWhoHoldsIt(kit, seededRng(s)), 120);
  const placed = holds.filter((q) => q.correctOptionId !== "bench");
  const benched = holds.filter((q) => q.correctOptionId === "bench");
  const unitsOf = (q: QuizQuestion) => {
    if (q.picture?.type !== "holder") throw new Error("holder picture expected");
    return { item: q.picture.item, front: q.picture.board.find((p) => p.row === 0)!.unit, back: q.picture.board.find((p) => p.row === 3)!.unit };
  };

  it("defensive items go to the melee front unit, offensive ones to the ranged back unit", () => {
    expect(holds.length).toBe(120);
    for (const q of placed) {
      wellFormed(q);
      const { item, front, back } = unitsOf(q);
      expect(front.ranged).toBe(false);
      expect(back.ranged).toBe(true);
      expect(q.correctOptionId).toBe(item.statKind === "defensive" ? "front" : "back");
    }
  });

  it("holding is sometimes the answer: a component the carry's most important item needs, healthy and winning, and neither unit uses the item", () => {
    // Lesson "Build items now or later?": hold a component your carry's most important item needs when you're healthy and winning.
    expect(benched.length).toBeGreaterThan(holds.length * 0.15);
    expect(benched.length).toBeLessThan(holds.length * 0.5);
    for (const q of benched) {
      wellFormed(q);
      const { item, front, back } = unitsOf(q);
      expect(q.prompt, q.key).toMatch(/^Your health is high and you've won/);
      expect(q.prompt, q.key).toMatch(/last piece of your carry's most important item/);
      expect(item.statKind, q.key).toBe("offensive");
      for (const u of [front, back]) expect(holderFit(item, u), `${q.key} ${u.name}`).toBe("poor");
      expect(q.key).toMatch(/:bench$/);
    }
    // Healthy and winning opens placed questions too, so the phrase never marks the bench answer.
    expect(placed.some((q) => q.prompt.startsWith("Your health is high and you've won"))).toBe(true);
    // Every option shows the unit's role, so the fit can be read from the question.
    for (const q of holds) for (const o of q.options.filter((x) => x.unit)) expect(o.detail, q.key).toMatch(/^(Attack|Magic|Hybrid) \w+ · (melee|ranged)$/);
  });

  it("uses a tank in front and a back unit whose damage type suits an offensive item, so one answer is clear", () => {
    for (const q of placed) {
      const { item, front, back } = unitsOf(q);
      expect(front.role?.job, q.key).toBe("tank");
      expect(["marksman", "caster"], q.key).toContain(back.role?.job);
      if (item.statKind === "offensive") expect(damageFit(item, back), q.key).toBe("fits");
    }
  });

  it("the unit it goes on uses its stats, and the other is a poor holder, never a good one shown as wrong", () => {
    for (const q of placed) {
      const { item, front, back } = unitsOf(q);
      const [right, other] = q.correctOptionId === "front" ? [front, back] : [back, front];
      expect(holderFit(item, right), `${q.key} ${right.name}`).toBe("good");
      expect(holderFit(item, other), `${q.key} ${other.name}`).toBe("poor");
    }
  });

  it("the right unit fits by the plain rule the lessons teach, not only by a usual-items list", () => {
    for (const q of placed) {
      const { item, front, back } = unitsOf(q);
      expect(statFit(item, q.correctOptionId === "front" ? front : back), q.key).toBe("good");
    }
  });

  it("damageFit matches attack items to Attack units and ability power to Magic units", () => {
    const attack = { role: { damage: "attack" as const, job: "marksman" as const } };
    const magic = { role: { damage: "magic" as const, job: "caster" as const } };
    const hybrid = { role: { damage: "hybrid" as const, job: "fighter" as const } };
    expect(damageFit({ statWords: ["attack damage"] }, attack)).toBe("fits");
    expect(damageFit({ statWords: ["attack damage"] }, magic)).toBe("mismatch");
    expect(damageFit({ statWords: ["ability power", "mana"] }, attack)).toBe("mismatch");
    expect(damageFit({ statWords: ["ability power"] }, hybrid)).toBe("fits");
    expect(damageFit({ statWords: ["attack speed"] }, magic)).toBe("fits");
    expect(damageFit({ statWords: ["attack damage"] }, {})).toBe("unknown");
  });

  it("explains from what the holder needs for its job, never from popularity or leftover components", () => {
    const qs = [...placed, ...benched, ...many((s) => makeCarryItem(kit, seededRng(s)), 80)];
    for (const q of qs) {
      if (q.correctOptionId === "bench") expect(q.explanation, q.key).toMatch(/ is an? (Attack|Magic|Hybrid) \w+ and needs /);
      else {
        expect(q.explanation, q.key).toMatch(/ is an? (Attack|Magic|Hybrid) \w+: .*needs /);
        expect(q.explanation, q.key).toMatch(/ gives \S.* so /);
      }
      for (const text of [q.explanation, q.takeaway, ...Object.values(q.optionNotes ?? {})]) expect(text, q.key).not.toMatch(/usual|popular|most units|left over|leftover/i);
    }
  });
});

describe("completes-trait", () => {
  it("the board is one short of the trait's first step and exactly one shop unit carries it", () => {
    const qs = many((s) => makeCompletesTrait(kit, seededRng(s)));
    expect(qs.length).toBe(40);
    for (const q of qs) {
      wellFormed(q);
      expect(q.options).toHaveLength(5);
      if (q.picture?.type !== "trait") throw new Error("trait picture expected");
      const { trait, board } = q.picture;
      const has = (u: { traits: { id: string }[] }) => u.traits.some((t) => t.id === trait.id);
      expect(board.filter((p) => has(p.unit))).toHaveLength(trait.breakpoint - 1);
      expect(board).toHaveLength(trait.breakpoint - 1);
      const carriers = q.options.filter((o) => has(o.unit!));
      expect(carriers.map((o) => o.id)).toEqual([q.correctOptionId]);
      expect(board.some((p) => p.unit.id === q.correctOptionId)).toBe(false);
    }
  });
});

describe("keep-interest", () => {
  it("matches the interest rules from data/rules.json", () => {
    const r = kit.rules;
    expect(interestFor(34, r)).toBe(3);
    expect(spendableKeepingInterest(34, r)).toBe(4);
    expect(spendableKeepingInterest(r.maxInterestGold + 7, r)).toBe(7);
    expect(spendableKeepingInterest(r.interestPerGold * 2, r)).toBe(0);
    const qs = many((s) => makeKeepInterest(kit, seededRng(s)));
    for (const q of qs) {
      wellFormed(q);
      // The gold is in the words, not a tile.
      expect(q.picture).toBeUndefined();
      const gold = Number(q.key.split(":")[1]);
      // A game moment: you want to level, so how many buys of experience keep your interest?
      expect(q.prompt).toContain(`You hold ${gold} gold and your next level is due (you're on pace).`);
      const buys = Math.floor(spendableKeepingInterest(gold, r) / r.xpCost);
      expect(q.correctOptionId).toBe(`b${buys}`);
      expect(interestFor(gold - buys * r.xpCost, r)).toBe(interestFor(gold, r));
      expect(interestFor(gold - (buys + 1) * r.xpCost, r)).toBeLessThan(interestFor(gold, r));
      // Never a "spare to throw away" amount: at most the top step plus less than one more step.
      expect(gold).toBeLessThan(r.maxInterestGold + r.interestPerGold);
      expect(q.explanation).not.toMatch(/\b1 full/);
    }
  });
});

describe("spend-or-save", () => {
  const qs = many((s) => makeSpendOrSave(kit, seededRng(s)), 80);
  const byKey = new Map(allSituations().map((s) => [`spend-or-save:${situationKey(s)}`, s]));

  it("asks for the best move with the four moves, exactly one correct by the decision table", () => {
    expect(qs.length).toBe(80);
    for (const q of qs) {
      wellFormed(q);
      expect(q.subject).toBe("game-decisions");
      // The facts as tiles (the advanced scenarios' facts row), the board type and timing in one sentence, a note on each other move.
      expect(q.picture?.type, q.key).toBe("facts");
      expect(q.prompt).toMatch(/no augment round next\./);
      expect(Object.keys(q.optionNotes ?? {}).sort()).toEqual(q.options.map((o) => o.id).filter((id) => id !== q.correctOptionId).sort());
      expect(q.options.map((o) => o.text).sort()).toEqual(["Hold", "Level and roll", "Level up", "Roll"]);
      const situation = byKey.get(q.key)!;
      expect(situation, q.key).toBeDefined();
      expect(q.correctOptionId).toBe(decide(situation).move);
      expect(q.options.filter((o) => o.id === q.correctOptionId)).toHaveLength(1);
      expect(q.explanation.startsWith(MOVE_WORDS[decide(situation).move])).toBe(true);
    }
  });

  it("is stable for a seed and varies across seeds", () => {
    expect(makeSpendOrSave(kit, seededRng(5))).toEqual(makeSpendOrSave(kit, seededRng(5)));
    // Only clear-cut moments are asked (isClearCut), about a dozen; level and roll stays a wrong option (two blind solves, 2026-11-15).
    expect(new Set(qs.map((q) => q.key)).size).toBeGreaterThanOrEqual(10);
    expect(new Set(qs.map((q) => q.correctOptionId))).toEqual(new Set(["hold", "level", "roll"]));
  });

  it("the Advanced mix can include it (its lesson is Advanced), the Fundamentals mix never does", () => {
    const kinds = (mix: "mixed" | "mixed-advanced") => new Set(Array.from({ length: 30 }, (_, i) => makeRun(kit, mix, i + 1)).flat().map((q) => q.kind));
    expect(kinds("mixed-advanced").has("spend-or-save")).toBe(true);
    expect(kinds("mixed").has("spend-or-save")).toBe(false);
  });
});

describe("runs", () => {
  it("a mixed run has the configured number of different questions from several subjects", () => {
    const run = makeRun(kit, "mixed", 42);
    expect(run).toHaveLength(QUIZ.questionsPerRun);
    expect(new Set(run.map((q) => q.key)).size).toBe(run.length);
    expect(new Set(run.map((q) => q.subject)).size).toBeGreaterThan(1);
    expect(makeRun(kit, "mixed", 42)).toEqual(run);
  });

  it("a subject run only asks that subject: a full run for fundamentals, up to the pool for advanced", { timeout: 20_000 }, () => {
    const kinds = availableKinds(kit);
    for (const { id: subject, section } of QUIZ_SUBJECTS) {
      if (!kinds.some((k) => KIND_SUBJECT[k] === subject)) continue;
      // An advanced subject's pool: every distinct question its hand-picked moments allow.
      const pool = new Set(Array.from({ length: 40 }, (_, i) => makeRun(kit, subject, i + 1, 50)).flat().map((q) => q.key)).size;
      for (const seed of [1, 7, 23, 99]) {
        const run = makeRun(kit, subject, seed);
        const want = section === "fundamentals" ? QUIZ.questionsPerRun : Math.min(QUIZ.questionsPerRun, pool);
        expect(run.length, `${subject} ${seed}`).toBe(want);
        expect(run.every((q) => q.subject === subject), subject).toBe(true);
        expect(new Set(run.map((q) => q.key)).size, subject).toBe(run.length);
      }
    }
  });

  it("Mixed draws only fundamentals; All advanced only advanced, easiest first", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      expect(makeRun(kit, "mixed", seed).every((q) => sectionOf(q.subject) === "fundamentals")).toBe(true);
      const adv = makeRun(kit, "mixed-advanced", seed);
      expect(adv.length).toBeGreaterThan(0);
      expect(adv.every((q) => sectionOf(q.subject) === "advanced")).toBe(true);
      const levels = adv.map((q) => q.difficulty ?? 2);
      expect(levels, `seed ${seed}`).toEqual([...levels].sort((a, b) => a - b));
      expect(new Set(adv.map((q) => q.key)).size).toBe(adv.length);
    }
  });

  it("every subject sits in one section, and old subject ids are unchanged", () => {
    const ids = QUIZ_SUBJECTS.map((s) => s.id);
    for (const old of ["items", "traits", "positioning", "shop", "levelling", "gold", "decisions", "augments", "boards"]) expect(ids).toContain(old);
    expect(QUIZ_SUBJECTS.filter((s) => s.section === "advanced").map((s) => s.id)).toEqual(["augments", "game-decisions", "item-decisions"]);
    // Fundamentals come first, so the suggested subject is a fundamental until all of them have a letter.
    const firstAdvanced = QUIZ_SUBJECTS.findIndex((s) => s.section === "advanced");
    expect(QUIZ_SUBJECTS.slice(firstAdvanced).every((s) => s.section === "advanced")).toBe(true);
  });

  it("lists words plainly", () => {
    expect(listWords(["health"])).toBe("health");
    expect(listWords(["health", "armor"])).toBe("health and armor");
    expect(listWords(["a", "b", "c"])).toBe("a, b and c");
  });
});

describe("usual holders are never a wrong answer", () => {
  // Checked against the set's own lists (lib/sets/lookup), not the kit's copy:
  // a unit's recommended items, and each item's best holders.
  const lookup = getSetLookup(currentSetNumber())!;
  const usual = (unitId: string, itemId: string) => lookup.recommendedItems(unitId).includes(itemId) || lookup.itemUsers(itemId).includes(unitId);

  it("the kit's units carry their usual items, so the makers can see them", () => {
    for (const u of [...kit.units, ...kit.extraUnits]) {
      for (const id of lookup.recommendedItems(u.id)) expect(u.usualItems ?? [], `${u.name} ${id}`).toContain(id);
    }
  });

  it("who holds it: the wrong unit never has the item among its usual items", () => {
    const qs = many((s) => makeWhoHoldsIt(kit, seededRng(s)), 400);
    expect(qs.length).toBeGreaterThan(300);
    for (const q of qs) {
      if (q.picture?.type !== "holder") throw new Error("holder picture expected");
      const wrong = q.picture.board.find((p) => p.row === (q.correctOptionId === "front" ? 3 : 0))!.unit;
      expect(usual(wrong.id, q.picture.item.id), `${q.key} ${wrong.name}`).toBe(false);
    }
  });

  it("who holds it: a defensive item's wrong back-row unit gets nothing from it (no mana for a caster)", () => {
    for (const q of many((s) => makeWhoHoldsIt(kit, seededRng(s)), 400)) {
      if (q.picture?.type !== "holder" || q.correctOptionId !== "front") continue;
      const keys = (q.picture.item.stats ?? []).map((s) => s.key);
      expect(keys, q.key).not.toContain("ManaRegen");
    }
  });

  it("carry item: no wrong item is one of the carry's usual items", () => {
    const qs = many((s) => makeCarryItem(kit, seededRng(s)), 400);
    expect(qs.length).toBeGreaterThan(300);
    for (const q of qs) {
      const carryId = q.key.split(":")[1];
      for (const o of q.options.filter((x) => x.id !== q.correctOptionId)) expect(usual(carryId, o.id), `${q.key} ${o.text}`).toBe(false);
    }
  });
});

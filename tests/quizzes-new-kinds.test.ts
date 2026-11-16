// The newer quiz kinds (positioning, shop and upgrades, streaks, loss damage,
// augments, boards), each checked against its source data read on its own
// here, plus the answer-position spread, the lesson table and the kit edge
// cases (missing data makes a kind unavailable, never broken).
import { describe, expect, it } from "vitest";
import { QUIZ } from "@/config/quiz";
import rules from "@/data/rules.json";
import { damageFit, holderFit, itemDamageLean } from "@/lib/game/item-fit";
import { seededRng } from "@/lib/game/sandbox";
import { getLesson } from "@/lib/lessons";
import { SITUATION_GUIDE, SLOT_OF, fitInput, fitOf, sentenceCount, type AugmentExamplesFile, type Rule } from "@/lib/lessons/augment-choice";
import { JOB_PLACE } from "@/lib/lessons/role-chart";
import { streakGold } from "@/lib/lessons/streaks";
import { getQuizKit } from "@/lib/quizzes/load";
import {
  MAKERS,
  allAugmentFit,
  PLACE_OPTIONS,
  makeAugmentFit,
  makeBoardCarry,
  makeCarryItem,
  makeCommonCost,
  makeCopiesLeft,
  makeInterestCap,
  makeLossDamage,
  makeRoleStands,
  makeRoundIncome,
  makeSellBack,
  makeStreakGold,
  makeStreakSteps,
  makeWhereStands,
  makeWhoMoves,
  oddsLevels,
} from "@/lib/quizzes/makers";
import { availableKinds, offeredKinds, withPart } from "@/lib/quizzes/bank";
import { splitQuizKit } from "@/lib/quizzes/kit";
import { arrangeOptions, makeRun } from "@/lib/quizzes/select";
import { KIND_LESSON, KIND_SUBJECT, QUIZ_SUBJECTS, sectionOf, type QuizKind, type QuizKit, type QuizQuestion } from "@/lib/quizzes/types";
import { currentSetNumber, getSetLookup, loadSetFile } from "@/lib/sets";

const kit = getQuizKit()!;
/** Kinds whose options are always one full set in a natural order: costs and payouts ascending, the fixed moves, the rows front to back. */
const KEEP_ORDER = new Set<QuizKind>(["common-cost", "keep-interest", "streak-gold", "streak-steps", "level-or-roll", "spend-or-save", "where-stands"]);
const lookup = getSetLookup(currentSetNumber())!;
const KINDS = Object.keys(MAKERS) as (keyof typeof MAKERS)[];

function many(make: (seed: number) => QuizQuestion | null, n = 60): QuizQuestion[] {
  return Array.from({ length: n }, (_, i) => make(i + 1)).filter((q): q is QuizQuestion => q !== null);
}

function wellFormed(q: QuizQuestion) {
  const ids = q.options.map((o) => o.id);
  expect(new Set(ids).size, q.key).toBe(ids.length);
  expect(ids, q.key).toContain(q.correctOptionId);
  expect(new Set(q.options.map((o) => o.text)).size, q.key).toBe(ids.length);
  expect(q.options.length, q.key).toBeGreaterThanOrEqual(3);
  expect(q.subject, q.key).toBe(KIND_SUBJECT[q.kind]);
  expect(`${q.prompt} ${q.explanation} ${q.context ?? ""}`, q.key).not.toMatch(/\bwrong\b|\bbad\b|\bMMR\b|\brank/i);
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

describe("positioning: where a unit stands", () => {
  const qs = many((s) => makeWhereStands(kit, seededRng(s)), 120);

  it("tanks stand in front, marksmen and casters behind; assassins (taught only in Intermediate) are never asked", () => {
    // The Fundamentals positioning lesson's rule, written out here: row 0 is the front.
    const expected = { tank: "front", marksman: "back", caster: "back" } as const;
    expect(qs.length).toBe(120);
    const jobs = new Set<string>();
    for (const q of qs) {
      wellFormed(q);
      if (q.picture?.type !== "rows") throw new Error("rows picture expected");
      const job = q.picture.unit.role!.job as keyof typeof expected;
      jobs.add(job);
      expect(q.correctOptionId, q.key).toBe(expected[job]);
      // And JOB_PLACE agrees: every space where the job stands lies in the answer's row, and in no other option.
      const holds = (id: string) => JOB_PLACE[job].spaces.every(([jr, jc]) => PLACE_OPTIONS[id as keyof typeof PLACE_OPTIONS].spaces.some(([r, c]) => r === jr && c === jc));
      expect(q.options.filter((o) => holds(o.id)).map((o) => o.id), q.key).toEqual([q.correctOptionId]);
      // The options never hint at the answer: the same three rows, front to back, every time.
      expect(q.options.map((o) => o.id), q.key).toEqual(["front", "middle", "back"]);
      expect(`${q.explanation} ${q.takeaway}`, q.key).not.toMatch(/assassin|corner/i);
      if (job === "tank") expect(q.picture.unit.ranged).toBe(false);
      if (job === "marksman" || job === "caster") expect(q.picture.unit.ranged).toBe(true);
    }
    expect([...jobs].sort()).toEqual(["caster", "marksman", "tank"]);
  });
});

describe("positioning: which unit should move", () => {
  it("exactly one back-line unit stands in the front row, and it is the answer", () => {
    const qs = many((s) => makeWhoMoves(kit, seededRng(s)));
    expect(qs.length).toBe(60);
    for (const q of qs) {
      wellFormed(q);
      if (q.picture?.type !== "board") throw new Error("board picture expected");
      const misplaced = q.picture.board.filter((p) => {
        const job = p.unit.role!.job;
        return (job === "tank" && p.row !== 0) || ((job === "marksman" || job === "caster") && p.row === 0);
      });
      expect(misplaced.map((p) => p.unit.id), q.key).toEqual([q.correctOptionId]);
      expect(q.picture.board.map((p) => p.unit.id).sort()).toEqual(q.options.map((o) => o.id).sort());
      const stray = misplaced[0].unit;
      expect(stray.ranged).toBe(true);
    }
  });
});

describe("shop and upgrades", () => {
  const raw = loadSetFile<{ shopOdds: { levels: number[][] } }>("set-details.json");

  it("most common cost at a level matches the saved shop odds; one-cost-only levels are never asked", () => {
    const qs = many((s) => makeCommonCost(kit, seededRng(s)), 80);
    const levels = new Set<number>();
    for (const q of qs) {
      wellFormed(q);
      const level = Number(q.key.split(":")[1]);
      levels.add(level);
      const row = raw.shopOdds.levels[level - 1];
      expect(row.filter((share) => share > 0).length, q.key).toBeGreaterThanOrEqual(2);
      const best = row.indexOf(Math.max(...row)) + 1;
      expect(row.filter((share) => share === row[best - 1])).toHaveLength(1);
      expect(q.correctOptionId, q.key).toBe(`c${best}`);
      expect(q.explanation).toContain(`${Math.round(row[best - 1] * 100)}%`);
    }
    expect(levels.has(1)).toBe(false);
    expect(levels.has(2)).toBe(false);
    expect(levels.size).toBe(oddsLevels(raw.shopOdds.levels.slice(0, rules.maxLevel)).length);
  });

  it("copies still needed: three copies make a 2-star, nine a 3-star", () => {
    const qs = many((s) => makeCopiesLeft(kit, seededRng(s)), 80);
    for (const q of qs) {
      wellFormed(q);
      if (q.picture?.type !== "copies") throw new Error("copies picture expected");
      const n = Number(q.key.split(":")[1]);
      // The picture shows n copies: a 2-star counts as three.
      expect(q.picture.stars.reduce((sum, s) => sum + rules.copiesToUpgrade ** (s - 1), 0)).toBe(n);
      const target = n < rules.copiesToUpgrade ? rules.copiesToUpgrade : rules.copiesForThreeStar;
      expect(q.correctOptionId, q.key).toBe(`n${target - n}`);
      expect(q.prompt).toContain(n < rules.copiesToUpgrade ? "2-star" : "3-star");
    }
    expect(rules.copiesForThreeStar).toBe(rules.copiesToUpgrade ** 2);
  });

  it("sell values match the owner's full sell table in data/rules.json", () => {
    // "1-cost 1/3/9, 2-cost 2/5/17, ...": parsed from the _sources note, not computed.
    const note = rules._sources["upgradedSellLoss, fullSellBackCost"];
    const table = new Map<number, number[]>();
    for (const m of note.matchAll(/(\d)-cost (\d+)\/(\d+)\/(\d+)/g)) table.set(Number(m[1]), [Number(m[2]), Number(m[3]), Number(m[4])]);
    expect(table.size).toBe(5);
    const qs = many((s) => makeSellBack(kit, seededRng(s)), 200);
    expect(qs.length).toBe(200);
    const keys = new Set<string>();
    for (const q of qs) {
      wellFormed(q);
      const [, cost, stars] = q.key.split(":").map(Number);
      keys.add(q.key);
      expect(q.correctOptionId, q.key).toBe(`n${table.get(cost)![stars - 1]}`);
      expect(q.prompt).toContain(`${cost}-cost unit`);
    }
    expect(keys.size).toBe(15);
  });
});

describe("gold: streak gold", () => {
  it("pays 1 from 3 in a row, 2 from 5, 3 from 6, for wins and losses alike", () => {
    const expected = (n: number) => (n >= rules.streakStep3Length ? rules.maxStreakGold : n >= rules.streakStep2Length ? rules.streakStep2Gold : n >= rules.streakStep1Length ? rules.streakStep1Gold : 0);
    const qs = many((s) => makeStreakGold(kit, seededRng(s)), 80);
    const kinds = new Set<string>();
    for (const q of qs) {
      wellFormed(q);
      if (q.picture?.type !== "streak") throw new Error("streak picture expected");
      const [, kind, len] = q.key.split(":");
      const n = Number(len);
      kinds.add(kind);
      // The picture ends with n results of the same kind.
      const tail = q.picture.results.slice(-n);
      expect(tail.every((r) => r === kind)).toBe(true);
      expect(q.picture.results[q.picture.results.length - n - 1]).not.toBe(kind);
      expect(q.correctOptionId, q.key).toBe(`g${expected(n)}`);
      expect(expected(n)).toBe(streakGold(n));
    }
    expect([...kinds].sort()).toEqual(["loss", "win"]);
  });
});

describe("gold: income, the interest cap and broken streaks", () => {
  const interest = (g: number) => Math.min(Math.floor(g / rules.interestPerGold) * rules.interestPerStep, rules.maxInterest);

  it("round income: the gold you end on, plus the base income and its interest; a won player fight pays before the round ends", () => {
    const qs = many((s) => makeRoundIncome(kit, seededRng(s)), 120);
    expect(qs.length).toBe(120);
    const results = new Set<string>();
    for (const q of qs) {
      wellFormed(q);
      const [, held, result] = q.key.split(":");
      results.add(result);
      const end = Number(held) + (result === "win" ? rules.pvpWinGold : 0);
      expect(q.correctOptionId, q.key).toBe(`n${end + rules.baseIncome + interest(end)}`);
      // Stage 1 pays less than the base income, so the moment is later.
      expect(q.prompt, q.key).toMatch(/^It's stage 3/);
    }
    expect([...results].sort()).toEqual(["loss", "win"]);
    expect(qs.some((q) => Number(q.key.split(":")[1]) >= rules.maxInterestGold)).toBe(true);
  });

  it("interest: one per full step up to the cap, with the cap the answer about a third of the time", () => {
    const qs = many((s) => makeInterestCap(kit, seededRng(s)), 150);
    for (const q of qs) {
      wellFormed(q);
      const gold = Number(q.key.split(":")[1]);
      expect(q.correctOptionId, q.key).toBe(`n${interest(gold)}`);
    }
    const capped = qs.filter((q) => Number(q.key.split(":")[1]) >= rules.maxInterestGold).length / qs.length;
    expect(capped).toBeGreaterThan(0.2);
    expect(capped).toBeLessThan(0.5);
  });

  it("streak steps: only broken streaks, the count read from the picture, the old run's payout a trap", () => {
    const qs = many((s) => makeStreakSteps(kit, seededRng(s)), 120);
    const answers = new Set<string>();
    for (const q of qs) {
      wellFormed(q);
      if (q.picture?.type !== "streak") throw new Error("streak picture expected");
      const results = q.picture.results;
      const last = results.at(-1)!;
      const run = results.length - 1 - results.findLastIndex((r) => r !== last);
      // An earlier run of the other kind that paid, then the run since.
      const before = results.length - run;
      expect(before, q.key).toBeGreaterThanOrEqual(rules.streakStep1Length);
      expect(results.slice(0, before).every((r) => r !== last), q.key).toBe(true);
      expect(q.correctOptionId, q.key).toBe(`g${streakGold(run)}`);
      // The prompt names no count: the reader counts the run at the end.
      expect(q.prompt, q.key).not.toMatch(/\d/);
      answers.add(q.correctOptionId);
    }
    expect(answers.size).toBe(4);
  });
});

describe("unit roles: what both halves of a role say", () => {
  it("reads the stat from the first half and the mana rule from the game's role rules, never where it stands", () => {
    const qs = many((s) => makeRoleStands(kit, seededRng(s)), 120);
    expect(qs.length).toBe(120);
    const jobs = new Set<string>();
    for (const q of qs) {
      wellFormed(q);
      if (q.picture?.type !== "card") throw new Error("card picture expected");
      const role = q.picture.unit.role!;
      jobs.add(role.job);
      expect(["tank", "marksman", "caster"], q.key).toContain(role.job);
      expect(["attack", "magic"], q.key).toContain(role.damage);
      expect(q.correctOptionId, q.key).toBe(`${role.damage}-${role.job}`);
      const right = q.options.find((o) => o.id === q.correctOptionId)!.text;
      expect(right, q.key).toMatch(role.damage === "attack" ? /^Attack damage/ : /^Ability power/);
      // The mana words follow the game's rule for the job.
      const rule = kit.jobRules![role.job]!.join(" ");
      if (/taking damage/i.test(rule)) expect(right, q.key).toMatch(/taking hits/);
      else if (/mana regen/i.test(rule)) expect(right, q.key).toMatch(/fills over time/);
      else expect(right, q.key).toMatch(/attacks alone/);
      // Different from the positioning quiz: no rows, no places.
      expect(`${q.prompt} ${q.options.map((o) => o.text).join(" ")}`, q.key).not.toMatch(/row|front|back|stand/i);
    }
    expect([...jobs].sort()).toEqual(["caster", "marksman", "tank"]);
  });

  it("is unavailable without the game's role rules", () => {
    expect(availableKinds({ ...kit, jobRules: undefined })).not.toContain("role-stands");
  });
});

describe("decisions: health lost in a fight", () => {
  it("is the stage's base damage plus one per enemy unit left; stage 1 (no damage) and the knockout stage are not asked", () => {
    const qs = many((s) => makeLossDamage(kit, seededRng(s)), 120);
    const stages = new Set<number>();
    for (const q of qs) {
      wellFormed(q);
      const [, stage, left] = q.key.split(":").map(Number);
      stages.add(stage);
      expect(q.correctOptionId, q.key).toBe(`n${rules.playerDamageBaseByStage[stage - 1] + left * rules.playerDamagePerUnit}`);
    }
    expect(stages.has(1)).toBe(false);
    for (const s of stages) expect(rules.playerDamageBaseByStage[s - 1]).toBeLessThan(rules.startingHealth);
    expect(stages.size).toBe(6);
  });
});

describe("augments: which card fits", () => {
  const file = loadSetFile<AugmentExamplesFile>("augment-examples.json");
  const traitsOf = (id: string) => lookup.unit(id)?.traits ?? [];

  /** Fit worked out from the raw file with the lesson's rules. */
  function rawFit(situationId: string, augmentId: string) {
    const s = file.situations.find((x) => x.id === situationId)!;
    const entry = file.augments[augmentId];
    return fitOf(s.rule as Rule, fitInput(entry, s, traitsOf, (id) => lookup.trait(id)?.breakpoints ?? []));
  }

  it("asks only moments with a quiz block: its three cards, the one best fit by the raw file, notes and takeaway", () => {
    const withQuiz = file.situations.filter((s) => s.quiz);
    const qs = many((s) => makeAugmentFit(kit, seededRng(s)), 150);
    expect(qs.length).toBe(150);
    for (const q of qs) {
      wellFormed(q);
      const situationId = q.key.split(":")[1];
      const s = withQuiz.find((x) => x.id === situationId)!;
      expect(s, q.key).toBeDefined();
      expect(q.options.map((o) => o.id).sort()).toEqual([...s.quiz!.offer].sort());
      // One card per slot.
      expect(new Set(q.options.map((o) => SLOT_OF[file.augments[o.id].kind])).size).toBe(3);
      // The answer is the only card the lesson's rules rate best (the quiz agrees with the lesson).
      const best = q.options.filter((o) => rawFit(situationId, o.id) === "best");
      expect(best.map((o) => o.id), q.key).toEqual([s.quiz!.best]);
      expect(q.correctOptionId).toBe(s.quiz!.best);
      expect(q.takeaway).toBe(s.quiz!.takeaway);
      for (const o of q.options) if (o.id !== q.correctOptionId) expect(q.optionNotes?.[o.id]).toBe(s.quiz!.notes[o.id]);
      expect(q.context).toBe(s.quiz!.situation);
    }
    expect(new Set(qs.map((q) => q.key)).size).toBe(withQuiz.length);
  });

  it("one situation, one decision: two sentences or fewer, a direct question, and a board only when the block flags one", () => {
    const qs = allAugmentFit(kit, seededRng(7));
    expect(qs.length).toBe(file.situations.filter((s) => s.quiz).length);
    for (const q of qs) {
      const s = file.situations.find((x) => x.id === q.key.split(":")[1])!;
      expect(sentenceCount(q.context ?? ""), q.key).toBeGreaterThan(0);
      expect(sentenceCount(q.context ?? ""), q.key).toBeLessThanOrEqual(SITUATION_GUIDE.situationSentences);
      expect(q.prompt, q.key).toMatch(/\?$/);
      const flagged = s.quiz!.board;
      if (!flagged) {
        expect(q.picture, q.key).toBeUndefined();
        continue;
      }
      if (q.picture?.type !== "moment") throw new Error(`${q.key}: moment picture expected`);
      expect(q.picture.board.map((p) => p.unit.id), q.key).toEqual(flagged.units);
      expect(q.picture.board.filter((p) => p.marked).map((p) => p.unit.id), q.key).toEqual(flagged.marked ?? []);
      expect(q.picture.traitsOn.map((t) => t.name), q.key).toEqual((flagged.traits ?? []).map((id) => lookup.trait(id)!.name));
    }
  });

  it("moments without a quiz block are not sent to the page", () => {
    expect(kit.augmentMoments.map((m) => m.id).sort()).toEqual(file.situations.filter((s) => s.quiz).map((s) => s.id).sort());
  });
});

describe("boards: the carry and its items", () => {
  type RawBoard = { id: string; carry: string; units: { unit: string; items: string[] }[] };
  const raw = loadSetFile<{ boards: RawBoard[] }>("meta-boards.json");

  const isTank = (i: { statKind?: string; category?: string }) => i.statKind === "defensive" && (i.category ?? "finished") === "finished";

  it("the carry is the one the saved board names; another choice holds damage or mixed items, but fewer than the carry", () => {
    const qs = many((s) => makeBoardCarry(kit, seededRng(s)), 80);
    expect(qs.length).toBe(80);
    // How many saved boards can be asked (a second item holder is needed), so a shrinking bank shows here.
    expect(new Set(qs.map((q) => q.key)).size).toBeGreaterThanOrEqual(8);
    for (const q of qs) {
      wellFormed(q);
      const board = raw.boards.find((b) => b.id === q.key.split(":")[1])!;
      expect(q.correctOptionId, q.key).toBe(board.carry);
      if (q.picture?.type !== "board") throw new Error("board picture expected");
      const piece = (id: string) => q.picture!.type === "board" ? q.picture.board.find((p) => p.unit.id === id)! : null!;
      const nonTank = (id: string) => (piece(id).items ?? []).filter((i) => !isTank(i)).length;
      const carryItems = nonTank(q.correctOptionId);
      const others = q.options.filter((x) => x.id !== q.correctOptionId);
      // The answer is never the only choice holding damage items, and never tied with one.
      expect(others.filter((o) => nonTank(o.id) > 0), q.key).toHaveLength(1);
      for (const o of others) {
        expect(nonTank(o.id), `${q.key} ${o.text}`).toBeLessThan(carryItems);
        const items = piece(o.id).items ?? [];
        if (items.length > 0 && nonTank(o.id) === 0) expect(o.unit!.role?.job, q.key).toBe("tank");
      }
    }
  });

  it("the right item is one the saved board puts on its carry; the others are damage items of the other type (or a tank item) no saved board gives that unit", () => {
    const qs = many((s) => makeCarryItem(kit, seededRng(s)), 80);
    expect(qs.length).toBe(80);
    let withSameType = 0;
    for (const q of qs) {
      wellFormed(q);
      const unitId = q.key.split(":")[1];
      const carryBoards = raw.boards.filter((b) => b.carry === unitId);
      expect(carryBoards.length, q.key).toBeGreaterThan(0);
      expect(carryBoards.some((b) => b.units.find((u) => u.unit === unitId)!.items.includes(q.correctOptionId)), q.key).toBe(true);
      const everHeld = new Set(raw.boards.flatMap((b) => b.units.filter((u) => u.unit === unitId).flatMap((u) => u.items)));
      const carry = [...kit.units, ...kit.extraUnits].find((u) => u.id === unitId)!;
      const wrong = q.options.filter((x) => x.id !== q.correctOptionId);
      // At most one front-line item of the carry's own damage type (so the answer is not the only item of that type):
      // it leans to the carry's damage stat but is mostly toughness, and most of its usual holders stand in front.
      const sameType = wrong.filter((o) => !o.item!.statKind && itemDamageLean(o.item!) === carry.role!.damage);
      expect(sameType.length, q.key).toBeLessThanOrEqual(1);
      withSameType += sameType.length;
      for (const o of sameType) {
        expect(holderFit(o.item!, carry), `${q.key} ${o.text}`).toBe("unknown");
        const holders = [...kit.units, ...kit.extraUnits].filter((u) => u.usualItems?.includes(o.id) && u.role);
        expect(holders.filter((u) => ["tank", "fighter", "assassin"].includes(u.role!.job)).length * 2, `${q.key} ${o.text}`).toBeGreaterThan(holders.length);
      }
      // The rest: damage items of the other damage type (one at least), then tank items; at most one tank item.
      const rest = wrong.filter((o) => !sameType.includes(o));
      expect(rest.filter((o) => o.item!.statKind === "offensive").length, q.key).toBeGreaterThanOrEqual(1);
      expect(rest.filter((o) => o.item!.statKind === "defensive").length, q.key).toBeLessThanOrEqual(1);
      for (const o of wrong) {
        expect(everHeld.has(o.id), `${q.key} ${o.text}`).toBe(false);
        expect(o.item!.category ?? "finished", `${q.key} ${o.text}`).toBe("finished");
      }
      for (const o of rest) {
        if (o.item!.statKind === "offensive") expect(damageFit(o.item!, carry), `${q.key} ${o.text}`).toBe("mismatch");
        else expect(o.item!.statKind, `${q.key} ${o.text}`).toBe("defensive");
      }
      expect(q.options.find((o) => o.id === q.correctOptionId)!.item!.statKind).toBe("offensive");
      // By the carry's role and the items' stats: it uses the answer, and gets nothing from the other-type and tank items.
      expect(holderFit(q.options.find((o) => o.id === q.correctOptionId)!.item!, carry), q.key).toBe("good");
      for (const o of rest) expect(holderFit(o.item!, carry), `${q.key} ${o.text}`).toBe("poor");
      // The answer is not the one longest name.
      const lengths = q.options.map((o) => o.text.length);
      const mine = q.options.find((o) => o.id === q.correctOptionId)!.text.length;
      expect(lengths.filter((l) => l >= mine).length, q.key).toBeGreaterThan(1);
      // The picture hides the items, so it does not show the answer.
      if (q.picture?.type !== "board") throw new Error("board picture expected");
      expect(q.picture.board.every((p) => (p.items ?? []).length === 0)).toBe(true);
    }
    // The set has front-line items of a damage type (for some carries), so some questions offer one.
    expect(withSameType).toBeGreaterThan(0);
  });
});

describe("every kind", () => {
  it("is well formed over many seeds", () => {
    for (const kind of KINDS) for (const q of many((s) => MAKERS[kind](kit, seededRng(s)), 50)) wellFormed(q);
  });

  it("spreads the right answer: no option position holds more than 40% of right answers, once the attempt arranges them", () => {
    const seeds = 1200;
    for (const kind of KINDS) {
      const counts: number[] = [];
      const sets = new Set<string>();
      let made = 0;
      for (let s = 1; s <= seeds; s++) {
        const raw = MAKERS[kind](kit, seededRng(s * 7919));
        if (!raw) continue;
        const q = arrangeOptions(raw, seededRng(s));
        made++;
        sets.add(q.options.map((o) => o.id).join(","));
        const at = q.options.findIndex((o) => o.id === q.correctOptionId);
        counts[at] = (counts[at] ?? 0) + 1;
      }
      expect(made, kind).toBeGreaterThan(seeds * 0.9);
      if (KEEP_ORDER.has(kind)) {
        // A natural order is kept only where the options are always the same full set, so their order gives nothing away.
        expect(sets.size, `${kind} offers one fixed set`).toBe(1);
        continue;
      }
      expect(Math.max(...counts.filter(Boolean)) / made, `${kind}: ${counts.join(", ")}`).toBeLessThanOrEqual(0.4);
    }
  });

  it("keeps a natural order only for the documented kinds", () => {
    for (const kind of KINDS) {
      const q = MAKERS[kind](kit, seededRng(3));
      expect(Boolean(q?.keepOrder), kind).toBe(KEEP_ORDER.has(kind));
    }
  });

  it("links to a lesson that exists, and runs carry the link", () => {
    for (const kind of KINDS) {
      const { track, id } = KIND_LESSON[kind];
      const lesson = getLesson(track, id);
      expect(lesson, `${kind} -> ${track}/${id}`).toBeDefined();
      expect(kit.lessons[kind]).toEqual({ title: lesson!.title, href: `/lessons/${track}/${id}` });
    }
    for (const q of makeRun(kit, "mixed", 5)) expect(q.lesson).toEqual(kit.lessons[q.kind as keyof typeof MAKERS]);
  });

  it("every question counts toward the subject its kind belongs to", () => {
    for (const kind of KINDS) {
      const q = MAKERS[kind](kit, seededRng(4));
      if (q) expect(q.subject, kind).toBe(KIND_SUBJECT[kind]);
    }
  });

  it("every subject has at least one kind", () => {
    const all = Object.keys(KIND_SUBJECT) as QuizKind[];
    for (const { id } of QUIZ_SUBJECTS) expect(all.some((k) => KIND_SUBJECT[k] === id), id).toBe(true);
  });
});

describe("missing data makes a kind unavailable, not broken", () => {
  const without = (patch: Partial<QuizKit>): QuizKit => ({ ...kit, ...patch });

  it("no shop odds: no most-common-cost question", () => {
    expect(availableKinds(without({ shopOdds: null }))).not.toContain("common-cost");
  });

  it("no augment moments: no augment question, and an Augments run is empty", () => {
    const k = without({ augmentMoments: [] });
    expect(availableKinds(k)).not.toContain("augment-fit");
    expect(makeRun(k, "augments", 3)).toEqual([]);
  });

  it("no saved boards: no board questions", () => {
    const k = without({ boards: [] });
    expect(availableKinds(k)).not.toContain("board-carry");
    expect(availableKinds(k)).not.toContain("carry-item");
    // The subject still asks "who holds it", which needs no saved board.
    expect(makeRun(k, "boards", 3).every((q) => q.kind === "who-holds-it")).toBe(true);
  });

  it("a board whose unit is missing from the kit is left out", () => {
    const k = without({ boards: kit.boards.map((b) => ({ ...b, pieces: b.pieces.map((p) => ({ ...p, unitId: `${p.unitId}-gone` })) })) });
    expect(availableKinds(k)).not.toContain("board-carry");
  });

  it("boards marked as variants are not asked, but their items still count as held by the carry", async () => {
    const { getRecommendedBoards } = await import("@/lib/boards");
    const { toQuizBoards } = await import("@/lib/quizzes/kit");
    const views = getRecommendedBoards()!.boards.filter((v) => !v.variantOf);
    const [first, second] = views;
    // A variant of the first board that gives its carry an item no saved board gives it.
    const carry = first.carry.unit;
    const extraItem = kit.recipes.find((i) => !views.some((v) => v.pieces.some((p) => p.unit.id === carry.id && p.items.some((x) => x.id === i.id))))!;
    const variant = { ...second, variantOf: first.id, pieces: [...second.pieces, { ...first.pieces.find((p) => p.unit.id === carry.id)!, items: [extraItem] }] };
    const out = toQuizBoards([first, variant, ...views.slice(2)]);
    expect(out.boards.map((b) => b.id)).not.toContain(second.id);
    expect(out.heldItems[carry.id]).toContain(extraItem.id);
    // The saved file's own variants are left out too, and the count is capped.
    const all = getRecommendedBoards()!.boards;
    const sent = new Set(toQuizBoards(all).boards.map((b) => b.id));
    for (const v of all.filter((b) => b.variantOf)) expect(sent.has(v.id), v.id).toBe(false);
    expect(sent.size).toBeLessThanOrEqual(QUIZ.maxBoards);
    expect(kit.boards.every((b) => !all.find((v) => v.id === b.id)!.variantOf)).toBe(true);
  });

  it("units without roles: no positioning questions", () => {
    const k = without({ units: kit.units.map((u) => ({ ...u, role: undefined })) });
    expect(availableKinds(k)).not.toContain("where-stands");
    expect(availableKinds(k)).not.toContain("who-moves");
  });

  it("no streak steps: no streak question", () => {
    expect(availableKinds(without({ rules: { ...kit.rules, streakSteps: [] } }))).not.toContain("streak-gold");
  });

  it("the kit is cut down for the page: no ability text or item descriptions, and the advanced banks left for later", () => {
    const { base, part } = splitQuizKit(kit);
    expect(kit.units.every((u) => !("ability" in u) && !("stats" in u))).toBe(true);
    expect(kit.recipes.every((i) => i.description === null)).toBe(true);
    // The page's budget. The advanced banks (which keep growing) load on demand, so they are not counted here.
    expect(JSON.stringify(base).length).toBeLessThan(200_000);
    expect(base.advanced).toEqual([]);
    expect(base.augmentMoments).toEqual([]);
    expect(part.advanced).toEqual(kit.advanced);
  });

  it("the page's kit offers every subject, and with the advanced part loaded asks exactly what the full kit asks", () => {
    const { base, part } = splitQuizKit(kit);
    const full = availableKinds(kit);
    expect(base.deferredKinds).toEqual(full.filter((k) => sectionOf(KIND_SUBJECT[k]) === "advanced"));
    expect(offeredKinds(base).sort()).toEqual([...full].sort());
    // Fundamentals need nothing from the part: the boards keep their own extra units and items.
    expect(makeRun(base, "mixed", 11)).toEqual(makeRun(kit, "mixed", 11));
    expect(makeRun(base, "boards", 12)).toEqual(makeRun(kit, "boards", 12));
    const joined = withPart(base, JSON.parse(JSON.stringify(part)));
    expect(availableKinds(joined)).toEqual(full);
    for (const choice of ["mixed-advanced", "augments", "item-decisions", "game-decisions"] as const) expect(makeRun(joined, choice, 13)).toEqual(makeRun(kit, choice, 13));
    // A broken part adds nothing rather than breaking the page.
    expect(availableKinds(withPart(base, { advanced: "junk" } as never))).toEqual(availableKinds(base));
  });
});

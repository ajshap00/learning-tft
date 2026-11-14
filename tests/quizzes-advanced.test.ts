// The advanced quiz scenarios (data/sets/<set>/advanced-quiz.json): the real
// file passes its checks, each check catches what it should, and every
// scenario's question agrees with the set files read on their own here.
import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { seededRng } from "@/lib/game/sandbox";
import { getLesson } from "@/lib/lessons";
import type { TrackId } from "@/lib/lessons/types";
import { partsLeft, validateAdvancedQuiz, type AdvancedQuizFile, type AdvancedScenario } from "@/lib/quizzes/advanced";
import { advancedCatalogue, getQuizKit, loadAdvancedQuiz } from "@/lib/quizzes/load";
import { makeRun, scenarioQuestion } from "@/lib/quizzes/makers";
import { KIND_SUBJECT } from "@/lib/quizzes/types";
import { currentSetNumber, getSetLookup, loadSetFile } from "@/lib/sets";
import type { SetDetails } from "@/lib/sets/lookup";

const setNumber = currentSetNumber();
const lookup = getSetLookup(setNumber)!;
const kit = getQuizKit()!;
const raw = loadSetFile<AdvancedQuizFile>("advanced-quiz.json");
const details = loadSetFile<SetDetails>("set-details.json");
const unitItems = loadSetFile<{ units: Record<string, string[]> }>("unit-items.json");
const cat = advancedCatalogue(lookup);

/** A copy of the first scenario with a change, checked on its own. */
function problemsWith(change: (s: AdvancedScenario) => void, index = 0): string[] {
  const s = structuredClone(raw.scenarios[index]);
  change(s);
  return validateAdvancedQuiz({ ...raw, scenarios: [s] }, cat, rules);
}

describe("advanced-quiz.json", () => {
  it("passes every check, and the kit holds each scenario", () => {
    const { problems } = loadAdvancedQuiz(setNumber, lookup);
    expect(problems).toEqual([]);
    expect(kit.advanced.map((s) => s.id)).toEqual(raw.scenarios.map((s) => s.id));
  });

  it("names lessons that exist (whatever lessons exist when the tests run)", () => {
    for (const s of raw.scenarios) expect(getLesson(s.lesson.track as TrackId, s.lesson.id), `${s.id}: ${s.lesson.track}/${s.lesson.id}`).toBeDefined();
  });

  it("each scenario makes one question that agrees with the set files", () => {
    for (const s of kit.advanced) {
      const rawS = raw.scenarios.find((x) => x.id === s.id)!;
      const q = scenarioQuestion(kit, s, seededRng(3))!;
      expect(q, s.id).not.toBeNull();
      expect(q.subject).toBe(KIND_SUBJECT[q.kind]);
      expect(q.options.map((o) => o.id).sort()).toEqual(rawS.options.map((o) => o.id).sort());
      expect(q.correctOptionId).toBe(rawS.answer);
      expect(q.difficulty).toBe(rawS.difficulty);
      expect(q.lesson?.href).toBe(`/lessons/${rawS.lesson.track}/${rawS.lesson.id}`);
      // A note for every option but the answer; the answer's own note is kept for the review.
      expect(Object.keys(q.optionNotes ?? {}).sort()).toEqual(rawS.options.filter((o) => o.id !== rawS.answer).map((o) => o.id).sort());
      expect(q.answerNote?.length ?? 0).toBeGreaterThan(5);
      for (const text of [q.prompt, q.context ?? "", q.explanation, q.takeaway ?? "", ...Object.values(q.optionNotes ?? {}), ...q.options.map((o) => o.text)]) {
        expect(text, s.id).not.toMatch(/\{\{|\}\}|undefined|NaN|\bwrong\b|\bbad\b|\brank\b|\bMMR\b/i);
        expect(text, s.id).not.toMatch(/MetaTFT|tactics\.tools|TFT Academy|Mobalytics/);
      }
      // Traits on, counted from the raw board with the raw set files.
      if (q.picture.type !== "scenario") throw new Error("scenario picture expected");
      const counts = new Map<string, number>();
      for (const id of new Set(rawS.board.map((p) => p.unitId))) for (const t of details.units[id].traits) counts.set(t, (counts.get(t) ?? 0) + 1);
      const on = [...counts].filter(([t, n]) => n >= (details.traits[t]?.breakpoints[0] ?? Infinity));
      expect(q.picture.traitsOn.map((t) => t.count).sort()).toEqual(on.map(([, n]) => n).sort());
      expect(q.picture.board).toHaveLength(rawS.board.length);
      expect(q.picture.components.map((i) => i.id)).toEqual(rawS.components ?? []);
    }
  });

  it("item options from held parts match the recipes, and only the answer suits the carry", () => {
    for (const s of raw.scenarios) {
      if (s.kind === "item-from-parts" || s.kind === "item-slam") {
        for (const o of s.options.filter((x) => x.itemId)) {
          const recipe = details.recipes[o.itemId!] as [string, string];
          expect(partsLeft(s.components ?? [], recipe), `${s.id} ${o.itemId}`).not.toBeNull();
        }
      }
      if (s.carry && s.options.some((o) => o.itemId)) {
        const wanted = unitItems.units[s.carry] ?? [];
        expect(s.options.filter((o) => o.itemId && wanted.includes(o.itemId)).map((o) => o.id), s.id).toEqual([s.answer]);
      }
    }
  });

  it("advanced runs never repeat a question and go easiest first", () => {
    for (const choice of ["item-decisions", "game-decisions", "mixed-advanced"] as const) {
      for (const seed of [1, 2, 3, 4]) {
        const run = makeRun(kit, choice, seed);
        expect(new Set(run.map((q) => q.key)).size).toBe(run.length);
        const levels = run.map((q) => q.difficulty ?? 2);
        expect(levels).toEqual([...levels].sort((a, b) => a - b));
      }
    }
  });
});

describe("validateAdvancedQuiz catches", () => {
  const cases: [string, (s: AdvancedScenario) => void, RegExp][] = [
    ["an unknown unit", (s) => (s.board[0].unitId = "DA_Nobody"), /not in the set data/],
    ["a unit off the board", (s) => (s.board[0].row = 4), /off your half/],
    ["two units on one hex", (s) => ((s.board[1].row = s.board[0].row), (s.board[1].col = s.board[0].col)), /shares a hex/],
    ["more units than the level", (s) => (s.facts.level = 1), /more than level/],
    ["a finished item among the parts", (s) => (s.components = ["DA_JeweledGauntlet"]), /not an item part/],
    ["a part among the finished items", (s) => (s.items = ["DA_Component_TearOfTheGoddess"]), /not a finished item/],
    ["an emblem on a unit", (s) => (s.board[0].itemIds = ["DA_18_EmblemSpellweaver"]), /emblem/],
    ["an item the parts can't build", (s) => (s.components = ["DA_Component_ChainVest", "DA_Component_ChainVest", "DA_Component_ChainVest"]), /can't be built/],
    ["an answer that is no option", (s) => (s.answer = "nope"), /not one of the options/],
    ["an option without a note", (s) => (s.options[0].note = ""), /has no note/],
    ["a lesson that does not exist", (s) => (s.lesson = { track: "decisions", id: "no-such-lesson" }), /does not exist/],
    ["a difficulty out of range", (s) => ((s as { difficulty: number }).difficulty = 4), /difficulty/],
    ["a kind from the other subject", (s) => (s.kind = "game-tempo"), /belongs to game-decisions/],
    ["two options the carry wants", (s) => (s.options[0].itemId = "DA_BlueBuff"), /recommended items|can't be built/],
    ["a streak longer than the fights", (s) => (s.facts.streak = 9), /longer than/],
    ["an unknown placeholder", (s) => (s.prompt = "{{item:DA_Nothing}}"), /unknown item/],
    ["three copies that would combine", (s) => (s.bench = [{ unitId: s.board[0].unitId, stars: 1 }, { unitId: s.board[0].unitId, stars: 1 }]), /would have combined/],
  ];
  for (const [what, change, message] of cases) {
    it(what, () => {
      expect(problemsWith(change).join("\n")).toMatch(message);
    });
  }

  it("parts left after building an item", () => {
    expect(partsLeft(["a", "b", "c"], ["c", "a"])).toEqual(["b"]);
    expect(partsLeft(["a", "b"], ["a", "a"])).toBeNull();
    expect(partsLeft(["a", "a"], ["a", "a"])).toEqual([]);
  });
});

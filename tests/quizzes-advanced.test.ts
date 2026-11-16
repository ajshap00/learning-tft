// The advanced quiz scenarios (data/sets/<set>/advanced-quiz.json): the real
// file passes its checks, each check catches what it should, and every
// scenario's question agrees with the set files read on their own here.
import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { holderFit } from "@/lib/game/item-fit";
import { seededRng } from "@/lib/game/sandbox";
import { getLesson } from "@/lib/lessons";
import type { TrackId } from "@/lib/lessons/types";
import { partsLeft, resolveScenarioText, scenarioTraitsOn, validateAdvancedQuiz, type AdvancedCatalogue, type AdvancedQuizFile, type AdvancedScenario } from "@/lib/quizzes/advanced";
import { getQuizKit, loadAdvancedQuiz } from "@/lib/quizzes/load";
import { scenarioQuestion } from "@/lib/quizzes/makers";
import { makeRun } from "@/lib/quizzes/select";
import { KIND_SUBJECT } from "@/lib/quizzes/types";
import { currentSetNumber, getSetLookup, loadSetFile } from "@/lib/sets";
import { parseRole } from "@/lib/sets/roles";
import type { SetDetails } from "@/lib/sets/lookup";
import type { UnitRole } from "@/lib/sets/roles";

const setNumber = currentSetNumber();
const lookup = getSetLookup(setNumber)!;
const kit = getQuizKit()!;
const raw = loadSetFile<AdvancedQuizFile>("advanced-quiz.json");
const details = loadSetFile<SetDetails>("set-details.json");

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
      if (q.picture?.type !== "scenario") throw new Error("scenario picture expected");
      const counts = new Map<string, number>();
      for (const id of new Set(rawS.board.map((p) => p.unitId))) {
        for (const t of details.units[id].traits) counts.set(t, (counts.get(t) ?? 0) + 1);
        // A unit's own trait can add to another ("grants +2 to the Riftbeast trait": it counts as 2 in all).
        for (const t of details.units[id].traits) {
          const grant = /grants \+(\d+) to the (.+?) trait/i.exec(details.traits[t]?.summary ?? "");
          const target = grant ? Object.keys(details.traits).find((x) => lookup.trait(x)?.name.toLowerCase() === grant[2].toLowerCase()) : undefined;
          if (grant && target) counts.set(target, (counts.get(target) ?? 0) + Number(grant[1]) - (details.units[id].traits.includes(target) ? 1 : 0));
        }
      }
      const on = [...counts].filter(([t, n]) => n >= (details.traits[t]?.breakpoints[0] ?? Infinity));
      expect(q.picture.traitsOn.map((t) => t.count).sort()).toEqual(on.map(([, n]) => n).sort());
      expect(q.picture.board).toHaveLength(rawS.board.length);
      expect(q.picture.components.map((i) => i.id)).toEqual(rawS.components ?? []);
    }
  });

  it("item options from held parts match the recipes, and the answer's item or holder suits its unit by role and stats", () => {
    const roleOf = (id: string) => {
      const role = parseRole(details.units[id]?.role);
      return role === "unknown" ? {} : { role };
    };
    const statsOf = (id: string) => ({ stats: details.items?.[id]?.statValues ?? [] });
    for (const s of raw.scenarios) {
      if (s.kind === "item-from-parts" || s.kind === "item-slam") {
        for (const o of s.options.filter((x) => x.itemId)) {
          const recipe = details.recipes[o.itemId!] as [string, string];
          expect(partsLeft(s.components ?? [], recipe), `${s.id} ${o.itemId}`).not.toBeNull();
        }
      }
      const answer = s.options.find((o) => o.id === s.answer)!;
      if (s.carry && answer.itemId) expect(holderFit(statsOf(answer.itemId), roleOf(s.carry)), s.id).toBe("good");
      if (s.items?.length === 1 && answer.unitId) expect(holderFit(statsOf(s.items[0]), roleOf(answer.unitId)), s.id).toBe("good");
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
  // A made-up set, so these cases never depend on the real file's scenarios.
  const UNITS: Record<string, { traits: string[]; role: UnitRole; slots?: number; bonus?: Record<string, number> }> = {
    tank: { traits: ["guard"], role: { damage: "magic", job: "tank" } },
    // Takes 2 team spaces and counts as 2 Spark.
    dragon: { traits: ["spark"], role: { damage: "magic", job: "caster" }, slots: 2, bonus: { spark: 1 } },
    mage: { traits: ["spark"], role: { damage: "magic", job: "caster" } },
    mage2: { traits: ["spark"], role: { damage: "magic", job: "caster" } },
    archer: { traits: ["guard"], role: { damage: "attack", job: "marksman" } },
  };
  const stat = (key: string, value: number) => ({ key, value });
  const ITEMS: Record<string, { name: string; isComponent: boolean; category?: string; recipe: [string, string] | null; stats?: { key: string; value: number }[] }> = {
    rod: { name: "Rod", isComponent: true, recipe: null },
    tear: { name: "Tear", isComponent: true, recipe: null },
    glove: { name: "Glove", isComponent: true, recipe: null },
    vest: { name: "Vest", isComponent: true, recipe: null },
    sword: { name: "Sword", isComponent: true, recipe: null },
    staff: { name: "Staff", isComponent: false, category: "finished", recipe: ["rod", "tear"], stats: [stat("AP", 30), stat("ManaRegen", 1)] },
    gauntlet: { name: "Gauntlet", isComponent: false, category: "finished", recipe: ["rod", "glove"], stats: [stat("AP", 35), stat("CritChance", 35)] },
    justice: { name: "Justice", isComponent: false, category: "finished", recipe: ["tear", "glove"], stats: [stat("AD", 20), stat("AP", 20), stat("ManaRegen", 1)] },
    edge: { name: "Edge", isComponent: false, category: "finished", recipe: ["sword", "glove"], stats: [stat("AD", 35), stat("CritChance", 35)] },
    blue: { name: "Blue", isComponent: false, category: "finished", recipe: ["tear", "tear"], stats: [stat("AD", 15), stat("AP", 15), stat("ManaRegen", 5)] },
    plate: { name: "Plate", isComponent: false, category: "finished", recipe: ["vest", "vest"], stats: [stat("Armor", 40)] },
    badge: { name: "Spark Badge", isComponent: false, category: "emblem", recipe: ["rod", "vest"] },
  };
  const fake: AdvancedCatalogue = {
    unit: (id) => (UNITS[id] ? { name: id[0].toUpperCase() + id.slice(1), ...UNITS[id] } : null),
    item: (id) => (ITEMS[id] ? { id, ...ITEMS[id] } : null),
    trait: (id) => ({ guard: { name: "Guard", breakpoints: [2] }, spark: { name: "Spark", breakpoints: [2] } })[id] ?? null,
    lessonExists: (track, id) => track === "decisions" && id === "item-calls",
  };
  const scenario = (): AdvancedScenario => ({
    id: "three-parts",
    subject: "item-decisions",
    kind: "item-from-parts",
    difficulty: 2,
    facts: { round: "2-5", level: 4, health: 92, gold: 20, streak: 2 },
    board: [
      { unitId: "tank", stars: 1 },
      { unitId: "mage", stars: 2 },
    ],
    components: ["rod", "tear", "glove"],
    carry: "mage",
    prompt: "Which item do you build for {{unit:mage}}?",
    context: "You hold {{item:rod}}, {{item:tear}} and {{item:glove}}.",
    options: [
      { id: "staff", itemId: "staff", note: "Not one of its items; it leaves {{left:staff}}." },
      { id: "gauntlet", itemId: "gauntlet", note: "One of its items ({{parts:gauntlet}})." },
      { id: "justice", itemId: "justice", note: "Not one of its items either." },
    ],
    answer: "gauntlet",
    explanation: "{{item:gauntlet}} leaves {{left:gauntlet}}.",
    takeaway: "Keep the part your carry's next item needs.",
    lesson: { track: "decisions", id: "item-calls" },
  });
  const check = (change: (s: AdvancedScenario) => void = () => {}) => {
    const s = scenario();
    change(s);
    return validateAdvancedQuiz({ checkedOn: "2026-01-01", scenarios: [s] }, fake, rules).join("\n");
  };

  it("accepts a good scenario, and fills its placeholders", () => {
    expect(check()).toBe("");
    expect(resolveScenarioText("{{left:gauntlet}} after {{parts:gauntlet}}; {{maxLevel}}", scenario(), fake, rules)).toBe(`Tear after Rod + Glove; ${rules.maxLevel}`);
  });

  const cases: [string, (s: AdvancedScenario) => void, RegExp][] = [
    ["an unknown unit", (s) => (s.board[0].unitId = "nobody"), /not in the set data/],
    ["an entered position (positions come from our own rules)", (s) => Object.assign(s.board[0], { row: 0, col: 3 }), /"row" is entered; where units stand comes from lib\/boards\/positioning/],
    ["a carry side that is no side", (s) => ((s as { carrySide?: string }).carrySide = "middle"), /carrySide "middle" is not left or right/],
    ["more units than the level", (s) => (s.facts.level = 1), /more than level/],
    ["a finished item among the parts", (s) => (s.components = ["gauntlet"]), /not a component/],
    ["a part among the finished items", (s) => (s.items = ["tear"]), /not a finished item/],
    ["an emblem on a unit", (s) => (s.board[0].itemIds = ["badge"]), /emblem/],
    ["an item the parts can't build", (s) => (s.components = ["vest", "vest", "vest"]), /can't be built/],
    ["an answer that is no option", (s) => (s.answer = "nope"), /not one of the options/],
    ["an option without a note", (s) => (s.options[0].note = ""), /has no note/],
    ["a lesson that does not exist", (s) => (s.lesson = { track: "decisions", id: "no-such-lesson" }), /does not exist/],
    ["a difficulty out of range", (s) => ((s as { difficulty: number }).difficulty = 4), /difficulty/],
    ["a kind from the other subject", (s) => (s.kind = "game-tempo"), /belongs to game-decisions/],
    ["an answer item the carry does not use", (s) => ((s.components = ["rod", "tear", "glove", "sword"]), (s.options[1].itemId = "edge")), /not a good fit for mage/],
    ["a good-fit wrong item at difficulty 1", (s) => (s.difficulty = 1), /option staff: at difficulty 1/],
    [
      "a bench item given to a unit that does not use it",
      (s) => ((s.components = []), (s.items = ["plate"]), (s.carry = undefined), (s.options = [{ id: "mage", unitId: "mage", note: "A holder." }, { id: "bench", text: "Bench", note: "No fights." }]), (s.answer = "mage")),
      /plate is not a good fit for the answer's unit mage/,
    ],
    [
      "a bench item given to a unit with no free slot",
      (s) => ((s.components = []), (s.items = ["staff"]), (s.carry = undefined), (s.board[1].itemIds = ["blue", "blue", "blue"]), (s.options = [{ id: "mage", unitId: "mage", note: "A holder." }, { id: "bench", text: "Bench", note: "No fights." }]), (s.answer = "mage")),
      /has no free item slot/,
    ],
    ["a streak longer than the fights", (s) => (s.facts.streak = 9), /longer than/],
    ["health a win streak could not leave you with", (s) => (s.facts.health = 84), /health 84 at 2-5 is lower than the damage rules allow \(at least 92, with every fight not won/],
    ["health no lost fights could reach", (s) => ((s.facts.round = "3-3"), (s.facts.streak = 0), (s.facts.health = 27)), /health 27 at 3-3 is lower than the damage rules allow/],
    ["health higher than a loss streak allows", (s) => ((s.facts.round = "4-1"), (s.facts.streak = -6), (s.facts.health = 80)), /higher than 6 lost fights/],
    ["a two-space unit past the level", (s) => ((s.facts.level = 3), s.board.push({ unitId: "dragon", stars: 1 })), /3 units taking 4 team spaces on the board is more than level 3/],
    ["experience the level does not hold", (s) => (s.facts.xp = rules.xpToLevel5), new RegExp(`below the ${rules.xpToLevel5} experience`)],
    ["experience at the top level", (s) => ((s.facts.level = rules.maxLevel), (s.facts.xp = 0)), /top level/],
    ["an unknown placeholder", (s) => (s.prompt = "{{item:nothing}}"), /unknown item/],
    ["three copies that would combine", (s) => (s.bench = [{ unitId: "tank", stars: 1 }, { unitId: "tank", stars: 1 }]), /would have combined/],
  ];
  for (const [what, change, message] of cases) {
    it(what, () => {
      expect(check(change)).toMatch(message);
    });
  }

  it("counts a unit's trait bonus in the traits on", () => {
    const board = [
      { unitId: "dragon", stars: 1 },
      { unitId: "tank", stars: 1 },
    ];
    expect(scenarioTraitsOn(board, fake)).toEqual([{ id: "spark", name: "Spark", count: 2 }]);
    expect(scenarioTraitsOn(board.slice(1), fake)).toEqual([]);
  });

  it("parts left after building an item", () => {
    expect(partsLeft(["a", "b", "c"], ["c", "a"])).toEqual(["b"]);
    expect(partsLeft(["a", "b"], ["a", "a"])).toBeNull();
    expect(partsLeft(["a", "a"], ["a", "a"])).toEqual([]);
  });
});

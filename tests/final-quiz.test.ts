import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { saveFinalResults, type FinalQuizStore, type StoredFinalResult } from "@/lib/account/final-quiz";
import { parseFinalResultBody, parseFinalResultsBody } from "@/lib/account/parse";
import { FINAL_QUIZ } from "@/config/quiz";
import { seededRng } from "@/lib/game/sandbox";
import { getLessons, lessonValues } from "@/lib/lessons";
import { emptyProgress, recordResult } from "@/lib/lessons/progress";
import { TRACK_IDS, type TrackId } from "@/lib/lessons/types";
import { ATTEMPT_KEY } from "@/lib/quizzes/attempt";
import {
  FINAL_KINDS,
  finalAttemptKey,
  finalStatus,
  isPassed,
  lessonsToRevisit,
  makeFinalAttempt,
  mergeFinalResults,
  missingFrom,
  parseFinalAttempt,
  parseFinalDevice,
  passMark,
  pruneResults,
  selectFinalQuestions,
  serializeFinalDevice,
  addFinalResult,
  emptyFinalDevice,
  type FinalQuestion,
} from "@/lib/quizzes/final";
import { finalBankProblems, resolveFinalBank } from "@/lib/quizzes/final-bank";

const ROOT = path.resolve(__dirname, "..");
const NOW = Date.UTC(2026, 10, 14, 12);
const values = lessonValues();
const lessonIdsOf = (track: TrackId) => getLessons(track).map((l) => l.id);
const checkFor = (track: TrackId) => ({ lessonIds: lessonIdsOf(track), values, minPool: FINAL_QUIZ.minPool[track], count: FINAL_QUIZ.questions[track] });

/** A valid bank for a track: `perLesson` questions per lesson, kinds in turn, every third pair sharing a group. */
function fixtureBank(track: TrackId, perLesson = 5) {
  const ids = lessonIdsOf(track);
  const questions = ids.flatMap((lesson, li) =>
    Array.from({ length: perLesson }, (_, k) => {
      const n = li * perLesson + k;
      return {
        id: `${lesson}-q${k + 1}`,
        lessons: k % 2 === 0 ? [lesson] : [lesson, ids[(li + 1) % ids.length]],
        kind: FINAL_KINDS[n % FINAL_KINDS.length],
        ...(k < 2 ? { group: `${lesson}-pair` } : {}),
        question: `Question ${n + 1}: you start with {{startingHealth}} health. What now?`,
        options: [
          { id: "a", text: `Right answer ${n}` },
          { id: "b", text: `Weaker answer ${n}` },
          { id: "c", text: `Other answer ${n}` },
        ],
        correctOptionId: "a",
        explanation: "Because it keeps your health high.",
      };
    }),
  );
  return { _verified: { patch: null, checkedOn: null, scope: "unverified" }, track, questions };
}

type Bank = ReturnType<typeof fixtureBank>;
type Q = Bank["questions"][number];
const withQuestion = (bank: Bank, i: number, change: (q: Q) => Record<string, unknown>) => ({
  ...bank,
  questions: bank.questions.map((q, j) => (j === i ? change(q) : q)),
});

describe("final quiz bank checks", () => {
  it("accepts a well-formed bank for every track, with placeholders filled", () => {
    for (const track of TRACK_IDS) {
      const bank = fixtureBank(track);
      expect(finalBankProblems(bank, track, checkFor(track)), track).toEqual([]);
      const pool = resolveFinalBank(bank, values);
      expect(pool[0].question).toContain(`${values.startingHealth} health`);
    }
  });

  const bad: [string, (bank: Bank) => unknown, RegExp][] = [
    ["a repeated id", (b) => withQuestion(b, 1, (q) => ({ ...q, id: b.questions[0].id })), /used twice/],
    ["an id that is not kebab-case", (b) => withQuestion(b, 0, (q) => ({ ...q, id: "Bad Id" })), /kebab-case/],
    ["a lesson of another track", (b) => withQuestion(b, 0, (q) => ({ ...q, lessons: [q.lessons[0], lessonIdsOf("decisions")[0]] })), /is not a lesson of quick-start/],
    ["no lessons", (b) => withQuestion(b, 0, (q) => ({ ...q, lessons: [] })), /1 to 3 lesson ids/],
    ["four lessons", (b) => withQuestion(b, 0, (q) => ({ ...q, lessons: lessonIdsOf("quick-start").slice(0, 4) })), /1 to 3 lesson ids/],
    ["two options", (b) => withQuestion(b, 0, (q) => ({ ...q, options: q.options.slice(0, 2) })), /3 or 4 answers/],
    ["five options", (b) => withQuestion(b, 0, (q) => ({ ...q, options: [...q.options, { id: "d", text: "D" }, { id: "e", text: "E" }] })), /3 or 4 answers/],
    ["repeated option ids", (b) => withQuestion(b, 0, (q) => ({ ...q, options: [q.options[0], { ...q.options[1], id: "a" }, q.options[2]] })), /share an id/],
    ["an answer that is not an option", (b) => withQuestion(b, 0, (q) => ({ ...q, correctOptionId: "z" })), /must name one of the options/],
    ["an unknown placeholder", (b) => withQuestion(b, 0, (q) => ({ ...q, explanation: "You have {{noSuchRule}} gold." })), /Unknown placeholder/],
    ["all of the above", (b) => withQuestion(b, 0, (q) => ({ ...q, options: [...q.options.slice(0, 2), { id: "c", text: "All of the above" }] })), /all of the above/],
    ["none of the above", (b) => withQuestion(b, 0, (q) => ({ ...q, options: [...q.options.slice(0, 2), { id: "c", text: "None of the above" }] })), /none of the above/],
    ["both of these", (b) => withQuestion(b, 0, (q) => ({ ...q, options: [...q.options.slice(0, 2), { id: "c", text: "Both of these" }] })), /both\/neither/],
    ["a bare both", (b) => withQuestion(b, 0, (q) => ({ ...q, options: [...q.options.slice(0, 2), { id: "c", text: "Both" }] })), /only "both"/],
    ["an option position", (b) => withQuestion(b, 0, (q) => ({ ...q, explanation: "The first option is right because it is safe." })), /position/],
    ["an option letter", (b) => withQuestion(b, 0, (q) => ({ ...q, explanation: "Answer B loses health." })), /option letter/],
    ["an unknown kind", (b) => withQuestion(b, 0, (q) => ({ ...q, kind: "trivia" })), /"kind" must be one of/],
    ["an unknown field", (b) => withQuestion(b, 0, (q) => ({ ...q, answer: "a" })), /unknown field "answer"/],
    ["a note on the right answer", (b) => withQuestion(b, 0, (q) => ({ ...q, optionNotes: { [q.correctOptionId]: "It is right." } })), /notes are for wrong options/],
    ["a note on a missing option", (b) => withQuestion(b, 0, (q) => ({ ...q, optionNotes: { z: "No such option." } })), /not in the question/],
    ["a note of two sentences", (b) => withQuestion(b, 0, (q) => ({ ...q, optionNotes: { [q.options.find((o) => o.id !== q.correctOptionId)!.id]: "It costs gold. It loses too." } })), /one sentence/],
    ["a note with an unknown placeholder", (b) => withQuestion(b, 0, (q) => ({ ...q, optionNotes: { [q.options.find((o) => o.id !== q.correctOptionId)!.id]: "It costs {{noSuchRule}} gold." } })), /Unknown placeholder/],
    ["the wrong track", (b) => ({ ...b, track: "decisions" }), /"track" must be "quick-start"/],
    ["bad metadata", (b) => ({ ...b, _verified: { patch: "18.6" } }), /_verified/],
    ["too few questions", (b) => ({ ...b, questions: b.questions.slice(0, 30) }), /needs at least 36/],
    ["a lesson with too few questions", (b) => ({ ...b, questions: b.questions.filter((q) => !(q.lessons[0] === lessonIdsOf("quick-start")[0] && !q.id.endsWith("q1"))) }), /main lesson of 1 questions/],
  ];
  for (const [name, change, problem] of bad) {
    it(`rejects ${name}`, () => {
      const problems = finalBankProblems(change(fixtureBank("quick-start")), "quick-start", checkFor("quick-start"));
      expect(problems.some((p) => problem.test(p)), problems.join("\n")).toBe(true);
    });
  }

  it("lets ordinary words through: answering a question, both players, the last fight", () => {
    const bank = withQuestion(fixtureBank("quick-start"), 0, (q) => ({
      ...q,
      question: "Both players are on low health. What is the answer a careful player gives?",
      explanation: "The last fight decides it, so keep both of your carries safe.",
    }));
    expect(finalBankProblems(bank, "quick-start", checkFor("quick-start"))).toEqual([]);
  });

  it("rejects a bank whose groups leave no room for a full attempt", () => {
    const bank = fixtureBank("quick-start");
    const grouped = { ...bank, questions: bank.questions.map((q) => ({ ...q, group: "all" })) };
    expect(finalBankProblems(grouped, "quick-start", checkFor("quick-start")).join("\n")).toMatch(/cannot be made/);
  });
});

/** Every bank file that exists: valid, or the test fails. A bank not written yet is skipped. */
describe("final quiz bank files", () => {
  const dir = path.join(ROOT, "content", "quizzes", "final");
  const extra = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json") && !TRACK_IDS.includes(f.replace(/\.json$/, "") as TrackId)) : [];
  it("are named after a track", () => expect(extra).toEqual([]));
  for (const track of TRACK_IDS) {
    const file = path.join(dir, `${track}.json`);
    it.skipIf(!existsSync(file))(`${track}.json passes every check`, () => {
      const raw = JSON.parse(readFileSync(file, "utf8"));
      expect(finalBankProblems(raw, track, checkFor(track))).toEqual([]);
      const pool = resolveFinalBank(raw, values);
      sweep(pool, track);
      // "Why not" notes reach the page filled, on wrong options only.
      for (const q of pool)
        for (const [id, note] of Object.entries(q.optionNotes ?? {})) {
          expect(id, q.id).not.toBe(q.correctOptionId);
          expect(note, `${q.id} ${id}`).not.toMatch(/\{\{/);
        }
    });
  }
});

/** 200 seeds: the right count, every lesson as a main lesson, no repeated id or group, options a shuffle of the bank's. */
function sweep(pool: FinalQuestion[], track: TrackId) {
  const lessonIds = lessonIdsOf(track);
  const count = FINAL_QUIZ.questions[track];
  const byId = new Map(pool.map((q) => [q.id, q]));
  for (let seed = 1; seed <= 200; seed++) {
    const picked = selectFinalQuestions(pool, lessonIds, count, { rng: seededRng(seed) });
    expect(picked, `seed ${seed}`).not.toBeNull();
    expect(picked!.length).toBe(count);
    expect(new Set(picked!.map((q) => q.id)).size).toBe(count);
    const groups = picked!.flatMap((q) => (q.group ? [q.group] : []));
    expect(new Set(groups).size, `seed ${seed} groups`).toBe(groups.length);
    for (const lesson of lessonIds) expect(picked!.some((q) => q.lessons[0] === lesson), `seed ${seed} ${lesson}`).toBe(true);
    for (const q of picked!) expect([...q.options].sort((a, b) => a.id.localeCompare(b.id))).toEqual([...byId.get(q.id)!.options].sort((a, b) => a.id.localeCompare(b.id)));
  }
}

describe("picking an attempt", () => {
  for (const track of TRACK_IDS) {
    it(`covers every ${track} lesson and never repeats a group (seed sweep)`, () => sweep(resolveFinalBank(fixtureBank(track), values), track));
  }

  it("balances kinds and shuffles options", () => {
    const pool = resolveFinalBank(fixtureBank("next-steps"), values);
    const picked = selectFinalQuestions(pool, lessonIdsOf("next-steps"), 15, { rng: seededRng(7) })!;
    const counts = FINAL_KINDS.map((k) => picked.filter((q) => q.kind === k).length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    const moved = Array.from({ length: 30 }, (_, s) => selectFinalQuestions(pool, lessonIdsOf("next-steps"), 15, { rng: seededRng(s + 1) })!).flat();
    expect(moved.some((q) => q.options[0].id !== "a")).toBe(true);
  });

  it("asks new questions after the last attempt when the bank has them", () => {
    const pool = resolveFinalBank(fixtureBank("quick-start"), values);
    for (let seed = 1; seed <= 50; seed++) {
      const first = selectFinalQuestions(pool, lessonIdsOf("quick-start"), 12, { rng: seededRng(seed) })!;
      const second = selectFinalQuestions(pool, lessonIdsOf("quick-start"), 12, { rng: seededRng(seed + 1000), avoid: new Set(first.map((q) => q.id)) })!;
      expect(second.filter((q) => first.some((f) => f.id === q.id))).toEqual([]);
    }
  });

  it("serves the lesson with the fewest usable questions first, so a group spanning lessons cannot strand one", () => {
    const q = (id: string, lesson: string, group?: string): FinalQuestion => ({
      id,
      lessons: [lesson],
      kind: "mechanic",
      ...(group ? { group } : {}),
      question: id,
      options: [
        { id: "a", text: "A" },
        { id: "b", text: "B" },
        { id: "c", text: "C" },
      ],
      correctOptionId: "a",
      explanation: "x",
    });
    const pool = [q("b1", "B", "g"), q("b2", "B"), q("a1", "A", "g")];
    for (let seed = 1; seed <= 20; seed++) {
      const picked = selectFinalQuestions(pool, ["B", "A"], 2, { rng: seededRng(seed) });
      expect(picked?.map((x) => x.id).sort()).toEqual(["a1", "b2"]);
    }
    expect(selectFinalQuestions([q("a1", "A", "g"), q("b1", "B", "g")], ["A", "B"], 2, { rng: seededRng(1) })).toBeNull();
  });
});

describe("the attempt in progress", () => {
  const pool = resolveFinalBank(fixtureBank("quick-start"), values);
  const make = () => makeFinalAttempt(pool, "quick-start", lessonIdsOf("quick-start"), { rng: seededRng(3), now: NOW })!;

  it("is saved under its own key per track, apart from the ordinary quiz", () => {
    expect(finalAttemptKey("quick-start")).not.toBe(ATTEMPT_KEY);
    expect(new Set(TRACK_IDS.map(finalAttemptKey)).size).toBe(TRACK_IDS.length);
  });

  it("reads back exactly, for its own track only, and drops stale or broken copies", () => {
    const a = { ...make(), picks: ["b"], index: 0 };
    a.picks = [a.questions[0].options[1].id];
    const raw = JSON.stringify(a);
    expect(parseFinalAttempt(raw, "quick-start", NOW + 1000)).toEqual(a);
    expect(parseFinalAttempt(raw, "next-steps", NOW)).toBeNull();
    expect(parseFinalAttempt(raw, "quick-start", NOW + 8 * 86_400_000)).toBeNull();
    expect(parseFinalAttempt(JSON.stringify({ ...a, picks: ["zz"] }), "quick-start", NOW)).toBeNull();
    expect(parseFinalAttempt("{", "quick-start", NOW)).toBeNull();
  });

  it("asks the configured number of questions", () => {
    for (const track of TRACK_IDS) {
      const attempt = makeFinalAttempt(resolveFinalBank(fixtureBank(track), values), track, lessonIdsOf(track), { rng: seededRng(1), now: NOW });
      expect(attempt?.questions.length).toBe(FINAL_QUIZ.questions[track]);
    }
  });

  it("lists the lessons to revisit: main lessons first, each once", () => {
    const qs = make().questions;
    const picks = qs.map((q, i) => (i < 3 ? q.options.find((o) => o.id !== q.correctOptionId)!.id : q.correctOptionId));
    const revisit = lessonsToRevisit({ questions: qs, picks });
    const mains = [...new Set(qs.slice(0, 3).map((q) => q.lessons[0]))];
    expect(revisit.slice(0, mains.length)).toEqual(mains);
    expect(new Set(revisit).size).toBe(revisit.length);
    expect(lessonsToRevisit({ questions: qs, picks: qs.map((q) => q.correctOptionId) })).toEqual([]);
  });
});

describe("results", () => {
  const r = (right: number, at: number, total = 12) => ({ right, total, at: NOW + at });

  it("passes at 80%: 10 of 12, 12 of 15", () => {
    expect(passMark(12)).toBe(10);
    expect(passMark(15)).toBe(12);
    expect(isPassed(r(9, 0))).toBe(false);
    expect(isPassed(r(10, 0))).toBe(true);
    expect(isPassed(r(11, 0, 15))).toBe(false);
    expect(isPassed(r(12, 0, 15))).toBe(true);
  });

  it("keeps the newest results and an older best, without duplicates", () => {
    const list = [r(12, 0), ...Array.from({ length: 12 }, (_, i) => r(5, i + 1)), r(5, 3)];
    const kept = pruneResults(list);
    expect(kept.length).toBe(FINAL_QUIZ.resultsKept + 1);
    expect(kept[0].at).toBe(NOW + 12);
    expect(kept.at(-1)).toEqual(r(12, 0));
    expect(pruneResults([r(12, 20), ...list]).length).toBe(FINAL_QUIZ.resultsKept);
  });

  it("merges two copies and finds what only the device has", () => {
    const server = { "quick-start": [r(8, 1)] };
    const device = { "quick-start": [r(8, 1), r(11, 2)], decisions: [r(13, 3, 15)] };
    expect(mergeFinalResults(server, device)).toEqual({ "quick-start": [r(11, 2), r(8, 1)], decisions: [r(13, 3, 15)] });
    expect(missingFrom(server, device)).toEqual([
      { trackId: "quick-start", result: r(11, 2) },
      { trackId: "decisions", result: r(13, 3, 15) },
    ]);
  });

  it("stores device results and the last attempt's ids, dropping anything malformed", () => {
    const device = addFinalResult({ ...emptyFinalDevice(), lastAsked: { "quick-start": ["x"] } }, "quick-start", r(10, 0));
    expect(parseFinalDevice(serializeFinalDevice(device))).toEqual(device);
    expect(parseFinalDevice(JSON.stringify({ version: 1, results: { "quick-start": [{ right: 13, total: 12, at: 1 }], nope: [r(1, 1)] } }))).toEqual(emptyFinalDevice());
  });

  it("gives one status: locked with lessons left, ready, passed (kept after starting the lessons again)", () => {
    const ids = lessonIdsOf("quick-start");
    let progress = emptyProgress();
    expect(finalStatus(ids, progress).state).toBe("locked");
    expect(finalStatus(ids, progress).remaining).toEqual(ids);
    for (const id of ids) progress = recordResult(progress, id, true, NOW);
    expect(finalStatus(ids, progress)).toMatchObject({ state: "ready", unlocked: true, remaining: [] });
    expect(finalStatus(ids, progress, [r(9, 0)])).toMatchObject({ state: "ready", passed: false, best: r(9, 0) });
    expect(finalStatus(ids, progress, [r(9, 5), r(11, 0)])).toMatchObject({ state: "passed", best: r(11, 0), last: r(9, 5) });
    expect(finalStatus(ids, emptyProgress(), [r(11, 0)])).toMatchObject({ state: "passed", unlocked: false });
  });
});

describe("final quiz results on the account", () => {
  it("checks what the browser sends", () => {
    expect(parseFinalResultBody({ trackId: "quick-start", right: 10, total: 12, at: NOW }, NOW)).toEqual({ trackId: "quick-start", result: { right: 10, total: 12, at: NOW } });
    expect(parseFinalResultBody({ trackId: "quick-start", right: 10, total: 12 }, NOW)?.result.at).toBe(NOW);
    expect(parseFinalResultBody({ trackId: "quick-start", right: 10, total: 15, at: NOW }, NOW)).toBeNull();
    expect(parseFinalResultBody({ trackId: "quick-start", right: 13, total: 12, at: NOW }, NOW)).toBeNull();
    expect(parseFinalResultBody({ trackId: "quick-start", right: -1, total: 12, at: NOW }, NOW)).toBeNull();
    expect(parseFinalResultBody({ trackId: "nope", right: 1, total: 12, at: NOW }, NOW)).toBeNull();
    expect(parseFinalResultBody({ trackId: "quick-start", right: 1, total: 12, at: NOW + 3 * 86_400_000 }, NOW)).toBeNull();
    expect(parseFinalResultsBody({ "quick-start": [{ right: 10, total: 12, at: NOW }, { right: 10, total: 9, at: NOW }], nope: [{ right: 1, total: 12, at: NOW }] }, NOW)).toEqual([
      { trackId: "quick-start", result: { right: 10, total: 12, at: NOW } },
    ]);
    expect(parseFinalResultsBody(undefined, NOW)).toEqual([]);
  });

  /** The store as Maps, like tests/account-learning.test.ts. */
  function memoryStore() {
    const rows: StoredFinalResult[] = [];
    let next = 0;
    const store: FinalQuizStore = {
      transaction: (work) =>
        work({
          lockUser: async () => {},
          listFinalResults: async () => rows.map((row) => ({ ...row })),
          insertFinalResults: async (_u, list) => {
            for (const { trackId, result } of list) rows.push({ id: String(next++), trackId, ...result });
          },
          deleteFinalResults: async (_u, ids) => {
            for (const id of ids) rows.splice(rows.findIndex((row) => row.id === id), 1);
          },
        }),
    };
    return { store, rows };
  }

  it("stores a resent result once and keeps the newest ten plus the best", async () => {
    const { store, rows } = memoryStore();
    const one = { trackId: "quick-start" as const, result: { right: 12, total: 12, at: NOW } };
    await saveFinalResults(store, "u", [one], TRACK_IDS);
    await saveFinalResults(store, "u", [one], TRACK_IDS);
    expect(rows.length).toBe(1);
    for (let i = 1; i <= 12; i++) await saveFinalResults(store, "u", [{ trackId: "quick-start", result: { right: 4, total: 12, at: NOW + i } }], TRACK_IDS);
    const results = await saveFinalResults(store, "u", [{ trackId: "decisions", result: { right: 12, total: 15, at: NOW } }], TRACK_IDS);
    expect(rows.filter((row) => row.trackId === "quick-start").length).toBe(FINAL_QUIZ.resultsKept + 1);
    expect(results["quick-start"]!.at(-1)).toEqual(one.result);
    expect(results.decisions).toEqual([{ right: 12, total: 15, at: NOW }]);
  });
});

describe("final quiz answers stay out of the subject gradebook", () => {
  it("no final quiz component records a gradebook answer", () => {
    const dir = path.join(ROOT, "components", "quiz", "final");
    for (const f of readdirSync(dir)) {
      const source = readFileSync(path.join(dir, f), "utf8");
      expect(source, f).not.toMatch(/recordQuizAnswer|sendQuizAnswer|useGradebook/);
    }
  });
});

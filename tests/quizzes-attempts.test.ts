// Quiz attempts: the shared question picker (synthetic banks, so these never
// depend on how many authored questions exist), option arranging, the saved
// attempt and the device history, plus the real kit over consecutive attempts.
import { describe, expect, it } from "vitest";
import { QUIZ, QUIZ_SELECTION } from "@/config/quiz";
import { seededRng } from "@/lib/game/sandbox";
import { advance, attemptScore, makeAttempt, parseAttempt, serializeAttempt, withPick, type QuizAttempt } from "@/lib/quizzes/attempt";
import { BANKS, availableKinds, choiceSection, choiceTrack, type Candidate, type SeenKeys } from "@/lib/quizzes/bank";
import { allGrades, emptyGradebook, parseGradebook } from "@/lib/quizzes/gradebook";
import { addResult, compareResults, emptyHistory, markSeen, parseHistory, serializeHistory, type QuizHistory } from "@/lib/quizzes/history";
import { getQuizKit } from "@/lib/quizzes/load";
import { arrangeOptions, buildRun, mixTargets, selectQuestions, seenWith } from "@/lib/quizzes/select";
import { KIND_SUBJECT, MIX_CHOICES, QUIZ_SUBJECTS, SUBJECT_TRACK, type Difficulty, type QuizKind, type QuizQuestion, type QuizSubject } from "@/lib/quizzes/types";

const kit = getQuizKit()!;
const NOW = Date.UTC(2026, 10, 13, 12);

function question(key: string, kind: QuizKind = "parts-make", extra: Partial<QuizQuestion> = {}): QuizQuestion {
  return {
    key,
    kind,
    subject: KIND_SUBJECT[kind],
    prompt: `Question ${key}?`,
    picture: { type: "facts", facts: [{ label: "Gold", value: "10" }] },
    options: [
      { id: "a", text: "Alpha" },
      { id: "b", text: "Bravo" },
      { id: "c", text: "Charlie" },
      { id: "d", text: "Delta" },
    ],
    correctOptionId: "c",
    explanation: "Charlie, because of the idea.",
    optionNotes: { a: "Alpha misses the idea.", b: "Bravo misses it too.", d: "Delta is for later." },
    ...extra,
  };
}

/** `n` candidates of a kind, keys `<kind>:<i>`, with the given difficulty. */
function bank(kind: QuizKind, n: number, difficulty: Difficulty = 1): Candidate[] {
  return Array.from({ length: n }, (_, i) => ({ question: question(`${kind}:${i}`, kind), kind, subject: KIND_SUBJECT[kind], difficulty }));
}

const EVEN = { 1: 1, 2: 1, 3: 1 } as const;
const keys = (list: { question: QuizQuestion }[]) => list.map((c) => c.question.key);

/** Seen keys after these questions were answered, oldest first in `rounds`. */
function seenAfter(rounds: QuizQuestion[][]): SeenKeys {
  let h = emptyHistory();
  for (const round of rounds) for (const q of round) h = markSeen(h, q.subject, q.key);
  return h.seen;
}

describe("selectQuestions", () => {
  it("never repeats a key, and a pool smaller than the run gives a shorter run", () => {
    const pool = [...bank("parts-make", 3), ...bank("parts-make", 3)];
    const run = selectQuestions(pool, { count: 5, mix: EVEN, rng: seededRng(1) });
    expect(keys(run).sort()).toEqual(["parts-make:0", "parts-make:1", "parts-make:2"]);
  });

  it("covers the objectives evenly: kinds in turns", () => {
    const pool = [...bank("parts-make", 10), ...bank("who-holds-it", 10)];
    for (const seed of [1, 2, 3]) {
      const run = selectQuestions(pool, { count: 6, mix: EVEN, rng: seededRng(seed) });
      expect(run.filter((c) => c.kind === "parts-make")).toHaveLength(3);
      expect(run.filter((c) => c.kind === "who-holds-it")).toHaveLength(3);
    }
  });

  it("spreads a mixed run across subjects before kinds", () => {
    const pool = [...bank("parts-make", 6), ...bank("who-holds-it", 6), ...bank("keep-interest", 6), ...bank("streak-gold", 6), ...bank("level-or-roll", 6)];
    const run = selectQuestions(pool, { count: 3, mix: EVEN, rng: seededRng(4) });
    expect(new Set(run.map((c) => c.subject)).size).toBe(3);
  });

  it("unseen questions outrank even spread, up to the kind cap: an uneven subject asks new ones first", () => {
    // Shop: one kind used up, the other with plenty unseen. The kind cap (one each) gives way once no other kind is left.
    const small = bank("common-cost", 2);
    const big = bank("sell-back", 10);
    const seen = seenAfter([small.map((c) => c.question)]);
    const run = selectQuestions([...small, ...big], { count: 3, seen, mix: EVEN, rng: seededRng(2) });
    expect(run.map((c) => c.kind).sort()).toEqual(["common-cost", "sell-back", "sell-back"]);
  });

  it("caps one kind (one template) at 1 of 5 while another kind has questions: a returning player who has seen every scenario", () => {
    const scenarioKeys = kit.advanced.filter((s) => s.subject === "game-decisions").map((s) => `${s.kind}:${s.id}`);
    expect(scenarioKeys.length).toBeGreaterThan(5);
    for (const seed of [1, 2, 3, 4]) {
      const run = buildRun(kit, "game-decisions", { rng: seededRng(seed), seen: { "game-decisions": scenarioKeys } });
      expect(run).toHaveLength(QUIZ.questionsPerRun);
      expect(run.filter((q) => q.kind === "spend-or-save").length, `seed ${seed}`).toBe(1);
      expect(new Set(run.map((q) => q.kind)).size, `seed ${seed}`).toBe(QUIZ.questionsPerRun);
    }
    // Gold has four templates: a run asks each once before any repeats (audit Q-2: three streak questions in one run).
    for (const seed of [1, 2, 3, 4]) {
      const run = buildRun(kit, "gold", { rng: seededRng(seed) });
      expect(run).toHaveLength(QUIZ.questionsPerRun);
      expect(new Set(run.map((q) => q.kind)).size, `gold seed ${seed}`).toBe(4);
    }
    // A subject with one kind still fills its run.
    expect(buildRun(kit, "traits", { rng: seededRng(1) })).toHaveLength(QUIZ.questionsPerRun);
  });

  it("consecutive attempts ask new questions until the pool is used, then the least recently seen", () => {
    const pool = [...bank("parts-make", 4), ...bank("who-holds-it", 4), ...bank("parts-make", 0)];
    const rounds: QuizQuestion[][] = [];
    for (let i = 0; i < 3; i++) {
      const run = selectQuestions(pool, { count: 3, seen: seenAfter(rounds), mix: EVEN, rng: seededRng(10 + i) });
      rounds.push(run.map((c) => c.question));
    }
    const [a, b, c] = rounds.map((r) => r.map((q) => q.key));
    // 8 questions: rounds 1 and 2 share none; round 3 takes the 2 never asked, then the oldest from round 1.
    expect(a.filter((k) => b.includes(k))).toEqual([]);
    const unseen = keys(pool).filter((k) => !a.includes(k) && !b.includes(k));
    expect(unseen).toHaveLength(2);
    // The kind cap may ask the oldest one before the second new one.
    expect(c.filter((k) => unseen.includes(k)).sort()).toEqual(unseen.sort());
    expect(a).toContain(c.find((k) => !unseen.includes(k)));
  });

  it("a new attempt differs from the last when the pool allows it", () => {
    const pool = [...bank("parts-make", 6), ...bank("who-holds-it", 6)];
    for (const seed of [1, 2, 3, 4, 5]) {
      const first = selectQuestions(pool, { count: 5, mix: EVEN, rng: seededRng(seed) });
      const next = selectQuestions(pool, { count: 5, seen: seenAfter([first.map((c) => c.question)]), mix: EVEN, rng: seededRng(seed + 100) });
      expect(keys(next).filter((k) => keys(first).includes(k))).toEqual([]);
    }
  });

  it("keeps the configured difficulty mix when the pool has each difficulty", () => {
    const pool = [...bank("item-slam", 6, 1), ...bank("item-flex", 6, 2), ...bank("item-carry", 6, 3)];
    const mix = QUIZ_SELECTION.difficultyMix.advanced;
    const want = mixTargets(5, mix);
    for (const seed of [1, 2, 3, 4]) {
      const run = selectQuestions(pool, { count: 5, mix, rng: seededRng(seed) });
      const got = { 1: 0, 2: 0, 3: 0 } as Record<Difficulty, number>;
      for (const c of run) got[c.difficulty]++;
      expect(got).toEqual(want);
    }
  });

  it("mixTargets splits a run by weight", () => {
    expect(mixTargets(5, { 1: 2, 2: 2, 3: 1 })).toEqual({ 1: 2, 2: 2, 3: 1 });
    expect(mixTargets(4, { 1: 1, 2: 1, 3: 1 })).toEqual({ 1: 2, 2: 1, 3: 1 });
    expect(mixTargets(3, { 1: 0, 2: 1, 3: 0 })).toEqual({ 1: 0, 2: 3, 3: 0 });
    expect(mixTargets(5, { 1: 0, 2: 0, 3: 0 })).toEqual({ 1: 0, 2: 0, 3: 0 });
  });

  it("seenWith counts a dropped attempt's questions as the most recent", () => {
    const seen = seenWith({ items: ["parts-make:9"] }, [question("parts-make:1"), question("parts-make:9")]);
    expect(seen.items).toEqual(["parts-make:9", "parts-make:1"]);
  });
});

describe("arrangeOptions", () => {
  it("shuffles the options, and the answer, explanation and notes still match by id", () => {
    const q = question("parts-make:x");
    const orders = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const a = arrangeOptions(q, seededRng(seed));
      orders.add(a.options.map((o) => o.id).join(""));
      expect(a.correctOptionId).toBe("c");
      expect(a.options.find((o) => o.id === a.correctOptionId)?.text).toBe("Charlie");
      expect(a.explanation).toBe(q.explanation);
      expect(a.optionNotes).toEqual(q.optionNotes);
      for (const id of Object.keys(a.optionNotes!)) expect(a.options.map((o) => o.id)).toContain(id);
      expect([...a.options].sort((x, y) => x.id.localeCompare(y.id))).toEqual(q.options);
    }
    expect(orders.size).toBeGreaterThan(5);
  });

  it("keeps a natural order when the question says so", () => {
    const q = question("common-cost:4", "common-cost", { keepOrder: true });
    expect(arrangeOptions(q, seededRng(7)).options).toEqual(q.options);
  });
});

describe("attempts on the real kit", () => {
  const subjects = (() => {
    const kinds = availableKinds(kit);
    return QUIZ_SUBJECTS.filter((s) => kinds.some((k) => KIND_SUBJECT[k] === s.id)).map((s) => s.id);
  })();

  /** Every distinct question a subject can ask: authored banks listed, generated ones drawn many times. */
  function poolOf(subject: QuizSubject): Set<string> {
    const out = new Set<string>();
    for (const kind of availableKinds(kit).filter((k) => KIND_SUBJECT[k] === subject)) {
      const b = BANKS[kind];
      if (b.source === "authored") for (const q of b.all(kit, seededRng(1))) out.add(q.key);
      else for (let s = 1; s <= 3000; s++) out.add(b.make(kit, seededRng(s))?.key ?? "");
    }
    out.delete("");
    return out;
  }

  it("consecutive attempts of each subject repeat a kind's question only once that kind's own pool is used", () => {
    // The kind cap (1 of 5) can hold back a kind with many new questions, so a small kind may repeat;
    // within each kind, new questions still come first.
    const kindOf = (key: string) => key.split(":")[0];
    for (const subject of subjects) {
      const all = [...poolOf(subject)];
      const pool = Math.min(all.length, QUIZ_SELECTION.recentPerSubject);
      const runs = Math.max(1, Math.floor(pool / QUIZ.questionsPerRun));
      let history = emptyHistory();
      const asked = new Set<string>();
      for (let i = 0; i < runs; i++) {
        const run = buildRun(kit, subject, { rng: seededRng(1000 + i), seen: history.seen });
        expect(run.length, `${subject} run ${i}`).toBe(Math.min(QUIZ.questionsPerRun, pool));
        // Advanced runs are shown easiest first, not in the order picked, so a kind's new question asked later in
        // the same run still counts as asked.
        const inRun = new Set(run.map((q) => q.key));
        for (const q of run) {
          if (asked.has(q.key)) {
            const left = all.filter((k) => kindOf(k) === kindOf(q.key) && !asked.has(k) && !inRun.has(k));
            expect(left, `${subject} run ${i}: ${q.key} repeated while its kind had new ones`).toEqual([]);
          }
          asked.add(q.key);
          history = markSeen(history, q.subject, q.key);
        }
      }
    }
  });

  it("each track's mix uses the same picker: new questions on the next attempt", () => {
    for (const choice of MIX_CHOICES) {
      const first = buildRun(kit, choice, { rng: seededRng(5) });
      const seen = seenAfter([first]);
      const next = buildRun(kit, choice, { rng: seededRng(6), seen });
      const pool = new Set([...subjects.filter((s) => SUBJECT_TRACK[s] === choiceTrack(choice)).flatMap((s) => [...poolOf(s)])]);
      if (pool.size >= first.length * 2) expect(next.filter((q) => first.some((f) => f.key === q.key))).toEqual([]);
      if (choiceSection(choice) === "advanced") {
        const levels = next.map((q) => q.difficulty ?? QUIZ_SELECTION.kindDifficulty[q.kind as keyof typeof QUIZ_SELECTION.kindDifficulty] ?? 2);
        expect(levels).toEqual([...levels].sort((a, b) => a - b));
      }
    }
  });

  it("generated keys name the variant asked, and each kind has more than one", () => {
    for (const kind of availableKinds(kit)) {
      const b = BANKS[kind];
      const qs = b.source === "authored" ? b.all(kit, seededRng(1)) : Array.from({ length: 60 }, (_, i) => b.make(kit, seededRng(i + 1))).filter((q): q is QuizQuestion => q !== null);
      for (const q of qs) expect(q.key.startsWith(`${kind}:`), q.key).toBe(true);
      if (b.source === "generated") expect(new Set(qs.map((q) => q.key)).size, kind).toBeGreaterThan(1);
    }
  });
});

describe("saved attempt", () => {
  const fresh = (seed = 3): QuizAttempt => makeAttempt(kit, "mixed", { rng: seededRng(seed), now: NOW, before: emptyGradebook() })!;

  it("is made once with the questions themselves, and resumes unchanged", () => {
    const a = fresh();
    expect(a.questions).toHaveLength(QUIZ.questionsPerRun);
    expect(a.index).toBe(0);
    const answered = withPick(a, 0, a.questions[0].options[1].id)!;
    const again = parseAttempt(serializeAttempt(answered), NOW + 60_000);
    expect(again).toEqual(answered);
    // Same questions, same option order, same pick.
    expect(again!.questions.map((q) => q.options.map((o) => o.id))).toEqual(a.questions.map((q) => q.options.map((o) => o.id)));
  });

  it("takes one pick per question, then moves on and finishes", () => {
    let a: QuizAttempt | null = fresh(4);
    for (let i = 0; i < QUIZ.questionsPerRun; i++) {
      const q = a!.questions[i];
      const picked: QuizAttempt = withPick(a!, i, q.correctOptionId)!;
      expect(withPick(picked, i, q.correctOptionId), "a second pick is refused").toBeNull();
      expect(advance(a!), "no moving on before an answer").toBe(a);
      a = advance(picked);
      if (i < QUIZ.questionsPerRun - 1) expect(a!.index).toBe(i + 1);
      else expect(a).toBeNull();
    }
    const done = fresh(4);
    expect(attemptScore({ questions: done.questions, picks: done.questions.map((q) => q.correctOptionId) })).toEqual({ right: 5, answered: 5, total: 5 });
  });

  it("drops a malformed, older-shape or stale attempt", () => {
    const a = withPick(fresh(5), 0, fresh(5).questions[0].correctOptionId)!;
    const bad = (change: (x: Record<string, unknown>) => void) => {
      const data = JSON.parse(serializeAttempt(a));
      change(data);
      return parseAttempt(JSON.stringify(data), NOW);
    };
    expect(parseAttempt(null, NOW)).toBeNull();
    expect(parseAttempt("{nope", NOW)).toBeNull();
    expect(parseAttempt("[]", NOW)).toBeNull();
    expect(bad((x) => (x.version = 0))).toBeNull();
    expect(bad((x) => (x.choice = "chess"))).toBeNull();
    expect(bad((x) => (x.questions = []))).toBeNull();
    expect(bad((x) => (x.picks = ["not-an-option"]))).toBeNull();
    expect(bad((x) => (x.index = 3))).toBeNull();
    expect(bad((x) => (x.index = -1))).toBeNull();
    expect(bad((x) => ((x.questions as QuizQuestion[])[1] = (x.questions as QuizQuestion[])[0]))).toBeNull();
    expect(bad((x) => ((x.questions as QuizQuestion[])[0].correctOptionId = "gone"))).toBeNull();
    expect(bad((x) => (((x.questions as QuizQuestion[])[0].picture as { type: string }).type = "hologram"))).toBeNull();
    expect(bad((x) => ((x.questions as QuizQuestion[])[0].options = [{ id: "a" }] as never))).toBeNull();
    expect(parseAttempt(serializeAttempt(a), NOW + (QUIZ_SELECTION.attemptMaxAgeDays + 1) * 86_400_000)).toBeNull();
    // A bad gradebook snapshot only loses the before-and-after, not the attempt.
    expect(bad((x) => (x.before = "junk"))?.before).toEqual(emptyGradebook());
  });
});

describe("device history", () => {
  it("keeps recent keys per subject, most recent first, without duplicates, capped", () => {
    let h: QuizHistory = emptyHistory();
    for (let i = 0; i < 5; i++) h = markSeen(h, "items", `parts-make:${i}`, 3);
    h = markSeen(h, "items", "parts-make:3", 3);
    expect(h.seen.items).toEqual(["parts-make:3", "parts-make:4", "parts-make:2"]);
  });

  it("adds results without erasing earlier ones, and compares by share right", () => {
    let h = addResult(emptyHistory(), "mixed", { right: 3, total: 5, at: 1 });
    h = addResult(h, "mixed", { right: 4, total: 5, at: 2 });
    expect(h.results.mixed).toEqual([
      { right: 4, total: 5, at: 2 },
      { right: 3, total: 5, at: 1 },
    ]);
    expect(compareResults({ right: 4, total: 5, at: 2 }, h.results.mixed![1])).toBe("better");
    expect(compareResults({ right: 2, total: 3, at: 2 }, { right: 4, total: 6, at: 1 })).toBe("same");
    expect(compareResults({ right: 1, total: 5, at: 2 }, undefined)).toBe("first");
  });

  it("round-trips and drops malformed parts", () => {
    const h = markSeen(addResult(emptyHistory(), "items", { right: 2, total: 5, at: 9 }), "items", "parts-make:1");
    expect(parseHistory(serializeHistory(h))).toEqual(h);
    expect(parseHistory("{bad")).toEqual(emptyHistory());
    expect(parseHistory(JSON.stringify({ version: 2, seen: { items: ["x"] } }))).toEqual(emptyHistory());
    const messy = parseHistory(
      JSON.stringify({ version: 1, seen: { items: ["a", 4, "a", ""], chess: ["b"] }, results: { mixed: [{ right: 6, total: 5, at: 1 }, { right: 1, total: 5, at: 2 }], nope: [] } }),
    );
    expect(messy).toEqual({ version: 1, seen: { items: ["a"] }, results: { mixed: [{ right: 1, total: 5, at: 2 }] } });
  });
});

describe("gradebook unchanged", () => {
  it("old saved books give identical grades", () => {
    const v1 = JSON.stringify({ version: 1, answers: { items: [true, true, false, true, true, true], gold: [false, true] } });
    const v2 = JSON.stringify({
      version: 2,
      answers: { shop: Array.from({ length: 8 }, (_, i) => ({ correct: i % 4 !== 0, at: 1000 + i })), augments: [{ correct: true, at: null }] },
    });
    const pick = (raw: string) => allGrades(parseGradebook(raw)).filter((g) => g.answered > 0).map((g) => [g.subject, g.correct, g.answered, g.letter]);
    expect(pick(v1)).toEqual([
      ["items", 5, 6, "A"],
      ["gold", 1, 2, null],
    ]);
    expect(pick(v2)).toEqual([
      ["shop", 6, 8, "A"],
      ["augments", 1, 1, null],
    ]);
  });
});

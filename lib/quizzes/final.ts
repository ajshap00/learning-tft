// The final quiz at the end of each lesson track: the questions one attempt
// asks, the attempt saved while it runs, the results kept per track and the
// one status every page shows. The banks themselves are checked in
// ./final-bank.ts (server and tests only: it loads the lesson registry).
// Pure functions: storage, lesson lists and the random source are passed in,
// so this runs in node tests, on the server and in the browser.
// Final quiz answers never touch the subject gradebook (lib/quizzes/gradebook.ts).
import { FINAL_QUIZ, QUIZ_SELECTION } from "@/config/quiz";
import type { Rng } from "@/lib/game/sandbox";
import { isCompleted, type Progress } from "@/lib/lessons/progress";
import { TRACK_IDS, type TrackId } from "@/lib/lessons/types";
import type { AttemptResult } from "./history";

// ---------------------------------------------------------------------------
// The bank

export const FINAL_KINDS = ["mechanic", "decision", "scenario", "why", "mistake"] as const;
export type FinalKind = (typeof FINAL_KINDS)[number];

/** One question with its placeholders filled; options in the bank's order until an attempt shuffles them. */
export type FinalQuestion = {
  /** Kebab-case, unique in its bank, never renamed. */
  id: string;
  /** Lesson ids of this track, 1 to 3; the first is the main lesson to revisit. */
  lessons: string[];
  kind: FinalKind;
  /** Questions sharing a group never appear in one attempt. */
  group?: string;
  question: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation: string;
  /** "Why not" notes on wrong options (option id to one sentence), shown after a wrong pick; absent on questions without them. */
  optionNotes?: Record<string, string>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

// ---------------------------------------------------------------------------
// Picking an attempt's questions

function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The questions for one attempt, or null when the pool cannot fill one.
 * 1. Every lesson of the track once, as the main lesson of one question:
 *    lessons with the fewest usable questions are served first, so a group
 *    spanning lessons cannot strand one.
 * 2. The rest from what is left, the least asked kind first, then the least
 *    asked lesson, so kinds and lessons stay balanced.
 * Never two questions of one group; questions in `avoid` (the previous
 * attempt on this device) are used only when nothing else fits. Ties are
 * broken by the seeded `rng`. The questions come out shuffled, each with its
 * options shuffled.
 */
export function selectFinalQuestions(
  pool: readonly FinalQuestion[],
  lessonIds: readonly string[],
  count: number,
  { rng, avoid = new Set<string>() }: { rng: Rng; avoid?: ReadonlySet<string> },
): FinalQuestion[] | null {
  const lessonSet = new Set(lessonIds);
  const usable = shuffle(
    pool.filter((q) => lessonSet.has(q.lessons[0])),
    rng,
  );
  const picked: FinalQuestion[] = [];
  const groups = new Set<string>();
  const kindCount = new Map<string, number>();
  const lessonCount = new Map<string, number>();
  const fits = (q: FinalQuestion) => !picked.includes(q) && !(q.group && groups.has(q.group));
  const take = (q: FinalQuestion) => {
    picked.push(q);
    if (q.group) groups.add(q.group);
    kindCount.set(q.kind, (kindCount.get(q.kind) ?? 0) + 1);
    lessonCount.set(q.lessons[0], (lessonCount.get(q.lessons[0]) ?? 0) + 1);
  };
  /** Lower is better: new before asked last time, then the least asked kind, then the least asked main lesson. Stable over the shuffled order. */
  const best = (candidates: FinalQuestion[]) =>
    candidates.reduce((a, b) => {
      const score = (q: FinalQuestion) => [avoid.has(q.id) ? 1 : 0, kindCount.get(q.kind) ?? 0, lessonCount.get(q.lessons[0]) ?? 0];
      const [sa, sb] = [score(a), score(b)];
      for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) return sb[i] < sa[i] ? b : a;
      return a;
    });

  const needed = Math.min(lessonIds.length, count);
  const open = new Set(lessonIds.slice(0, needed));
  while (open.size > 0) {
    const options = [...open].map((lesson) => ({ lesson, candidates: usable.filter((q) => q.lessons[0] === lesson && fits(q)) }));
    options.sort((a, b) => a.candidates.length - b.candidates.length);
    const { lesson, candidates } = options[0];
    if (candidates.length === 0) return null;
    take(best(candidates));
    open.delete(lesson);
  }
  while (picked.length < count) {
    const candidates = usable.filter(fits);
    if (candidates.length === 0) return null;
    take(best(candidates));
  }
  return shuffle(picked, rng).map((q) => ({ ...q, options: shuffle(q.options, rng) }));
}

// ---------------------------------------------------------------------------
// The attempt in progress, one per track on this device

export const FINAL_ATTEMPT_VERSION = 1;

/** Where a track's unfinished final quiz is saved (apart from the ordinary quiz's ATTEMPT_KEY, so neither replaces the other). */
export const finalAttemptKey = (track: TrackId) => `learning-tft:final-quiz-attempt:${track}`;

export type FinalAttempt = {
  version: typeof FINAL_ATTEMPT_VERSION;
  id: string;
  track: TrackId;
  /** The questions as asked, options already shuffled, so a resumed attempt shows exactly what it showed. */
  questions: FinalQuestion[];
  /** The option picked for each question answered so far, in order. */
  picks: string[];
  /** The question on screen: equal to picks.length, or one less while the answer's feedback shows. */
  index: number;
  startedAt: number;
};

/** A new attempt for `track`, or null when the pool cannot fill one. */
export function makeFinalAttempt(
  pool: readonly FinalQuestion[],
  track: TrackId,
  lessonIds: readonly string[],
  { rng, now, avoid, count = FINAL_QUIZ.questions[track] }: { rng: Rng; now: number; avoid?: ReadonlySet<string>; count?: number },
): FinalAttempt | null {
  const questions = selectFinalQuestions(pool, lessonIds, count, { rng, avoid });
  if (!questions) return null;
  const id = `${now.toString(36)}-${Math.floor(rng() * 2 ** 31).toString(36)}`;
  return { version: FINAL_ATTEMPT_VERSION, id, track, questions, picks: [], index: 0, startedAt: now };
}

function isFinalQuestion(q: unknown): q is FinalQuestion {
  if (!isRecord(q) || !text(q.id) || !text(q.question) || !text(q.explanation) || !FINAL_KINDS.includes(q.kind as FinalKind)) return false;
  if (!Array.isArray(q.lessons) || q.lessons.length === 0 || !q.lessons.every(text)) return false;
  if (!Array.isArray(q.options) || q.options.length < 2) return false;
  const ids = q.options.map((o) => (isRecord(o) && text(o.id) && text(o.text) ? o.id : null));
  if (ids.includes(null) || new Set(ids).size !== ids.length) return false;
  if (q.optionNotes !== undefined && (!isRecord(q.optionNotes) || !Object.values(q.optionNotes).every(text))) return false;
  return ids.includes(q.correctOptionId as string);
}

/**
 * Read a saved attempt for `track`: null when there is none, it is malformed,
 * for another track or version, or older than QUIZ_SELECTION.attemptMaxAgeDays
 * at `now` (null skips the age check, for a pure render).
 */
export function parseFinalAttempt(raw: string | null | undefined, track: TrackId, now: number | null): FinalAttempt | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data) || data.version !== FINAL_ATTEMPT_VERSION || data.track !== track || !text(data.id)) return null;
  const { questions, picks, index, startedAt } = data;
  if (typeof startedAt !== "number" || !Number.isFinite(startedAt)) return null;
  if (now !== null && (startedAt > now + 60_000 || now - startedAt > QUIZ_SELECTION.attemptMaxAgeDays * 86_400_000)) return null;
  if (!Array.isArray(questions) || questions.length === 0 || !questions.every(isFinalQuestion)) return null;
  if (new Set(questions.map((q) => q.id)).size !== questions.length) return null;
  if (!Array.isArray(picks) || picks.length > questions.length) return null;
  if (!picks.every((p, i) => typeof p === "string" && questions[i].options.some((o) => o.id === p))) return null;
  if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= questions.length) return null;
  if (picks.length !== index && picks.length !== index + 1) return null;
  return { version: FINAL_ATTEMPT_VERSION, id: data.id, track, questions, picks: picks as string[], index, startedAt };
}

/** The lessons to revisit after an attempt: each missed question's main lesson first (in the order missed), then its other lessons, each once. */
export function lessonsToRevisit(attempt: Pick<FinalAttempt, "questions" | "picks">): string[] {
  const missed = attempt.questions.filter((q, i) => attempt.picks[i] !== undefined && attempt.picks[i] !== q.correctOptionId);
  return [...new Set([...missed.map((q) => q.lessons[0]), ...missed.flatMap((q) => q.lessons.slice(1))])];
}

// ---------------------------------------------------------------------------
// Results, per track, on this device and (signed in) on the account

export const FINAL_RESULTS_KEY = "learning-tft:final-quiz:v1";

export type FinalResults = Partial<Record<TrackId, AttemptResult[]>>;

/** What this device keeps: each track's results (newest first) and the question ids its last attempt asked (device only). */
export type FinalDevice = { version: 1; results: FinalResults; lastAsked: Partial<Record<TrackId, string[]>> };

export function emptyFinalDevice(): FinalDevice {
  return { version: 1, results: {}, lastAsked: {} };
}

const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;

export function isFinalResult(value: unknown): value is AttemptResult {
  return isRecord(value) && whole(value.right) && whole(value.total) && value.total > 0 && value.right <= value.total && typeof value.at === "number" && Number.isFinite(value.at);
}

/** Share right of a result. */
const share = (r: AttemptResult) => r.right / r.total;

/** The lowest number right that passes `total` questions (12 needs 10, 15 needs 12). */
export function passMark(total: number, passShare: number = FINAL_QUIZ.passShare): number {
  return Math.ceil(total * passShare - 1e-9);
}

export function isPassed(result: AttemptResult, passShare: number = FINAL_QUIZ.passShare): boolean {
  return result.right >= passMark(result.total, passShare);
}

/** The best result: the highest share right, the earliest on a tie (when it was first reached). */
export function bestResult(list: readonly AttemptResult[]): AttemptResult | undefined {
  return list.reduce<AttemptResult | undefined>((b, r) => (!b || share(r) > share(b) || (share(r) === share(b) && r.at < b.at) ? r : b), undefined);
}

const resultKey = (r: AttemptResult) => `${r.at}:${r.right}:${r.total}`;

/**
 * A track's results as kept: duplicates dropped (same time and score, as a
 * resent result shows up), newest first, the newest `keep`, plus the best
 * when it is older and no kept result matches it, so "passed" never fades
 * out. Used on both sides.
 */
export function pruneResults(list: readonly AttemptResult[], keep: number = FINAL_QUIZ.resultsKept): AttemptResult[] {
  const seen = new Set<string>();
  const unique = list.filter(isFinalResult).filter((r) => {
    const key = resultKey(r);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const sorted = unique.map((r) => ({ right: r.right, total: r.total, at: r.at })).sort((a, b) => b.at - a.at);
  const kept = sorted.slice(0, keep);
  const best = bestResult(sorted);
  // A newer result with the same score already shows the best.
  if (best && !kept.some((r) => share(r) >= share(best))) kept.push(best);
  return kept;
}

/** Results from read JSON: known tracks only, well-formed results only, pruned. */
export function parseFinalResults(value: unknown): FinalResults {
  const out: FinalResults = {};
  if (!isRecord(value)) return out;
  for (const track of TRACK_IDS) {
    const list = value[track];
    const kept = Array.isArray(list) ? pruneResults(list) : [];
    if (kept.length > 0) out[track] = kept;
  }
  return out;
}

/** Read the stored device copy; anything malformed is dropped piece by piece. */
export function parseFinalDevice(raw: string | null | undefined): FinalDevice {
  const out = emptyFinalDevice();
  if (!raw) return out;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return out;
  }
  if (!isRecord(data) || data.version !== 1) return out;
  out.results = parseFinalResults(data.results);
  if (isRecord(data.lastAsked)) {
    for (const track of TRACK_IDS) {
      const list = data.lastAsked[track];
      if (Array.isArray(list)) out.lastAsked[track] = list.filter(text).slice(0, 50);
    }
  }
  return out;
}

export function serializeFinalDevice(device: FinalDevice): string {
  return JSON.stringify(device);
}

/** Two copies of the results put together, per track (union, pruned). Neither input is changed. */
export function mergeFinalResults(a: FinalResults, b: FinalResults): FinalResults {
  const out: FinalResults = {};
  for (const track of TRACK_IDS) {
    const list = pruneResults([...(a[track] ?? []), ...(b[track] ?? [])]);
    if (list.length > 0) out[track] = list;
  }
  return out;
}

/** The device copy with one finished attempt added to its track. */
export function addFinalResult(device: FinalDevice, track: TrackId, result: AttemptResult): FinalDevice {
  return { ...device, results: { ...device.results, [track]: pruneResults([result, ...(device.results[track] ?? [])]) } };
}

/** Results only the device has (missing from `server`), per track: what an upload must send. */
export function missingFrom(server: FinalResults, device: FinalResults): { trackId: TrackId; result: AttemptResult }[] {
  return TRACK_IDS.flatMap((trackId) => {
    const there = new Set((server[trackId] ?? []).map(resultKey));
    return (device[trackId] ?? []).filter((r) => !there.has(resultKey(r))).map((result) => ({ trackId, result }));
  });
}

// ---------------------------------------------------------------------------
// One status for every place that shows a track's final quiz

export type FinalStatus = {
  /** The track's lessons not finished yet, in course order. */
  remaining: string[];
  /** Every lesson done: the quiz can be taken. */
  unlocked: boolean;
  /** Any kept result passed (stays true after "Start again" on the lessons). */
  passed: boolean;
  best?: AttemptResult;
  /** The newest result. */
  last?: AttemptResult;
  /** "locked" (lessons left, never passed), "ready" (all lessons done, not passed yet) or "passed". */
  state: "locked" | "ready" | "passed";
};

export function finalStatus(lessonIds: readonly string[], progress: Progress, results: readonly AttemptResult[] = []): FinalStatus {
  const remaining = lessonIds.filter((id) => !isCompleted(progress, id));
  const passed = results.some((r) => isPassed(r));
  const best = bestResult(results);
  const last = [...results].sort((a, b) => b.at - a.at)[0];
  const unlocked = remaining.length === 0;
  return {
    remaining,
    unlocked,
    passed,
    ...(best ? { best } : {}),
    ...(last ? { last } : {}),
    state: passed ? "passed" : unlocked ? "ready" : "locked",
  };
}

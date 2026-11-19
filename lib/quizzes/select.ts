import { QUIZ, QUIZ_SELECTION } from "@/config/quiz";
import { seededRng, type Rng } from "@/lib/game/sandbox";
import { shuffle } from "@/lib/util/rng";
import { availableKinds, choiceSection, drawCandidates, kindInChoice, type Candidate, type RunChoice, type SeenKeys } from "./bank";
import { type Difficulty, type GeneratedKind, type QuizKind, type QuizKit, type QuizQuestion } from "./types";

/**
 * Picking an attempt's questions, the same way for every quiz (one subject,
 * Mixed, All advanced). Pure and seeded: the rng is passed in.
 *
 * For each place in the run, among the candidates not already taken:
 * 0. Kind cap: a kind (one question template) holds at most `QUIZ_SELECTION.maxKindShare` of the run (1 of 5) while
 *    another kind still has a candidate; past that, any kind (a one-kind subject still fills its run).
 * 1. Unseen first: a key in the device's recent list (SeenKeys) is used only
 *    when no unseen candidate is left. Then the least recently seen.
 * 2. Spread: the subject used least so far, then the kind (objective) used
 *    least, so the run takes the subjects and kinds in turns.
 * 3. Difficulty: one whose difficulty the run's mix still needs
 *    (`QUIZ_SELECTION.difficultyMix`).
 * 4. Otherwise at random: a subject first, then a kind, then a question (so a
 *    kind with many variants is not picked more often than one with few).
 * A pool smaller than the run gives a shorter run, never a repeat. Advanced
 * runs are then ordered easiest first; fundamentals keep the mixed order.
 */

const DIFFICULTIES: Difficulty[] = [1, 2, 3];

/** How many questions of each difficulty a run of `count` aims for, from weights (largest remainders round up, easier first on ties). */
export function mixTargets(count: number, weights: Readonly<Record<Difficulty, number>>): Record<Difficulty, number> {
  const total = DIFFICULTIES.reduce((sum, d) => sum + Math.max(0, weights[d] ?? 0), 0);
  const out = { 1: 0, 2: 0, 3: 0 } as Record<Difficulty, number>;
  if (total === 0 || count <= 0) return out;
  const raw = DIFFICULTIES.map((d) => ({ d, x: (count * Math.max(0, weights[d] ?? 0)) / total }));
  for (const { d, x } of raw) out[d] = Math.floor(x);
  let left = count - DIFFICULTIES.reduce((sum, d) => sum + out[d], 0);
  for (const { d } of [...raw].sort((a, b) => b.x - Math.floor(b.x) - (a.x - Math.floor(a.x)) || a.d - b.d)) {
    if (left <= 0) break;
    out[d]++;
    left--;
  }
  return out;
}

/** The questions for one run, in the order picked (see the rules above). */
export function selectQuestions(
  candidates: readonly Candidate[],
  { count, seen = {}, mix, rng }: { count: number; seen?: SeenKeys; mix: Readonly<Record<Difficulty, number>>; rng: Rng },
): Candidate[] {
  const unique = new Map<string, Candidate>();
  for (const c of candidates) if (!unique.has(c.question.key)) unique.set(c.question.key, c);
  // Shuffled once, so ties fall at random.
  let left = shuffle(rng, [...unique.values()]);
  const age = (c: Candidate) => {
    const i = (seen[c.subject] ?? []).indexOf(c.question.key);
    return i < 0 ? Infinity : i;
  };
  const targets = mixTargets(count, mix);
  const cap = Math.max(1, Math.ceil(count * QUIZ_SELECTION.maxKindShare));
  const chosen: Candidate[] = [];
  const subjects = new Map<string, number>();
  const kinds = new Map<string, number>();
  const levels = new Map<Difficulty, number>();
  // A random order of subjects and of kinds for this run, for ties.
  const subjectOrder = new Map(shuffle(rng, [...new Set(left.map((c) => c.subject))]).map((id, i) => [id, i]));
  const kindOrder = new Map(shuffle(rng, [...new Set(left.map((c) => c.kind))]).map((id, i) => [id, i]));
  const spread = (c: Candidate) => [subjects.get(c.subject) ?? 0, kinds.get(c.kind) ?? 0];
  const needed = (c: Candidate) => ((levels.get(c.difficulty) ?? 0) < targets[c.difficulty] ? 0 : 1);
  const tie = (c: Candidate) => [subjectOrder.get(c.subject)!, kindOrder.get(c.kind)!];
  const rank = (c: Candidate, fresh: boolean) => [...(fresh ? [] : [-age(c)]), ...spread(c), needed(c), ...tie(c)];
  const before = (a: number[], b: number[]) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
    return false;
  };

  while (chosen.length < count && left.length > 0) {
    const underCap = left.filter((c) => (kinds.get(c.kind) ?? 0) < cap);
    const pool = underCap.length > 0 ? underCap : left;
    const unseen = pool.filter((c) => age(c) === Infinity);
    const fresh = unseen.length > 0;
    let best: Candidate | null = null;
    let bestRank: number[] = [];
    for (const c of fresh ? unseen : pool) {
      const r = rank(c, fresh);
      if (!best || before(r, bestRank)) {
        best = c;
        bestRank = r;
      }
    }
    const pick = best!;
    chosen.push(pick);
    subjects.set(pick.subject, (subjects.get(pick.subject) ?? 0) + 1);
    kinds.set(pick.kind, (kinds.get(pick.kind) ?? 0) + 1);
    levels.set(pick.difficulty, (levels.get(pick.difficulty) ?? 0) + 1);
    left = left.filter((c) => c !== pick);
  }
  return chosen;
}

/** The question with its options shuffled, unless they keep a natural order (`keepOrder`). Ids, the answer and notes move with them. */
export function arrangeOptions(question: QuizQuestion, rng: Rng): QuizQuestion {
  return question.keepOrder ? question : { ...question, options: shuffle(rng, question.options) };
}

/** The question with its lesson: a scenario's own, else the kind's from the kit. */
function withLesson(kit: QuizKit, question: QuizQuestion): QuizQuestion {
  if (question.lesson) return question;
  const lesson = kit.lessons[question.kind as GeneratedKind];
  return lesson ? { ...question, lesson } : question;
}

/** The kinds a run choice can ask with this kit. */
export function runKinds(kit: QuizKit, choice: RunChoice): QuizKind[] {
  return availableKinds(kit).filter((k) => kindInChoice(k, choice));
}

/**
 * The questions for a run of `choice`: drawn from the banks, picked by
 * `selectQuestions` against the recent keys, advanced ones easiest first,
 * each with its lesson and its options arranged. Empty when the kit cannot
 * ask that choice.
 */
export function buildRun(
  kit: QuizKit,
  choice: RunChoice,
  { rng, seen = {}, count = QUIZ.questionsPerRun }: { rng: Rng; seen?: SeenKeys; count?: number },
): QuizQuestion[] {
  const kinds = runKinds(kit, choice);
  if (kinds.length === 0) return [];
  const section = choiceSection(choice);
  const candidates = drawCandidates(kit, kinds, { rng, seen, need: count });
  const chosen = selectQuestions(candidates, { count, seen, mix: QUIZ_SELECTION.difficultyMix[section], rng });
  // Array sort is stable, so equal difficulties keep their picked order.
  const ordered = section === "advanced" ? [...chosen].sort((a, b) => a.difficulty - b.difficulty) : chosen;
  return ordered.map((c) => arrangeOptions(withLesson(kit, c.question), rng));
}

/** A run with no history (tests and previews): the same seed gives the same run. */
export function makeRun(kit: QuizKit, choice: RunChoice, seed: number, count: number = QUIZ.questionsPerRun): QuizQuestion[] {
  return buildRun(kit, choice, { rng: seededRng(seed), count });
}

/** The recent keys with `questions` (an attempt just dropped) counted as the most recent, so starting over asks new ones. */
export function seenWith(seen: SeenKeys, questions: readonly QuizQuestion[]): SeenKeys {
  const out: Record<string, readonly string[]> = { ...seen };
  for (const q of questions) {
    out[q.subject] = [q.key, ...(out[q.subject] ?? []).filter((k) => k !== q.key)];
  }
  return out;
}

// Final quiz banks (content/quizzes/final/<track>.json): the checks a bank
// must pass before it is used, and its questions with {{placeholders}}
// filled the same way as lessons (lessonValues() in lib/lessons). Server and
// tests only: it loads the lesson registry. The browser gets the resolved
// questions (lib/quizzes/final-load.ts).
import { FINAL_QUIZ } from "@/config/quiz";
import { seededRng } from "@/lib/game/sandbox";
import { resolvePlaceholders, wordCount } from "@/lib/lessons";
import { LESSON_LIMITS } from "@/lib/lessons/types";
import type { TrackId } from "@/lib/lessons/types";
import { verifiedProblems } from "@/lib/sets/verified";
import { FINAL_KINDS, selectFinalQuestions, type FinalKind, type FinalQuestion } from "./final";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

const QUESTION_KEYS = new Set(["id", "lessons", "kind", "group", "question", "options", "correctOptionId", "explanation", "optionNotes"]);
const BANK_KEYS = new Set(["_verified", "track", "questions"]);
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Wording a question cannot use: answers that point at other answers, or at
 * where an answer sits (options are shuffled, so "the first option" or
 * "answer B" would be wrong half the time).
 */
const BANNED: { pattern: RegExp; why: string }[] = [
  { pattern: /\ball of the above\b/i, why: '"all of the above"' },
  { pattern: /\bnone of the above\b/i, why: '"none of the above"' },
  { pattern: /^\s*(?:both|neither)\s*[.!]?\s*$/i, why: 'an option that is only "both" or "neither" (it points at other options)' },
  { pattern: /\b(?:both|neither) (?:of )?(?:the )?(?:above|answers|options|choices|these|those)\b/i, why: '"both/neither of these" (points at other options)' },
  { pattern: /\b(?:both|neither) [A-D] (?:and|nor) [A-D]\b/, why: '"both A and B" (points at other options)' },
  { pattern: /\b(?:[Oo]ption|[Aa]nswer|[Cc]hoice)s? (?:[A-D]|\([a-dA-D]\))(?![\w-])/, why: "an option letter (options are shuffled)" },
  { pattern: /\b(?:first|second|third|fourth|last|top|bottom) (?:option|answer|choice)s?\b/i, why: "an option's position (options are shuffled)" },
  { pattern: /\b(?:options?|answers?|choices?) (?:above|below)\b/i, why: "an option's position (options are shuffled)" },
  { pattern: /\b(?:above|below) (?:options?|answers?|choices?)\b/i, why: "an option's position (options are shuffled)" },
];

export type FinalBankCheck = {
  /** The track's lesson ids in course order. */
  lessonIds: readonly string[];
  /** What a placeholder may name (lessonValues() in lib/lessons). */
  values: Record<string, unknown>;
  /** Fewest questions the bank must hold (FINAL_QUIZ.minPool for the track). */
  minPool: number;
  /** Fewest questions per lesson as its main lesson. */
  minPerLesson?: number;
  /** Questions one attempt asks; the bank must be able to fill one. */
  count: number;
};

/**
 * Everything wrong with a bank file for `track` (empty when it can be used).
 * Checks the shape, ids, lessons, options, placeholders, banned wording, the
 * pool size, that every lesson is the main lesson of enough questions, and
 * that an attempt can be made from it.
 */
export function finalBankProblems(raw: unknown, track: TrackId, check: FinalBankCheck): string[] {
  const problems: string[] = [];
  if (!isRecord(raw)) return ["the bank must be an object { _verified, track, questions }"];
  for (const key of Object.keys(raw)) if (!BANK_KEYS.has(key)) problems.push(`unknown field "${key}"`);
  for (const p of verifiedProblems(raw._verified)) problems.push(`_verified: ${p}`);
  if (raw.track !== track) problems.push(`"track" must be "${track}"`);
  if (!Array.isArray(raw.questions)) return [...problems, '"questions" must be a list'];

  const lessonSet = new Set(check.lessonIds);
  const ids = new Set<string>();
  const mainCount = new Map<string, number>(check.lessonIds.map((id) => [id, 0]));
  raw.questions.forEach((q: unknown, i: number) => {
    const at = isRecord(q) && text(q.id) ? `question "${q.id}"` : `question ${i + 1}`;
    const fail = (problem: string) => problems.push(`${at}: ${problem}`);
    if (!isRecord(q)) return fail("must be an object");
    for (const key of Object.keys(q)) if (!QUESTION_KEYS.has(key)) fail(`unknown field "${key}"`);
    if (!text(q.id) || !KEBAB.test(q.id)) fail('"id" must be kebab-case, like "interest-cap"');
    else if (ids.has(q.id)) fail("the id is used twice");
    else ids.add(q.id);

    if (!Array.isArray(q.lessons) || q.lessons.length < 1 || q.lessons.length > 3) fail('"lessons" must list 1 to 3 lesson ids');
    else {
      if (new Set(q.lessons).size !== q.lessons.length) fail('"lessons" lists a lesson twice');
      for (const id of q.lessons) if (typeof id !== "string" || !lessonSet.has(id)) fail(`"${String(id)}" is not a lesson of ${track}`);
      const main = q.lessons[0];
      if (typeof main === "string" && mainCount.has(main)) mainCount.set(main, mainCount.get(main)! + 1);
    }
    if (!FINAL_KINDS.includes(q.kind as FinalKind)) fail(`"kind" must be one of ${FINAL_KINDS.join(", ")}`);
    if (q.group !== undefined && !text(q.group)) fail('"group" must be a non-empty string when present');

    const texts: [string, unknown][] = [
      ["question", q.question],
      ["explanation", q.explanation],
    ];
    if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 4) fail('"options" must hold 3 or 4 answers');
    else {
      const optionIds = q.options.map((o: unknown) => (isRecord(o) && text(o.id) ? o.id : null));
      if (optionIds.includes(null)) fail("every option needs an id and text");
      if (new Set(optionIds).size !== optionIds.length) fail("two options share an id");
      q.options.forEach((o: unknown, j: number) => {
        if (!isRecord(o)) return;
        for (const key of Object.keys(o)) if (key !== "id" && key !== "text") fail(`option ${j + 1}: unknown field "${key}"`);
        texts.push([`option "${String(o.id)}"`, o.text]);
      });
      const optionTexts = q.options.map((o: unknown) => (isRecord(o) && typeof o.text === "string" ? o.text.trim().toLowerCase() : ""));
      if (new Set(optionTexts).size !== optionTexts.length) fail("two options say the same thing");
      if (!optionIds.includes(q.correctOptionId as string)) fail('"correctOptionId" must name one of the options');
      // "Why not" notes, the lesson checks' rules: wrong option ids only, one sentence each, within the sentence word limit once filled.
      if (q.optionNotes !== undefined) {
        if (!isRecord(q.optionNotes) || Object.keys(q.optionNotes).length === 0) fail('"optionNotes" must be an object of option id to note when present');
        else
          for (const [id, note] of Object.entries(q.optionNotes)) {
            const field = `optionNotes.${id}`;
            if (!optionIds.includes(id)) fail(`"${field}" names an option that is not in the question`);
            if (id === q.correctOptionId) fail(`"${field}" is the right answer; notes are for wrong options`);
            if (!text(note)) continue;
            let filled = note;
            try {
              filled = resolvePlaceholders(note, check.values);
            } catch {
              // Reported with the other texts below.
            }
            if (filled.trim().split(/(?<=[.?!])\s+/).length !== 1 || !/[.?!]$/.test(filled.trim())) fail(`"${field}" must be one sentence`);
            if (wordCount(filled) > LESSON_LIMITS.sentenceWords) fail(`"${field}" is over ${LESSON_LIMITS.sentenceWords} words`);
          }
        if (isRecord(q.optionNotes)) for (const [id, note] of Object.entries(q.optionNotes)) texts.push([`optionNotes.${id}`, note]);
      }
    }
    for (const [field, value] of texts) {
      if (!text(value)) {
        fail(`${field} must be non-empty text`);
        continue;
      }
      try {
        resolvePlaceholders(value, check.values);
      } catch (error) {
        fail(`${field}: ${(error as Error).message}`);
      }
      for (const { pattern, why } of BANNED) if (pattern.test(value)) fail(`${field} uses ${why}`);
    }
  });

  if (raw.questions.length < check.minPool) problems.push(`the bank holds ${raw.questions.length} questions; ${track} needs at least ${check.minPool}`);
  const per = check.minPerLesson ?? FINAL_QUIZ.minPerLesson;
  for (const [id, n] of mainCount) if (n < per) problems.push(`lesson "${id}" is the main lesson of ${n} questions; each lesson needs at least ${per}`);

  if (problems.length === 0) {
    const pool = resolveFinalBank(raw, check.values);
    // A few seeds: the groups and lessons must leave room for a full attempt every time.
    for (let seed = 1; seed <= 20; seed++) {
      const picked = selectFinalQuestions(pool, check.lessonIds, check.count, { rng: seededRng(seed) });
      if (!picked) {
        problems.push(`an attempt of ${check.count} questions covering every lesson cannot be made (too many questions share a group?)`);
        break;
      }
    }
  }
  return problems;
}

/** A checked bank's questions with every placeholder filled (call finalBankProblems first). */
export function resolveFinalBank(raw: unknown, values: Record<string, unknown>): FinalQuestion[] {
  const questions = (raw as { questions: Record<string, unknown>[] }).questions;
  const fill = (t: unknown) => resolvePlaceholders(String(t), values);
  return questions.map((q) => ({
    id: String(q.id),
    lessons: [...(q.lessons as string[])],
    kind: q.kind as FinalKind,
    ...(typeof q.group === "string" ? { group: q.group } : {}),
    question: fill(q.question),
    options: (q.options as { id: string; text: string }[]).map((o) => ({ id: o.id, text: fill(o.text) })),
    correctOptionId: String(q.correctOptionId),
    explanation: fill(q.explanation),
    ...(isRecord(q.optionNotes) ? { optionNotes: Object.fromEntries(Object.entries(q.optionNotes).map(([id, note]) => [id, fill(note)])) } : {}),
  }));
}

// Lesson replays (docs/lesson-content.md, "Replays"): when a player opens a
// lesson they have already finished, they get one of its replays: the same
// idea through fresh worked situations, fresh quick-check questions and, for
// some cards, a fresh small picture. The first visit is always the lesson
// itself. Content lives in content/lessons/replays/<track>/<lesson>.json.
//
// Every replay is checked by the same rules as the lessons (validateScenario,
// validateFigure, validateCheck, placeholders and sentence limits), so a broken
// replay file fails the build like a broken lesson. Server side only: the
// lesson page picks out one lesson's replays, so the files never reach a
// client bundle (see content/lessons/replays/index.ts).
import { rawReplays } from "@/content/lessons/replays";
import { verifiedProblems } from "@/lib/sets/verified";
import { validateFigure, type FigureSpec } from "./figures";
import { validateScenario, type LessonScenario } from "./scenarios";
import {
  TRACK_IDS,
  getLessons,
  lessonValues,
  sentenceChecker,
  textReader,
  validateCheck,
  wordCount,
  type Fail,
  type Lesson,
  type LessonCheck,
} from "./index";

/** How many replays a lesson carries, how many situations each, and how short its label is. */
export const REPLAY_LIMITS = {
  replays: { min: 3 },
  situations: { min: 1, max: 2 },
  /** The label is a subtle marker ("New situation: low health in stage 5"): under 8 words. */
  labelWords: 7,
} as const;

export interface LessonReplay {
  /** Unique within the lesson ("r1"). */
  id: string;
  /** The subtle marker shown while the replay is open: what is different this time. */
  label: string;
  /** 1 or 2 worked situations, the same shape as an Advanced lesson's (./scenarios). */
  situations: LessonScenario[];
  /** Fresh quick-check questions, as many as the lesson's own, none repeating another. */
  checks: LessonCheck[];
  /** Fresh small pictures for some cards, keyed by the card's heading; the same kind as the card's own. */
  figures?: Record<string, FigureSpec>;
}

type Rules = Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A question as compared for repeats: case, punctuation and spacing ignored. */
export const questionKey = (question: string) =>
  question.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();

/**
 * Validate one replay file against its (already validated) lesson and return
 * its replays with placeholders resolved. Throws an Error naming the lesson
 * and replay when anything is missing or invalid.
 */
export function validateReplayFile(raw: unknown, lessons: readonly Lesson[], rulesData: Rules = lessonValues()): { lessonId: string; replays: LessonReplay[] } {
  const fileLabel = isRecord(raw) && typeof raw.lessonId === "string" ? raw.lessonId : "(missing lessonId)";
  const fileFail: Fail = (problem) => {
    throw new Error(`Replays for "${fileLabel}": ${problem}`);
  };
  if (!isRecord(raw)) return fileFail("must be an object");
  const lesson = lessons.find((l) => l.id === raw.lessonId);
  if (!lesson) return fileFail(`"lessonId" must name a lesson`);
  if (raw.track !== lesson.track) fileFail(`"track" must be "${lesson.track}", the lesson's track`);
  for (const key of Object.keys(raw)) if (!["lessonId", "track", "replays", "verified"].includes(key)) fileFail(`unknown field "${key}"`);
  // Internal "last checked" metadata for npm run review-content (lib/sets/verified.ts); not part of the replays shown.
  if (raw.verified !== undefined) {
    const problems = verifiedProblems(raw.verified);
    if (problems.length > 0) fileFail(`"verified": ${problems.join("; ")}`);
  }
  if (!Array.isArray(raw.replays) || raw.replays.length < REPLAY_LIMITS.replays.min) {
    fileFail(`"replays" must be an array of at least ${REPLAY_LIMITS.replays.min} replays`);
  }

  const headings = new Map(lesson.sections.map((s) => [s.heading, s]));
  const questions = new Set(lesson.checks.map((c) => questionKey(c.question)));
  const situationIds = new Set((lesson.scenarios ?? []).map((s) => s.id));
  const replayIds = new Set<string>();

  const replays = (raw.replays as unknown[]).map((entry, n): LessonReplay => {
    const at = isRecord(entry) && typeof entry.id === "string" ? entry.id : `replays[${n}]`;
    const fail: Fail = (problem) => fileFail(`${at}: ${problem}`);
    const text = textReader(rulesData, fail);
    const sentences = sentenceChecker(fail);
    if (!isRecord(entry)) return fail("must be an object");
    for (const key of Object.keys(entry)) if (!["id", "label", "situations", "checks", "figures"].includes(key)) fail(`unknown field "${key}"`);

    const id = text(entry.id, "id");
    if (replayIds.has(id)) fail(`two replays have the id "${id}"`);
    replayIds.add(id);
    const label = text(entry.label, "label");
    if (wordCount(label) > REPLAY_LIMITS.labelWords) fail(`"label" must be under ${REPLAY_LIMITS.labelWords + 1} words`);

    const S = REPLAY_LIMITS.situations;
    if (!Array.isArray(entry.situations) || entry.situations.length < S.min || entry.situations.length > S.max) {
      fail(`"situations" must be an array of ${S.min} to ${S.max} situations`);
    }
    const situations = (entry.situations as unknown[]).map((s, i) =>
      validateScenario(s, `situations[${i}]`, fail, text, sentences, (spec, where) => validateFigure(spec, where, fail, text)),
    );
    for (const s of situations) {
      if (situationIds.has(s.id)) fail(`situation id "${s.id}" is used twice in this lesson`);
      situationIds.add(s.id);
    }

    if (!Array.isArray(entry.checks) || entry.checks.length !== lesson.checks.length) {
      fail(`"checks" must have ${lesson.checks.length} questions, as many as the lesson`);
    }
    const checks = (entry.checks as unknown[]).map((c, i) => {
      const check = validateCheck(c, `checks[${i}]`, fail, text);
      sentences(check.question, `checks[${i}].question`);
      sentences(check.explanation, `checks[${i}].explanation`);
      const key = questionKey(check.question);
      if (questions.has(key)) fail(`"checks[${i}]" repeats a question from the lesson or another replay`);
      questions.add(key);
      return check;
    });

    let figures: Record<string, FigureSpec> | undefined;
    if (entry.figures !== undefined) {
      if (!isRecord(entry.figures) || Object.keys(entry.figures).length === 0) fail(`"figures" must be an object of card pictures when present`);
      figures = {};
      for (const [heading, spec] of Object.entries(entry.figures as Record<string, unknown>)) {
        const section = headings.get(heading);
        if (!section) fail(`"figures" names "${heading}", which is not a card heading of the lesson`);
        const figure = validateFigure(spec, `figures["${heading}"]`, fail, text);
        if (!section.figure) fail(`"figures["${heading}"]" swaps a picture the card does not have`);
        if (section.figure.kind !== figure.kind) fail(`"figures["${heading}"]" must be the same kind as the card's own picture (${section.figure.kind})`);
        figures[heading] = figure;
      }
    }

    return { id, label, situations, checks, ...(figures ? { figures } : {}) };
  });

  return { lessonId: lesson.id, replays };
}

/** Validate every replay file; one file per lesson at most. Returns the replays by lesson id. */
export function validateReplayFiles(raws: readonly unknown[], lessons: readonly Lesson[], rulesData: Rules = lessonValues()): Record<string, LessonReplay[]> {
  const byLesson: Record<string, LessonReplay[]> = {};
  for (const raw of raws) {
    const { lessonId, replays } = validateReplayFile(raw, lessons, rulesData);
    if (byLesson[lessonId]) throw new Error(`Replays for "${lessonId}": two replay files for one lesson`);
    byLesson[lessonId] = replays;
  }
  return byLesson;
}

// Loaded lazily on first use, then cached, like the lessons.
let cache: Record<string, LessonReplay[]> | undefined;

function load(): Record<string, LessonReplay[]> {
  if (!cache) cache = validateReplayFiles(rawReplays, TRACK_IDS.flatMap((track) => getLessons(track)));
  return cache;
}

/** A lesson's replays in file order (an empty list when it has none), placeholders resolved. */
export function getReplays(lessonId: string): LessonReplay[] {
  return structuredClone(load()[lessonId] ?? []);
}

/** Every lesson id that has replays. */
export function lessonsWithReplays(): string[] {
  return Object.keys(load());
}

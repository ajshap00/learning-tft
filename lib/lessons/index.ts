// Lesson loader. Pure and synchronous: reads the static registry in
// content/lessons, validates every lesson, and fills {{placeholders}} from
// data/rules.json (plus the usual level timings from data/levelling.json as
// {{level6Round}} and so on). Safe to import from server and client components.
import { rawLessons, rawTracks } from "@/content/lessons";
import rules from "@/data/rules.json";
import { playerDamagePlaceholders } from "@/lib/game/player-damage";
import { getLevelling, levelTimingPlaceholders } from "@/lib/levelling";
import { verifiedProblems } from "@/lib/sets/verified";
import { validateFigure } from "./figures";
import { PICTURE_REGIONS, hasPictureRegion } from "./focus-regions";
import { ruleExamplePlaceholders } from "./rule-examples";
import { SCENARIO_COUNT, SITUATIONS_VISUAL, validateScenario, type LessonScenario } from "./scenarios";
import {
  LESSON_ICONS,
  LESSON_LIMITS,
  MAX_CHECKS,
  MIN_CHECKS,
  TRACK_IDS,
  TRACK_SHAPE,
  type CheckOption,
  type Lesson,
  type LessonCheck,
  type LessonIconName,
  type LessonSection,
  type LessonLink,
  type LessonTerm,
  type Track,
  type TrackId,
} from "./types";

export type { LessonScenario } from "./scenarios";
export type { CheckOption, Lesson, LessonCheck, LessonIconName, LessonLink, LessonSection, LessonTerm, Track, TrackId };
export { LESSON_ICONS, TRACK_IDS, TRACK_SHAPE };

type Rules = Record<string, unknown>;

const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;

/** Replace every {{key}} with rules[key]. Throws on an unknown key. */
export function resolvePlaceholders(text: string, rules: Rules): string {
  const resolved = text.replace(PLACEHOLDER, (_match, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(rules, key)) {
      throw new Error(`Unknown placeholder {{${key}}}`);
    }
    const value = rules[key];
    if (typeof value !== "number" && typeof value !== "string") {
      throw new Error(`Placeholder {{${key}}} is not a number or string`);
    }
    return String(value);
  });
  if (resolved.includes("{{") || resolved.includes("}}")) {
    throw new Error(`Malformed placeholder in "${text}"`);
  }
  return resolved;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Fails with a message about the content being checked. */
export type Fail = (problem: string) => never;
/** Reads a required text field and fills its {{placeholders}} (plus any extra values, such as a situation's own). */
export type TextReader = (value: unknown, field: string, extra?: Rules) => string;

/** Word count as the limits count it. */
export const wordCount = (value: string) => value.trim().split(/\s+/).length;

/** The text reader every lesson part uses: a non-empty string with its placeholders filled from rulesData. */
export function textReader(rulesData: Rules, fail: Fail): TextReader {
  return (value, field, extra) => {
    if (typeof value !== "string" || value.trim() === "") {
      return fail(`"${field}" must be a non-empty string`);
    }
    try {
      return resolvePlaceholders(value, extra ? { ...rulesData, ...extra } : rulesData);
    } catch (error) {
      return fail(`"${field}": ${(error as Error).message}`);
    }
  };
}

/** Fails when a sentence of the text runs past LESSON_LIMITS.sentenceWords. */
export function sentenceChecker(fail: Fail): (value: string, field: string) => void {
  return (value, field) => {
    for (const sentence of value.split(/(?<=[.?!])\s+/)) {
      if (wordCount(sentence) > LESSON_LIMITS.sentenceWords) fail(`"${field}" has a sentence over ${LESSON_LIMITS.sentenceWords} words`);
    }
  };
}

/** One quick-check question: a question, at least 2 options with unique ids, the right one among them, and why. */
export function validateCheck(raw: unknown, at: string, fail: Fail, text: TextReader): LessonCheck {
  if (!isRecord(raw)) return fail(`"${at}" must be an object`);
  const question = text(raw.question, `${at}.question`);
  if (!Array.isArray(raw.options) || raw.options.length < 2) {
    fail(`"${at}.options" must have at least 2 options`);
  }
  const seen = new Set<string>();
  const options: CheckOption[] = (raw.options as unknown[]).map((option, i) => {
    if (!isRecord(option)) return fail(`"${at}.options[${i}]" must be an object`);
    const optionId = text(option.id, `${at}.options[${i}].id`);
    if (seen.has(optionId)) fail(`duplicate option id "${optionId}" in ${at}`);
    seen.add(optionId);
    return { id: optionId, text: text(option.text, `${at}.options[${i}].text`) };
  });
  const correctOptionId = text(raw.correctOptionId, `${at}.correctOptionId`);
  if (!seen.has(correctOptionId)) {
    fail(`"${at}.correctOptionId" "${correctOptionId}" is not one of the options`);
  }
  const explanation = text(raw.explanation, `${at}.explanation`);
  const optionNotes = raw.optionNotes === undefined ? undefined : validateOptionNotes(raw.optionNotes, at, seen, correctOptionId, fail, text);
  return { question, options, correctOptionId, explanation, ...(optionNotes ? { optionNotes } : {}) };
}

/** A check's "why not" notes: keyed by wrong option ids only, each one sentence within LESSON_LIMITS.sentenceWords once filled. */
function validateOptionNotes(raw: unknown, at: string, optionIds: Set<string>, correctOptionId: string, fail: Fail, text: TextReader): Record<string, string> {
  if (!isRecord(raw) || Object.keys(raw).length === 0) return fail(`"${at}.optionNotes" must be an object of option id to note when present`);
  const notes: Record<string, string> = {};
  for (const [id, value] of Object.entries(raw)) {
    const field = `${at}.optionNotes.${id}`;
    if (!optionIds.has(id)) fail(`"${field}" names an option that is not in the check`);
    if (id === correctOptionId) fail(`"${field}" is the right answer; notes are for wrong options`);
    const note = text(value, field);
    if (note.trim().split(/(?<=[.?!])\s+/).length !== 1 || !/[.?!]$/.test(note.trim())) fail(`"${field}" must be one sentence`);
    if (wordCount(note) > LESSON_LIMITS.sentenceWords) fail(`"${field}" is over ${LESSON_LIMITS.sentenceWords} words`);
    notes[id] = note;
  }
  return notes;
}

/**
 * Validate one raw lesson object and return it with placeholders resolved.
 * Throws an Error naming the lesson id when anything is missing or invalid.
 */
export function validateLesson(raw: unknown, rulesData: Rules = rules): Lesson {
  const label =
    isRecord(raw) && typeof raw.id === "string" && raw.id.trim() !== ""
      ? raw.id
      : "(missing id)";
  const fail = (problem: string): never => {
    throw new Error(`Lesson "${label}": ${problem}`);
  };
  const text = textReader(rulesData, fail);

  if (!isRecord(raw)) fail("must be an object");
  const lesson = raw as Record<string, unknown>;

  const id = text(lesson.id, "id");
  if (!isTrackId(lesson.track)) fail(`"track" must be one of ${TRACK_IDS.join(", ")}`);
  const track = lesson.track as TrackId;
  const order = lesson.order;
  if (typeof order !== "number" || !Number.isInteger(order) || order < 1) {
    fail(`"order" must be a positive whole number`);
  }
  const L = LESSON_LIMITS;
  const shape = TRACK_SHAPE[track];
  const checkSentences = sentenceChecker(fail);

  const title = text(lesson.title, "title");
  if (wordCount(title) < L.titleWords.min || wordCount(title) > L.titleWords.max || title.length > L.titleChars) {
    fail(`"title" must be ${L.titleWords.min} to ${L.titleWords.max} words and at most ${L.titleChars} characters`);
  }
  const subtitle = text(lesson.subtitle, "subtitle");
  if (wordCount(subtitle) > L.subtitleWords || subtitle.length > L.subtitleChars) {
    fail(`"subtitle" must be at most ${L.subtitleWords} words and ${L.subtitleChars} characters`);
  }
  if (!LESSON_ICONS.includes(lesson.icon as LessonIconName)) fail(`"icon" must be one of ${LESSON_ICONS.join(", ")}`);
  const icon = lesson.icon as LessonIconName;
  // Internal "last checked" metadata for npm run review-content (lib/sets/verified.ts); never part of the lesson shown.
  if (lesson.verified !== undefined) {
    const problems = verifiedProblems(lesson.verified);
    if (problems.length > 0) fail(`"verified": ${problems.join("; ")}`);
  }
  const goal = text(lesson.goal, "goal");
  if (/^after\b/i.test(goal)) fail(`"goal" finishes "After this lesson you can ...", so leave that part out`);
  const visual = text(lesson.visual, "visual");
  const visualAlt = text(lesson.visualAlt, "visualAlt");
  const pictureTask = text(lesson.pictureTask, "pictureTask");

  if (!Array.isArray(lesson.sections) || lesson.sections.length < shape.sections.min || lesson.sections.length > shape.sections.max) {
    fail(`"sections" must be an array of ${shape.sections.min} to ${shape.sections.max} sections`);
  }
  const sections = (lesson.sections as unknown[]).map((raw, n): LessonSection => {
    const at = `sections[${n}]`;
    if (!isRecord(raw)) return fail(`"${at}" must be an object`);
    const heading = text(raw.heading, `${at}.heading`);
    if (wordCount(heading) > L.headingWords) fail(`"${at}.heading" must be at most ${L.headingWords} words`);
    const count = Array.isArray(raw.lines) ? raw.lines.length : 0;
    if (count < shape.linesPerSection.min || count > shape.linesPerSection.max) {
      fail(`"${at}.lines" must have ${shape.linesPerSection.min} to ${shape.linesPerSection.max} lines`);
    }
    const lines = (raw.lines as unknown[]).map((line, i) => text(line, `${at}.lines[${i}]`));
    lines.forEach((line, i) => checkSentences(line, `${at}.lines[${i}]`));
    let focus: string | undefined;
    if (raw.focus !== undefined) {
      if (typeof raw.focus !== "string" || !hasPictureRegion(visual, raw.focus)) {
        const names = Object.keys(PICTURE_REGIONS[visual] ?? {});
        fail(`"${at}.focus" must name a part of the "${visual}" picture${names.length ? ` (${names.join(", ")})` : ", which has none"}`);
      }
      focus = raw.focus as string;
    }
    return {
      heading,
      lines,
      ...(raw.figure === undefined ? {} : { figure: validateFigure(raw.figure, `${at}.figure`, fail, text) }),
      ...(focus ? { focus } : {}),
    };
  });

  let terms: LessonTerm[] | undefined;
  if (lesson.terms !== undefined) {
    if (!Array.isArray(lesson.terms) || lesson.terms.length === 0) fail(`"terms" must be a non-empty array when present`);
    terms = (lesson.terms as unknown[]).map((raw, n): LessonTerm => {
      const at = `terms[${n}]`;
      if (!isRecord(raw)) return fail(`"${at}" must be an object`);
      const term = text(raw.term, `${at}.term`);
      const meaning = text(raw.meaning, `${at}.meaning`);
      if (wordCount(meaning) > L.termMeaningWords) fail(`"${at}.meaning" must be under ${L.termMeaningWords + 1} words`);
      return { term, meaning };
    });
  }

  if (!Array.isArray(lesson.inGame) || lesson.inGame.length === 0) {
    fail(`"inGame" must be a non-empty array`);
  }
  const inGame = (lesson.inGame as unknown[]).map((line, i) => text(line, `inGame[${i}]`));
  inGame.forEach((line, i) => checkSentences(line, `inGame[${i}]`));
  const mistake = lesson.mistake === undefined ? undefined : text(lesson.mistake, "mistake");
  if (mistake) checkSentences(mistake, "mistake");

  let recap: string[] | undefined;
  if (lesson.recap !== undefined) {
    const count = Array.isArray(lesson.recap) ? lesson.recap.length : 0;
    if (count < L.recapItems.min || count > L.recapItems.max) fail(`"recap" must list ${L.recapItems.min} to ${L.recapItems.max} takeaways`);
    recap = (lesson.recap as unknown[]).map((line, i) => text(line, `recap[${i}]`));
    recap.forEach((line, i) => {
      if (wordCount(line) > L.recapWords) fail(`"recap[${i}]" must be at most ${L.recapWords} words`);
    });
  }

  let seeAlso: LessonLink | undefined;
  if (lesson.seeAlso !== undefined) {
    if (!isRecord(lesson.seeAlso)) fail(`"seeAlso" must be an object when present`);
    const link = lesson.seeAlso as Record<string, unknown>;
    const href = text(link.href, "seeAlso.href");
    if (!/^\/(?!\/)[^\s\\]*$/.test(href)) fail(`"seeAlso.href" must be a path on this site, starting with one "/"`);
    seeAlso = { label: text(link.label, "seeAlso.label"), href };
  }

  if (!Array.isArray(lesson.checks) || lesson.checks.length < MIN_CHECKS || lesson.checks.length > MAX_CHECKS) {
    fail(`"checks" must be an array of ${MIN_CHECKS} to ${MAX_CHECKS} questions`);
  }
  const checks = (lesson.checks as unknown[]).map((raw, n) => validateCheck(raw, `checks[${n}]`, fail, text));

  let buildsOn: string[] | undefined;
  if (lesson.buildsOn !== undefined) {
    if (!Array.isArray(lesson.buildsOn) || lesson.buildsOn.length === 0 || lesson.buildsOn.length > 4) fail(`"buildsOn" must list 1 to 4 lesson ids`);
    buildsOn = (lesson.buildsOn as unknown[]).map((v, i) => text(v, `buildsOn[${i}]`));
    if (buildsOn.includes(id)) fail(`"buildsOn" lists the lesson itself`);
  }

  // Worked situations: required exactly when the lesson's picture is its situations.
  let scenarios: LessonScenario[] | undefined;
  if (lesson.scenarios !== undefined || visual === SITUATIONS_VISUAL) {
    if (visual !== SITUATIONS_VISUAL) fail(`"scenarios" go only with "visual": "${SITUATIONS_VISUAL}"`);
    if (!Array.isArray(lesson.scenarios) || lesson.scenarios.length < SCENARIO_COUNT.min || lesson.scenarios.length > SCENARIO_COUNT.max) {
      fail(`"scenarios" must be an array of ${SCENARIO_COUNT.min} to ${SCENARIO_COUNT.max} situations`);
    }
    scenarios = (lesson.scenarios as unknown[]).map((raw, n) =>
      validateScenario(raw, `scenarios[${n}]`, fail, text, checkSentences, (spec, at) => validateFigure(spec, at, fail, text)),
    );
    if (new Set(scenarios.map((s) => s.id)).size !== scenarios.length) fail(`"scenarios" has two situations with the same id`);
  }

  return {
    id,
    track,
    order: order as number,
    title,
    subtitle,
    icon,
    goal,
    visual,
    visualAlt,
    pictureTask,
    sections,
    ...(terms ? { terms } : {}),
    inGame,
    ...(mistake ? { mistake } : {}),
    ...(recap ? { recap } : {}),
    ...(seeAlso ? { seeAlso } : {}),
    checks,
    ...(buildsOn ? { buildsOn } : {}),
    ...(scenarios ? { scenarios } : {}),
  };
}

/**
 * Validate a list of raw lessons. Also rejects duplicate lesson ids and
 * duplicate order numbers within a track. Returns lessons sorted by track
 * then order, with placeholders resolved.
 */
export function validateLessons(raws: unknown[], rulesData: Rules = rules): Lesson[] {
  const lessons = raws.map((raw) => validateLesson(raw, rulesData));
  const ids = new Set<string>();
  const orders = new Set<string>();
  for (const lesson of lessons) {
    if (ids.has(lesson.id)) {
      throw new Error(`Lesson "${lesson.id}": duplicate lesson id`);
    }
    ids.add(lesson.id);
    const orderKey = `${lesson.track}#${lesson.order}`;
    if (orders.has(orderKey)) {
      throw new Error(
        `Lesson "${lesson.id}": duplicate order ${lesson.order} in track "${lesson.track}"`,
      );
    }
    orders.add(orderKey);
  }
  for (const lesson of lessons) {
    for (const other of lesson.buildsOn ?? []) if (!ids.has(other)) throw new Error(`Lesson "${lesson.id}": "buildsOn" names an unknown lesson "${other}"`);
  }
  return lessons.sort((a, b) => {
    const byTrack = TRACK_IDS.indexOf(a.track) - TRACK_IDS.indexOf(b.track);
    return byTrack !== 0 ? byTrack : a.order - b.order;
  });
}

function validateTracks(raw: unknown, rulesData: Rules): Record<TrackId, Track> {
  if (!isRecord(raw)) throw new Error("tracks.json must be an object");
  const result = {} as Record<TrackId, Track>;
  for (const id of TRACK_IDS) {
    const entry = raw[id];
    const fail = (problem: string): never => {
      throw new Error(`Track "${id}": ${problem}`);
    };
    if (!isRecord(entry)) fail("missing from tracks.json");
    const track = entry as Record<string, unknown>;
    const text = (field: string): string => {
      const value = track[field];
      if (typeof value !== "string" || value.trim() === "") {
        return fail(`"${field}" must be a non-empty string`);
      }
      try {
        return resolvePlaceholders(value, rulesData);
      } catch (error) {
        return fail(`"${field}": ${(error as Error).message}`);
      }
    };
    const needs = track.needs === undefined ? undefined : text("needs");
    result[id] = {
      id,
      level: text("level"),
      levelLine: text("levelLine"),
      ...(needs ? { needs } : {}),
      title: text("title"),
      description: text("description"),
      finishTitle: text("finishTitle"),
      finishMessage: text("finishMessage"),
    };
  }
  return result;
}

/**
 * Everything a lesson placeholder can name: rules.json, the level timings, the
 * loss damage per stage and the worked examples from rules.json (star
 * multipliers, copies left in the pool, copies still needed).
 */
export function lessonValues(): Rules {
  return { ...rules, ...levelTimingPlaceholders(getLevelling()), ...playerDamagePlaceholders(), ...ruleExamplePlaceholders() };
}

// Loaded lazily on first use, then cached. Validation errors surface on the
// first call rather than at import time.
let cache: { lessons: Lesson[]; tracks: Record<TrackId, Track> } | undefined;

function load() {
  if (!cache) {
    cache = {
      lessons: validateLessons(rawLessons, lessonValues()),
      tracks: validateTracks(rawTracks, lessonValues()),
    };
  }
  return cache;
}

function copyLesson(lesson: Lesson): Lesson {
  return {
    ...lesson,
    sections: lesson.sections.map((section) => ({
      ...section,
      lines: [...section.lines],
      ...(section.figure ? { figure: structuredClone(section.figure) } : {}),
    })),
    ...(lesson.terms ? { terms: lesson.terms.map((term) => ({ ...term })) } : {}),
    inGame: [...lesson.inGame],
    ...(lesson.recap ? { recap: [...lesson.recap] } : {}),
    ...(lesson.seeAlso ? { seeAlso: { ...lesson.seeAlso } } : {}),
    checks: lesson.checks.map((check) => ({ ...check, options: check.options.map((o) => ({ ...o })), ...(check.optionNotes ? { optionNotes: { ...check.optionNotes } } : {}) })),
    ...(lesson.buildsOn ? { buildsOn: [...lesson.buildsOn] } : {}),
    ...(lesson.scenarios ? { scenarios: structuredClone(lesson.scenarios) } : {}),
  };
}

export function getTrack(id: TrackId): Track {
  const track = load().tracks[id];
  if (!track) throw new Error(`Unknown track "${id}"`);
  return { ...track };
}

/** Lessons in a track, sorted by order, placeholders resolved. */
export function getLessons(track: TrackId): Lesson[] {
  return load()
    .lessons.filter((lesson) => lesson.track === track)
    .map(copyLesson);
}

/** Every lesson ID in the course (IDs are unique across tracks), e.g. to check what a browser sends. */
export function allLessonIds(): Set<string> {
  return new Set(load().lessons.map((lesson) => lesson.id));
}

export function getLesson(track: TrackId, lessonId: string): Lesson | undefined {
  const lesson = load().lessons.find((l) => l.track === track && l.id === lessonId);
  return lesson ? copyLesson(lesson) : undefined;
}

/**
 * A link to a lesson by its id alone (ids are unique across tracks, see
 * validateLessons): its title and URL with the right track, or undefined.
 */
export function lessonLink(lessonId: string): { href: string; title: string } | undefined {
  const lesson = load().lessons.find((l) => l.id === lessonId);
  return lesson ? { href: `/lessons/${lesson.track}/${lesson.id}`, title: lesson.title } : undefined;
}

/** The lesson after lessonId in the same track, or undefined after the last. */
export function getNextLesson(track: TrackId, lessonId: string): Lesson | undefined {
  const lessons = getLessons(track);
  const index = lessons.findIndex((l) => l.id === lessonId);
  return index === -1 ? undefined : lessons[index + 1];
}

/** Whether optionId answers the lesson's question at `questionIndex` (the first by default). */
export function isCorrect(lesson: Lesson, optionId: string, questionIndex = 0): boolean {
  return lesson.checks[questionIndex]?.correctOptionId === optionId;
}

/** Whether a track id is known (for route params). */
export function isTrackId(value: unknown): value is TrackId {
  return typeof value === "string" && (TRACK_IDS as readonly string[]).includes(value);
}

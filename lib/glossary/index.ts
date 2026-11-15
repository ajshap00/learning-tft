// Glossary loader: reads content/glossary.json, checks it, fills
// {{placeholders}} from data/rules.json (the same mechanism as the lessons)
// and links each word to the lesson that teaches it. Pure and synchronous.
import raw from "@/content/glossary.json";
import rules from "@/data/rules.json";
import { TRACK_IDS, getLessons, resolvePlaceholders } from "@/lib/lessons";

export type GlossaryEntry = {
  term: string;
  /** Stable page anchor, e.g. "word-slow-roll". */
  anchor: string;
  alsoCalled: string[];
  meaning: string;
  /** A short example, for a word whose meaning alone isn't enough; null for most words. */
  example: string | null;
  group: string;
  lesson: { title: string; href: string } | null;
  see: { term: string; anchor: string }[];
};

export type Glossary = {
  groups: { name: string; entries: GlossaryEntry[] }[];
  count: number;
};

export type LessonRef = { id: string; track: string; title: string };

/** Words that must never appear in a definition (no rank talk, see CLAUDE.md). */
export const BANNED_WORDS = /\b(rank|ranked|ranking|mmr|elo|lp|ladder|climb|climbing|matchmaking)\b/i;

/** A definition is one or two short sentences. */
export const MAX_MEANING_WORDS = 40;

export function glossaryAnchor(term: string): string {
  const slug = term
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `word-${slug}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function strings(value: unknown, where: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((v) => typeof v !== "string" || v.trim() === "")) {
    throw new Error(`${where} must be a list of non-empty strings`);
  }
  return value as string[];
}

/**
 * Check the raw glossary and return it grouped, in file order. Throws on a
 * duplicate term (or a term repeated as another word's "also called"), an
 * unknown group, a `see` that names no term or itself, a `lessonId` with no
 * lesson, a missing or over-long meaning, rank words, or a bad placeholder.
 */
export function validateGlossary(
  data: unknown,
  lessons: LessonRef[],
  rulesData: Record<string, unknown> = rules,
): Glossary {
  if (!isRecord(data) || !Array.isArray(data.terms)) throw new Error("Glossary: needs a terms list");
  const groups = strings(data.groups, "Glossary groups");
  if (groups.length === 0) throw new Error("Glossary: needs at least one group");
  const lessonById = new Map(lessons.map((l) => [l.id, l]));

  const names = new Map<string, string>();
  const claim = (name: string, owner: string) => {
    const key = name.toLowerCase();
    const taken = names.get(key);
    if (taken !== undefined) throw new Error(`Glossary: "${name}" appears twice (${taken} and ${owner})`);
    names.set(key, owner);
  };

  const parsed = data.terms.map((entry, index) => {
    if (!isRecord(entry) || typeof entry.term !== "string" || entry.term.trim() === "") {
      throw new Error(`Glossary: entry ${index + 1} needs a term`);
    }
    const term = entry.term;
    const fail = (problem: string): never => {
      throw new Error(`Glossary "${term}": ${problem}`);
    };
    claim(term, term);
    const alsoCalled = strings(entry.alsoCalled, `Glossary "${term}" alsoCalled`);
    for (const other of alsoCalled) claim(other, term);

    if (typeof entry.meaning !== "string" || entry.meaning.trim() === "") fail("needs a meaning");
    let meaning = "";
    try {
      meaning = resolvePlaceholders(entry.meaning as string, rulesData);
    } catch (error) {
      fail((error as Error).message);
    }
    if (meaning.split(/\s+/).length > MAX_MEANING_WORDS) fail(`meaning is over ${MAX_MEANING_WORDS} words`);
    if (BANNED_WORDS.test(meaning) || BANNED_WORDS.test(term)) fail("uses rank words");

    let example: string | null = null;
    if (entry.example !== undefined) {
      if (typeof entry.example !== "string" || entry.example.trim() === "") fail("example must be a non-empty string");
      try {
        example = resolvePlaceholders(entry.example as string, rulesData);
      } catch (error) {
        fail((error as Error).message);
      }
      if ((example ?? "").split(/\s+/).length > MAX_MEANING_WORDS) fail(`example is over ${MAX_MEANING_WORDS} words`);
      if (BANNED_WORDS.test(example ?? "")) fail("example uses rank words");
    }

    if (typeof entry.group !== "string" || !groups.includes(entry.group)) {
      fail(`group must be one of ${groups.join(", ")}`);
    }

    let lesson: GlossaryEntry["lesson"] = null;
    if (entry.lessonId !== undefined) {
      const found = typeof entry.lessonId === "string" ? lessonById.get(entry.lessonId) : undefined;
      if (!found) fail(`no lesson "${String(entry.lessonId)}"`);
      else lesson = { title: found.title, href: `/lessons/${found.track}/${found.id}` };
    }

    return {
      term,
      anchor: glossaryAnchor(term),
      alsoCalled,
      meaning,
      example,
      group: entry.group as string,
      lesson,
      seeNames: strings(entry.see, `Glossary "${term}" see`),
    };
  });

  const byTerm = new Map(parsed.map((p) => [p.term, p]));
  const anchors = new Set<string>();
  const entries: GlossaryEntry[] = parsed.map(({ seeNames, ...entry }) => {
    if (anchors.has(entry.anchor)) throw new Error(`Glossary "${entry.term}": anchor ${entry.anchor} clashes`);
    anchors.add(entry.anchor);
    const see = seeNames.map((name) => {
      const target = byTerm.get(name);
      if (!target) throw new Error(`Glossary "${entry.term}": see "${name}" is not a term`);
      if (name === entry.term) throw new Error(`Glossary "${entry.term}": sees itself`);
      return { term: target.term, anchor: target.anchor };
    });
    return { ...entry, see };
  });

  return {
    groups: groups
      .map((name) => ({ name, entries: entries.filter((e) => e.group === name) }))
      .filter((g) => g.entries.length > 0),
    count: entries.length,
  };
}

let cached: Glossary | null = null;

/** The site's glossary, checked once. */
export function getGlossary(): Glossary {
  if (!cached) {
    const lessons = TRACK_IDS.flatMap((track) =>
      getLessons(track).map((l) => ({ id: l.id, track, title: l.title })),
    );
    cached = validateGlossary(raw, lessons);
  }
  return cached;
}

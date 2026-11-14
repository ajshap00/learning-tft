// "Learn it" links on the cheat sheet, derived from the lessons' own `terms`
// lists (the words each lesson teaches) instead of a hand-typed table. Pure:
// the page passes in the lessons in course order (lib/search/server.ts).
import type { Glossary, GlossaryEntry } from "@/lib/glossary";
import { normalize } from "./match";

export type LessonLinkTarget = { title: string; href: string };
export type LessonWithTerms = LessonLinkTarget & { terms?: { term: string }[] };

/** A comparable key for a taught word: normalized, each word without a plural "s" ("item parts" = "item part"). */
export function termKey(term: string): string {
  return normalize(term)
    .split(" ")
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .join(" ");
}

/** Every key a term answers to: the whole term and, for a list like "2-star, 3-star", each part. */
function termKeys(term: string): string[] {
  const parts = term.split(/,\s*/).filter(Boolean);
  return [...new Set([term, ...(parts.length > 1 ? parts : [])].map(termKey))];
}

/** Taught word -> the first lesson (in the order given, so course order) whose `terms` list it. */
export function lessonTermIndex(lessons: LessonWithTerms[]): Map<string, LessonLinkTarget> {
  const index = new Map<string, LessonLinkTarget>();
  for (const lesson of lessons) {
    for (const { term } of lesson.terms ?? []) {
      for (const key of termKeys(term)) if (!index.has(key)) index.set(key, { title: lesson.title, href: lesson.href });
    }
  }
  return index;
}

/** The lesson a lesson's `terms` give for a word or any of its other names, if any. */
function taughtBy(names: string[], index: Map<string, LessonLinkTarget>): LessonLinkTarget | null {
  for (const name of names) {
    for (const key of termKeys(name)) {
      const hit = index.get(key);
      if (hit) return hit;
    }
  }
  return null;
}

/**
 * The glossary with a lesson on every word a lesson teaches. A word's own
 * `lessonId` (already resolved by lib/glossary) wins; the lessons' `terms`
 * fill the words without one. `derived` counts the links added.
 */
export function withLessonLinks(glossary: Glossary, index: Map<string, LessonLinkTarget>): { glossary: Glossary; derived: number } {
  let derived = 0;
  const groups = glossary.groups.map((group) => ({
    ...group,
    entries: group.entries.map((entry): GlossaryEntry => {
      if (entry.lesson) return entry;
      const lesson = taughtBy([entry.term, ...entry.alsoCalled], index);
      if (!lesson) return entry;
      derived += 1;
      return { ...entry, lesson };
    }),
  }));
  return { glossary: { ...glossary, groups }, derived };
}

/**
 * The lesson for a concept word (a section's topic, such as "trait"): the
 * glossary word's lesson when the glossary has the word, else the lesson
 * whose `terms` list it, else null.
 */
export function lessonForWord(word: string, glossary: Glossary, index: Map<string, LessonLinkTarget>): LessonLinkTarget | null {
  const key = termKey(word);
  for (const group of glossary.groups) {
    for (const entry of group.entries) {
      if ([entry.term, ...entry.alsoCalled].some((name) => termKeys(name).includes(key)) && entry.lesson) return entry.lesson;
    }
  }
  return index.get(key) ?? null;
}

import "server-only";

import { existsSync } from "node:fs";
import path from "node:path";
import type { Glossary } from "@/lib/glossary";
import { TRACK_IDS, getLessons, lessonLink } from "@/lib/lessons";
import type { AugmentExamplesFile } from "@/lib/lessons/augment-choice";
import { loadSetFile } from "@/lib/sets";
import type { CheatSheet } from "@/lib/sets/cheat-sheet";
import type { SetAugment, SetDetails, SetLookup } from "@/lib/sets/lookup";
import { buildSearchIndex } from "./build";
import { lessonForWord, lessonTermIndex, withLessonLinks, type LessonLinkTarget } from "./lesson-links";
import { toPayload, type SearchPayload } from "./match";

const hasSetFile = (setNumber: number, name: string) => existsSync(path.join(process.cwd(), "data", "sets", String(setNumber), name));

/** The family of an augment id: the part before the first underscore ("DA", "TFT9"). */
const family = (id: string) => id.split("_")[0];

/**
 * The set's augments for the cheat sheet search, by name. The set details keep
 * every augment Data Dragon lists, which includes augments from earlier sets
 * under their old ids. The hand-checked augment examples
 * (data/sets/<set>/augment-examples.json) show which id families this set
 * uses, so only those are kept, minus that file's avoid list; one entry per
 * name (a few augments repeat a name per unit). Without that file, every
 * augment the details list is kept.
 */
export function setAugments(setNumber: number, lookup: SetLookup): SetAugment[] {
  if (!hasSetFile(setNumber, "set-details.json")) return [];
  const ids = Object.keys(loadSetFile<SetDetails>("set-details.json", setNumber).augments ?? {});
  const examples = hasSetFile(setNumber, "augment-examples.json") ? loadSetFile<AugmentExamplesFile>("augment-examples.json", setNumber) : null;
  const families = examples ? new Set(Object.keys(examples.augments ?? {}).map(family)) : null;
  const avoid = new Set(examples?.avoid ?? []);
  const byName = new Map<string, SetAugment>();
  for (const id of ids) {
    if (avoid.has(id) || (families && families.size > 0 && !families.has(family(id)))) continue;
    const augment = lookup.augment(id);
    if (!augment || !augment.description || byName.has(augment.name)) continue;
    byName.set(augment.name, augment);
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Every lesson in course order, with its link and taught words. */
function lessonsWithTerms() {
  return TRACK_IDS.flatMap((track) =>
    getLessons(track).flatMap((lesson) => {
      const link = lessonLink(lesson.id);
      return link ? [{ ...link, terms: lesson.terms }] : [];
    }),
  );
}

/** The concept word each cheat sheet topic is about, for its "Learn it" link. */
const TOPIC_WORDS = { items: "item part", traits: "trait", units: "role", levels: "level", augments: "augment" } as const;

export type CheatSheetReference = {
  /** The glossary with lesson links filled in from the lessons' taught words. */
  glossary: Glossary;
  /** How many glossary words got a link from the lessons' taught words. */
  derivedLinks: number;
  /** The search index (compact, sent to the browser). */
  search: SearchPayload;
  /** "Learn it" links per topic, where a lesson teaches the topic's word. */
  topics: Record<keyof typeof TOPIC_WORDS, LessonLinkTarget | null>;
};

/** Everything the cheat sheet's search and lesson links need, built on the server. */
export function cheatSheetReference(setNumber: number, lookup: SetLookup | null, sheet: CheatSheet | null, baseGlossary: Glossary): CheatSheetReference {
  const taught = lessonTermIndex(lessonsWithTerms());
  const { glossary, derived } = withLessonLinks(baseGlossary, taught);
  const augments = lookup ? setAugments(setNumber, lookup) : [];
  const topics = Object.fromEntries(
    Object.entries(TOPIC_WORDS).map(([topic, word]) => [topic, lessonForWord(word, glossary, taught)]),
  ) as CheatSheetReference["topics"];
  return { glossary, derivedLinks: derived, search: toPayload(buildSearchIndex({ sheet, augments, glossary })), topics };
}

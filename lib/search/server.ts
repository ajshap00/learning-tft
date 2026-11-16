import "server-only";

import { existsSync } from "node:fs";
import path from "node:path";
import type { Glossary } from "@/lib/glossary";
import { TRACK_IDS, getLessons, lessonLink } from "@/lib/lessons";
import type { AugmentExamplesFile } from "@/lib/lessons/augment-choice";
import { loadSetFile } from "@/lib/sets";
import type { CheatSheet } from "@/lib/sets/cheat-sheet";
import type { SetAugment, SetDetails, SetLookup } from "@/lib/sets/lookup";
import { buildSearchIndex, type ItemShorthand } from "./build";
import { lessonForWord, lessonTermIndex, withLessonLinks, type LessonLinkTarget } from "./lesson-links";
import { toPayload, type SearchPayload } from "./match";

const hasSetFile = (setNumber: number, name: string) => existsSync(path.join(process.cwd(), "data", "sets", String(setNumber), name));

/**
 * The set's augments for the cheat sheet search, by name: the set details'
 * `augmentPool` (the augments the set's pool holds; Data Dragon's list also
 * keeps earlier sets' augments), minus the hand-checked augment examples'
 * avoid list (data/sets/<set>/augment-examples.json), one entry per name (a
 * few augments repeat a name per unit). A set without a pool shows none.
 */
export function setAugments(setNumber: number, lookup: SetLookup): SetAugment[] {
  if (!hasSetFile(setNumber, "set-details.json")) return [];
  const pool = loadSetFile<SetDetails>("set-details.json", setNumber).augmentPool?.ids ?? [];
  const examples = hasSetFile(setNumber, "augment-examples.json") ? loadSetFile<AugmentExamplesFile>("augment-examples.json", setNumber) : null;
  const avoid = new Set(examples?.avoid ?? []);
  const byName = new Map<string, SetAugment>();
  for (const id of pool) {
    if (avoid.has(id)) continue;
    const augment = lookup.augment(id);
    if (!augment || !augment.description || byName.has(augment.name)) continue;
    byName.set(augment.name, augment);
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Shorthand players type for the set's items (data/sets/<set>/search-aliases.json, keyed by item id): lower case,
 * without the shorthand the search works out itself. A set without the file has none. Throws on a malformed file.
 */
export function itemShorthand(setNumber: number): ItemShorthand {
  if (!hasSetFile(setNumber, "search-aliases.json")) return {};
  const items = loadSetFile<{ items?: unknown }>("search-aliases.json", setNumber).items;
  if (typeof items !== "object" || items === null || Array.isArray(items)) throw new Error("search-aliases.json: \"items\" must be an object");
  return Object.fromEntries(
    Object.entries(items).map(([id, list]) => {
      if (!Array.isArray(list) || list.length === 0 || list.some((a) => typeof a !== "string" || a !== a.toLowerCase().trim() || a === "")) {
        throw new Error(`search-aliases.json: "${id}" must list lower-case shorthand`);
      }
      return [id, list as string[]];
    }),
  );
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
const TOPIC_WORDS = { items: "component", traits: "trait", units: "role", levels: "level", augments: "augment" } as const;

export type CheatSheetReference = {
  /** The glossary with lesson links filled in from the lessons' taught words. */
  glossary: Glossary;
  /** How many glossary words got a link from the lessons' taught words. */
  derivedLinks: number;
  /** The search index (compact, sent to the browser). */
  search: SearchPayload;
  /** "Learn it" links per topic, where a lesson teaches the topic's word. */
  topics: Record<keyof typeof TOPIC_WORDS, LessonLinkTarget | null>;
  /** Item shorthand by item id, for the recipe picker's finder (the search has it in its entries). */
  shorthand: ItemShorthand;
};

/** Everything the cheat sheet's search and lesson links need, built on the server. */
export function cheatSheetReference(setNumber: number, lookup: SetLookup | null, sheet: CheatSheet | null, baseGlossary: Glossary): CheatSheetReference {
  const taught = lessonTermIndex(lessonsWithTerms());
  const { glossary, derived } = withLessonLinks(baseGlossary, taught);
  const augments = lookup ? setAugments(setNumber, lookup) : [];
  const topics = Object.fromEntries(
    Object.entries(TOPIC_WORDS).map(([topic, word]) => [topic, lessonForWord(word, glossary, taught)]),
  ) as CheatSheetReference["topics"];
  const shorthand = itemShorthand(setNumber);
  return { glossary, derivedLinks: derived, search: toPayload(buildSearchIndex({ sheet, augments, glossary, shorthand })), topics, shorthand };
}

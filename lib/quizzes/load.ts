import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import levelOrRoll from "@/content/quizzes/level-or-roll.json";
import rules from "@/data/rules.json";
import { getRecommendedBoards } from "@/lib/boards";
import { unitEffects } from "@/lib/boards/derive";
import { generateLayout, layoutUnit, type Layout, type LayoutUnit } from "@/lib/boards/positioning";
import { getLesson, lessonValues } from "@/lib/lessons";
import type { TrackId } from "@/lib/lessons/types";
import { augmentChoiceView } from "@/lib/lessons/augment-examples";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, toUnitView, type Catalog, type ItemView, type UnitView } from "@/lib/sets/catalog";
import type { SetLookup } from "@/lib/sets/lookup";
import { optionText, resolveScenarioText, scenarioTraitsOn, validateAdvancedQuiz, xpToNext, type AdvancedCatalogue, type AdvancedQuizFile, type AdvancedScenario } from "./advanced";
import { offeredSubjects } from "./bank";
import { reviewLessons, type ReviewLessons } from "./hub";
import { toQuizKit, validateScenarios, type KitExtras } from "./kit";
import { KIND_LESSON, type GeneratedKind, type QuizKit, type QuizScenarioData, type QuizSubject } from "./types";

/** What a quiz text placeholder may name: data/rules.json plus the lesson values (level timings and the like, lib/lessons `lessonValues`). */
const textValues = () => ({ ...lessonValues(), ...rules });

/** Each kind's lesson title and link, for those whose lesson exists. */
export function quizLessons(): QuizKit["lessons"] {
  const out: QuizKit["lessons"] = {};
  for (const [kind, { track, id }] of Object.entries(KIND_LESSON) as [GeneratedKind, (typeof KIND_LESSON)[GeneratedKind]][]) {
    const lesson = getLesson(track, id);
    if (lesson) out[kind] = { title: lesson.title, href: `/lessons/${track}/${id}` };
  }
  return out;
}

const lessonExists = (track: string, id: string) => Boolean(getLesson(track as TrackId, id));

/** The set's units (with a picture) and items as views, for the advanced scenarios. */
function setViews(lookup: SetLookup, catalog: Catalog) {
  const units = new Map<string, UnitView>(catalog.units.map((u) => [u.id, u]));
  for (const u of lookup.setUnits()) if (!units.has(u.id) && (u.iconUrl || u.imageUrl)) units.set(u.id, toUnitView(u, lookup));
  const items = new Map<string, ItemView>([...catalog.components, ...catalog.recipes, ...catalog.radiants, ...catalog.artifacts].map((i) => [i.id, i]));
  return { units, items };
}

/** What the advanced scenario checks need: the current set's pictured units and items, and the lessons. */
export function advancedCatalogue(lookup: SetLookup, catalog: Catalog = getCatalog(lookup)): AdvancedCatalogue {
  const { units, items } = setViews(lookup, catalog);
  return {
    unit: (id) => {
      const u = units.get(id);
      if (!u) return null;
      // Team spaces and trait bonus from the unit's own trait text, as the boards page counts them.
      const { slots, bonus } = unitEffects(u, catalog.traits);
      return {
        name: u.name,
        traits: lookup.unit(id)?.traits ?? [],
        ...(u.role ? { role: u.role } : {}),
        ...(u.recommendedItems ? { usualItems: u.recommendedItems.map((r) => r.id) } : {}),
        ...(slots > 1 ? { slots } : {}),
        ...(Object.keys(bonus).length > 0 ? { bonus } : {}),
      };
    },
    item: (id) => {
      const i = items.get(id);
      return i
        ? {
            id: i.id,
            name: i.name,
            isComponent: i.isComponent,
            ...(i.category ? { category: i.category } : {}),
            recipe: i.recipe ? [i.recipe[0].id, i.recipe[1].id] : null,
            ...(i.stats ? { stats: i.stats } : {}),
            ...(i.radiantOf ? { radiantOf: { id: i.radiantOf.id } } : {}),
          }
        : null;
    },
    trait: (id) => {
      const t = lookup.trait(id);
      return t ? { name: t.name, breakpoints: t.breakpoints } : null;
    },
    lessonExists,
  };
}

/**
 * data/sets/<set>/advanced-quiz.json, checked (`validateAdvancedQuiz`) against
 * the set data, the lessons and data/rules.json. A file with any problem is
 * not used and the problems are returned (and logged by the kit); the tests
 * fail on them. No file: no problems and no scenarios.
 */
export function loadAdvancedQuiz(setNumber: number, lookup: SetLookup): { file: AdvancedQuizFile | null; problems: string[]; cat: AdvancedCatalogue } {
  const cat = advancedCatalogue(lookup);
  const where = path.join(process.cwd(), "data", "sets", String(setNumber), "advanced-quiz.json");
  if (!existsSync(where)) return { file: null, problems: [], cat };
  // Read fresh (like augment-examples.json), so an edit shows without restarting the dev server.
  const file = JSON.parse(readFileSync(where, "utf8")) as AdvancedQuizFile;
  const problems = validateAdvancedQuiz(file, cat, textValues());
  return { file: problems.length === 0 ? file : null, problems, cat };
}

/** A scenario's units as the positioning rules read them (stars and items included), or null when one is not in the set data. */
export function scenarioUnits(s: Pick<AdvancedScenario, "board">, lookup: SetLookup, catalog: Catalog = getCatalog(lookup)): LayoutUnit[] | null {
  const { units, items } = setViews(lookup, catalog);
  const placed = s.board.map((p) => {
    const unit = units.get(p.unitId);
    const held = (p.itemIds ?? []).map((id) => items.get(id));
    return unit && held.every(Boolean) ? layoutUnit(unit, held as ItemView[], catalog.traits, { slots: unitEffects(unit, catalog.traits).slots, stars: p.stars }) : null;
  });
  return placed.every(Boolean) ? (placed as LayoutUnit[]) : null;
}

/**
 * Where a scenario's units stand: placed by our positioning rules
 * (lib/boards/positioning) from the units, their stars and items, on the
 * scenario's `carrySide` (left when not given), with its named `carry` as the
 * carry when it is on the board. Null when a unit or item is
 * not in the set data (the file's checks report it).
 */
export function scenarioLayout(s: Pick<AdvancedScenario, "board" | "carrySide" | "carry">, lookup: SetLookup, catalog: Catalog = getCatalog(lookup)): Layout | null {
  const units = scenarioUnits(s, lookup, catalog);
  // The scenario's named carry leads the layout when it stands on the board holding damage items (lib/boards/positioning `carryIndex`).
  return units ? generateLayout(units, { ...(s.carrySide ? { side: s.carrySide } : {}), carryId: s.carry ?? null }) : null;
}

/** The advanced scenarios as kit values, with the units and items they picture. */
export function advancedExtras(setNumber: number, lookup: SetLookup): NonNullable<KitExtras["advanced"]> {
  const { file, problems, cat } = loadAdvancedQuiz(setNumber, lookup);
  if (problems.length > 0) console.error(`advanced-quiz.json for set ${setNumber} has problems and is not used:\n${problems.join("\n")}`);
  if (!file) return { scenarios: [], units: [], items: [] };
  const views = setViews(lookup, getCatalog(lookup));
  const unitIds = new Set<string>();
  const itemIds = new Set<string>();
  const values = textValues();
  const scenarios = file.scenarios.map((s): QuizScenarioData => {
    const text = (t: string) => resolveScenarioText(t, s, cat, values);
    for (const p of s.board) {
      unitIds.add(p.unitId);
      for (const id of p.itemIds ?? []) itemIds.add(id);
    }
    for (const b of s.bench ?? []) unitIds.add(b.unitId);
    for (const id of [...(s.components ?? []), ...(s.items ?? [])]) itemIds.add(id);
    for (const o of s.options) {
      if (o.unitId) unitIds.add(o.unitId);
      if (o.itemId) itemIds.add(o.itemId);
    }
    const lesson = getLesson(s.lesson.track as TrackId, s.lesson.id)!;
    const layout = scenarioLayout(s, lookup)!;
    return {
      id: s.id,
      kind: s.kind,
      subject: s.subject,
      difficulty: s.difficulty,
      facts: {
        round: s.facts.round,
        level: s.facts.level,
        health: s.facts.health,
        gold: s.facts.gold,
        streak: s.facts.streak ?? 0,
        ...(s.facts.xp !== undefined ? { xp: { have: s.facts.xp, need: xpToNext(s.facts.level, rules)! } } : {}),
      },
      board: s.board.map((p, i) => ({ unitId: p.unitId, row: layout.placements[i].row, col: layout.placements[i].col, stars: p.stars, itemIds: p.itemIds ?? [] })),
      bench: (s.bench ?? []).map((b) => ({ unitId: b.unitId, stars: b.stars })),
      components: s.components ?? [],
      items: s.items ?? [],
      traitsOn: scenarioTraitsOn(s.board, cat).map((t) => ({ name: t.name, count: t.count, iconUrl: lookup.trait(t.id)?.imageUrl ?? null })),
      prompt: text(s.prompt),
      context: text(s.context),
      options: s.options.map((o) => ({
        id: o.id,
        text: optionText(o, s, cat, values),
        ...(o.itemId ? { itemId: o.itemId } : {}),
        ...(o.unitId ? { unitId: o.unitId } : {}),
        note: text(o.note),
      })),
      answer: s.answer,
      explanation: text(s.explanation),
      takeaway: text(s.takeaway),
      lesson: { title: lesson.title, href: `/lessons/${s.lesson.track}/${s.lesson.id}` },
    };
  });
  return {
    scenarios,
    units: [...unitIds].flatMap((id) => views.units.get(id) ?? []),
    items: [...itemIds].flatMap((id) => views.items.get(id) ?? []),
  };
}

/** The quiz kit for the current set, or null when its data was never downloaded. */
export function getQuizKit(): QuizKit | null {
  const setNumber = currentSetNumber();
  const lookup = getSetLookup(setNumber);
  if (!lookup) return null;
  return toQuizKit(getCatalog(lookup), validateScenarios(levelOrRoll, textValues()), rules, {
    shopOdds: lookup.shopOdds(),
    augments: augmentChoiceView(setNumber, lookup),
    boards: getRecommendedBoards(setNumber)?.boards ?? [],
    advanced: advancedExtras(setNumber, lookup),
    lessons: quizLessons(),
    roleRules: lookup.roleRules(),
  });
}

/**
 * For the learning report on Profile, from one kit: the subjects the quizzes
 * page offers for the current set (bank.ts `offeredSubjects`), so its next
 * step is always a subject /quizzes can start, and each subject's lesson to
 * read again (hub.ts `reviewLessons`). Nothing without set data.
 */
export function getReportQuizzes(): { subjects: QuizSubject[]; lessons: ReviewLessons } {
  const kit = getQuizKit();
  return kit ? { subjects: offeredSubjects(kit), lessons: reviewLessons(kit) } : { subjects: [], lessons: {} };
}

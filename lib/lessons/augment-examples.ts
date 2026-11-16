import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import rules from "@/data/rules.json";
import type { MetaBoardsFile } from "@/lib/boards";
import { unitEffects } from "@/lib/boards/derive";
import { loadSetFile } from "@/lib/sets";
import { getCatalog, toUnitView, type UnitView } from "@/lib/sets/catalog";
import { PLACEHOLDER_AUGMENT_ICON, type SetDetails, type SetLookup } from "@/lib/sets/lookup";
import {
  DEFAULT_AUGMENT_QUESTION,
  SLOTS,
  fitInput,
  fitOf,
  plays,
  traitCounts,
  validateAugmentExamples,
  type AugmentCardView,
  type AugmentChoiceView,
  type AugmentExamplesFile,
  type ExamplesCatalogue,
  type Slot,
} from "./augment-choice";

const setFile = (setNumber: number, name: string) => path.join(process.cwd(), "data", "sets", String(setNumber), name);

/** What the checks need from the set data and the saved boards. */
export function examplesCatalogue(lookup: SetLookup, details: SetDetails | null, boards: MetaBoardsFile | null): ExamplesCatalogue {
  const catalog = getCatalog(lookup);
  const items = [...catalog.components, ...catalog.recipes, ...catalog.radiants, ...catalog.artifacts];
  return {
    augment: (id) => {
      const augment = lookup.augment(id);
      const saved = details?.augments?.[id];
      if (!augment) return null;
      return {
        name: augment.name,
        tier: augment.tier,
        text: saved?.text ?? augment.description ?? "",
        placeholderIcon: !augment.imageUrl || PLACEHOLDER_AUGMENT_ICON.test(saved?.icon ?? ""),
        rounds: details?.augmentPool?.rounds?.[id] ?? null,
      };
    },
    unit: (id) => {
      const unit = lookup.unit(id);
      if (!unit || unit.traits.length === 0) return null;
      // Team spaces from the unit's own trait text, as the boards page counts them (lib/boards/derive).
      const view = catalog.units.find((u) => u.id === id);
      const slots = view ? unitEffects(view, catalog.traits).slots : 1;
      return { traits: unit.traits, name: unit.name, ...(slots > 1 ? { slots } : {}) };
    },
    trait: (id) => {
      const trait = lookup.trait(id);
      return trait ? { name: trait.name, breakpoints: trait.breakpoints } : null;
    },
    traitNames: catalog.traits.map((t) => t.name),
    unitNames: catalog.units.map((u) => u.name),
    itemNames: [...new Set(items.map((i) => i.name))],
    boardUnits: (id) => {
      const board = boards?.boards.find((b) => b.id === id);
      if (!board) return null;
      return new Set([
        ...board.units.map((u) => u.unit),
        ...(board.guide?.early ?? []).map((e) => e.unit),
        ...(board.guide?.lateUpgrades ?? []).map((u) => u.unit),
      ]);
    },
    boardStyle: (id) => {
      const style = boards?.boards.find((b) => b.id === id)?.guide?.style;
      return style ? { kind: style.kind, ...(style.level !== undefined ? { level: style.level } : {}) } : null;
    },
  };
}

/**
 * data/sets/<set>/augment-examples.json, checked (`validateAugmentExamples`)
 * against the set data, the saved boards and data/rules.json. A file with
 * any problem is not used and the problems are returned; the tests fail on
 * them. No file: no problems and no examples.
 */
export function loadAugmentExamples(setNumber: number, lookup: SetLookup): { file: AugmentExamplesFile | null; problems: string[]; cat: ExamplesCatalogue | null } {
  const file = setFile(setNumber, "augment-examples.json");
  if (!existsSync(file)) return { file: null, problems: [], cat: null };
  const data = JSON.parse(readFileSync(file, "utf8")) as AugmentExamplesFile;
  const details = existsSync(setFile(setNumber, "set-details.json")) ? loadSetFile<SetDetails>("set-details.json", setNumber) : null;
  const boards = existsSync(setFile(setNumber, "meta-boards.json")) ? loadSetFile<MetaBoardsFile>("meta-boards.json", setNumber) : null;
  const cat = examplesCatalogue(lookup, details, boards);
  const problems = validateAugmentExamples(data, cat, rules);
  return { file: problems.length === 0 ? data : null, problems, cat };
}

/**
 * The augment picture's view for a set: the hand-picked situations with real
 * augments (names, icons, tiers and text from the set data, unit pictures
 * from the catalogue), or null when the set has no examples file or it has
 * problems (logged), so the picture falls back to its generic cards.
 */
export function augmentChoiceView(setNumber: number, lookup: SetLookup): AugmentChoiceView | null {
  const { file, problems, cat } = loadAugmentExamples(setNumber, lookup);
  if (problems.length > 0) console.error(`augment-examples.json for set ${setNumber} has problems and is not used:\n${problems.join("\n")}`);
  if (!file || !cat) return null;
  const catalog = getCatalog(lookup);
  const byId = new Map(catalog.units.map((u) => [u.id, u]));
  const unitView = (id: string): UnitView[] => {
    const known = byId.get(id) ?? (lookup.unit(id) ? toUnitView(lookup.unit(id)!, lookup) : undefined);
    return known ? [known] : [];
  };
  const traitOf = (id: string) => lookup.trait(id);

  return {
    real: true,
    situations: file.situations.map((s) => {
      const counts = traitCounts(s.board, (id) => lookup.unit(id)?.traits ?? []);
      const card = (id: string, why: string): AugmentCardView => {
        const entry = file.augments[id];
        const augment = lookup.augment(id)!;
        const saved = cat.augment(id)!;
        const trait = entry.trait ? traitOf(entry.trait) : undefined;
        return {
          id,
          name: augment.name,
          short: entry.short,
          full: saved.text && saved.text.toLowerCase() !== entry.short.toLowerCase() ? saved.text : null,
          tier: augment.tier,
          imageUrl: saved.placeholderIcon ? null : augment.imageUrl,
          kind: entry.kind,
          ...(entry.pays ? { pays: entry.pays } : {}),
          ...(trait ? { trait: { name: trait.name, iconUrl: trait.imageUrl } } : {}),
          fit: fitOf(s.rule, fitInput(entry, s, (u) => lookup.unit(u)?.traits ?? [], (t) => traitOf(t)?.breakpoints ?? [])),
          why,
        };
      };
      return {
        id: s.id,
        label: s.label,
        rule: s.rule,
        facts: { round: s.round, health: s.health, gold: s.gold, level: s.level, streak: s.streak },
        board: s.board.flatMap(unitView),
        bench: s.bench.flatMap(unitView),
        traitsOn: [...counts]
          .flatMap(([id, count]) => {
            const trait = traitOf(id);
            return trait && plays(counts, trait.breakpoints, id) ? [{ name: trait.name, count }] : [];
          })
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
        offers: Object.fromEntries(SLOTS.map((slot) => [slot, s.offers[slot].map((o) => card(o.id, o.why))])) as Record<Slot, AugmentCardView[]>,
        ...(s.quizOnly ? { quizOnly: true as const } : {}),
        ...(s.quiz
          ? {
              quiz: {
                // Each card's reason: the quiz note, else its line in the moment's offers.
                offer: s.quiz.offer.map((id) => card(id, s.quiz!.notes[id] ?? SLOTS.flatMap((slot) => s.offers[slot]).find((o) => o.id === id)?.why ?? "")),
                best: s.quiz.best,
                notes: s.quiz.notes,
                takeaway: s.quiz.takeaway,
                difficulty: s.quiz.difficulty ?? 2,
                situation: s.quiz.situation,
                question: s.quiz.question ?? DEFAULT_AUGMENT_QUESTION,
                objective: s.quiz.objective,
                ...(s.quiz.board
                  ? {
                      board: {
                        units: s.quiz.board.units.flatMap(unitView),
                        marked: s.quiz.board.marked ?? [],
                        traits: (s.quiz.board.traits ?? []).flatMap((id) => {
                          const trait = traitOf(id);
                          return trait ? [{ name: trait.name, count: counts.get(id) ?? 0 }] : [];
                        }),
                      },
                    }
                  : {}),
              },
            }
          : {}),
      };
    }),
  };
}

/**
 * The lesson picture's view: `augmentChoiceView` without the quiz-only
 * moments (the augment quiz asks every moment; the lesson shows its own few).
 */
export function lessonAugmentView(setNumber: number, lookup: SetLookup): AugmentChoiceView | null {
  const view = augmentChoiceView(setNumber, lookup);
  return view && { ...view, situations: view.situations.filter((s) => !s.quizOnly) };
}

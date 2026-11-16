import { QUIZ } from "@/config/quiz";
import type rulesFile from "@/data/rules.json";
import type { BoardView } from "@/lib/boards/derive";
import { resolvePlaceholders } from "@/lib/lessons";
import type { AugmentCardView, AugmentChoiceView } from "@/lib/lessons/augment-choice";
import { abilityScales } from "@/lib/game/item-fit";
import { healthProblem } from "@/lib/game/player-damage";
import type { Catalog, ItemView, UnitView } from "@/lib/sets/catalog";
import { jobRules, type RoleRule } from "@/lib/sets/roles";
import { BUILD_KINDS } from "@/lib/sets/builds";
import { availableKinds } from "./bank";
import { KIND_SUBJECT, sectionOf, type LevelOrRollScenario, type QuizAdvancedPart, type QuizAugment, type QuizAugmentMoment, type QuizBoardData, type QuizKit, type QuizRules, type QuizScenarioData, type QuizUnit } from "./types";

const ANSWERS = ["level", "roll", "save"] as const;
const STAGE = /^[1-9]-[1-9]$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validate the authored "level or roll" scenarios and fill {{placeholders}}
 * from `rules` (data/rules.json plus the lesson values such as the level
 * timings, lib/quizzes/load.ts). Throws naming the scenario when anything is off.
 * Takes the file (`{ _verified, scenarios }`; `_verified` is the internal
 * last-checked block, lib/sets/verified.ts) or the scenarios array itself.
 */
export function validateScenarios(raw: unknown, rules: Record<string, unknown>): LevelOrRollScenario[] {
  const list = isRecord(raw) ? raw.scenarios : raw;
  if (!Array.isArray(list)) throw new Error(`level-or-roll.json must hold a "scenarios" array`);
  const ids = new Set<string>();
  return list.map((entry, i) => {
    const label = isRecord(entry) && typeof entry.id === "string" ? entry.id : `#${i}`;
    const fail = (problem: string): never => {
      throw new Error(`Scenario "${label}": ${problem}`);
    };
    if (!isRecord(entry)) return fail("must be an object");
    const text = (field: string) => {
      const value = entry[field];
      if (typeof value !== "string" || value.trim() === "") return fail(`"${field}" must be a non-empty string`);
      return resolvePlaceholders(value, rules);
    };
    const whole = (field: string, min: number) => {
      const value = entry[field];
      if (typeof value !== "number" || !Number.isInteger(value) || value < min) return fail(`"${field}" must be a whole number of at least ${min}`);
      return value;
    };
    const id = text("id");
    if (ids.has(id)) fail("duplicate id");
    ids.add(id);
    const stage = text("stage");
    if (!STAGE.test(stage)) fail(`"stage" must look like 3-2`);
    const answer = entry.answer;
    if (!ANSWERS.includes(answer as (typeof ANSWERS)[number])) fail(`"answer" must be one of ${ANSWERS.join(", ")}`);
    // A note for each move that is not the answer: why it loses here.
    const rawNotes = entry.notes;
    if (!isRecord(rawNotes)) return fail(`"notes" must be an object with a note for each move but the answer`);
    const notes: LevelOrRollScenario["notes"] = {};
    for (const move of ANSWERS) {
      const note = rawNotes[move];
      if (move === answer) {
        if (note !== undefined) fail(`"notes" must not hold a note for the answer, "${move}"`);
        continue;
      }
      if (typeof note !== "string" || note.trim() === "") fail(`"notes.${move}" must be a non-empty string`);
      notes[move] = resolvePlaceholders(note as string, rules);
    }
    const health = whole("health", 1);
    // Health the damage rules can reach by this round (lib/game/player-damage healthRange).
    const healthWrong = healthProblem(stage, health);
    if (healthWrong) fail(healthWrong);
    return {
      id,
      stage,
      health,
      gold: whole("gold", 0),
      level: whole("level", 1),
      pairs: whole("pairs", 0),
      context: text("context"),
      question: text("question"),
      answer: answer as LevelOrRollScenario["answer"],
      notes,
      explanation: text("explanation"),
    };
  });
}

/**
 * Its usual item ids: its recommended items, and for a unit with build profiles (lib/sets/builds) every build's items
 * too, so an item that suits any of its builds is never a quiz's wrong holder.
 */
function usualOf(unit: UnitView): Pick<QuizUnit, "usualItems"> {
  const ids = [...(unit.recommendedItems ?? []), ...(unit.builds ? BUILD_KINDS.flatMap((k) => unit.builds![k].recommendedItems ?? []) : [])].map((i) => i.id);
  return ids.length > 0 ? { usualItems: [...new Set(ids)] } : {};
}

/** A unit cut down to what the quizzes picture and test (no ability text or stats; its usual items as ids only). */
export function quizUnit(unit: UnitView): QuizUnit {
  return {
    id: unit.id,
    name: unit.name,
    cost: unit.cost,
    portraitUrl: unit.portraitUrl,
    splashUrl: unit.splashUrl,
    traits: unit.traits,
    ranged: unit.ranged,
    ...(unit.role ? { role: unit.role } : {}),
    ...(unit.forms && unit.forms.length > 0 ? { forms: unit.forms } : {}),
    ...usualOf(unit),
    ...(unit.builds
      ? {
          builds: {
            default: unit.builds.default,
            ...Object.fromEntries(
              BUILD_KINDS.map((k) => {
                const b = unit.builds![k];
                return [k, { ranged: b.ranged, ...(b.role ? { role: b.role } : {}), ...(b.recommendedItems?.length ? { usualItems: b.recommendedItems.map((i) => i.id) } : {}) }];
              }),
            ),
          } as NonNullable<QuizUnit["builds"]>,
        }
      : {}),
    ...(typeof unit.mana === "number" ? { mana: unit.mana } : {}),
    ...(abilityScales(unit).length > 0 ? { scales: abilityScales(unit) } : {}),
  };
}

/** An item cut down to its picture, recipe and stats (no game text); the stat values judge who uses it (lib/game/item-fit). */
export function quizItem(item: ItemView): ItemView {
  return {
    id: item.id,
    name: item.name,
    imageUrl: item.imageUrl,
    ...(item.unframedIcon ? { unframedIcon: true } : {}),
    isComponent: item.isComponent,
    ...(item.category ? { category: item.category } : {}),
    recipe: item.recipe,
    madeFromText: item.madeFromText,
    description: null,
    descriptionFromStandard: false,
    ...(item.statKind ? { statKind: item.statKind } : {}),
    ...(item.statWords ? { statWords: item.statWords } : {}),
    ...(item.stats ? { stats: item.stats } : {}),
    ...(item.manaOnAttack ? { manaOnAttack: true } : {}),
    ...(item.radiantOf ? { radiantOf: item.radiantOf } : {}),
  };
}

/**
 * The augment lesson's real moments that have a quiz block, as plain quiz
 * values (units by id, and the units of any board a block pictures); none
 * for the generic picture.
 */
export function toAugmentMoments(view: AugmentChoiceView | null): { moments: QuizAugmentMoment[]; units: UnitView[] } {
  if (!view || !view.real) return { moments: [], units: [] };
  const units: UnitView[] = [];
  const card = (c: AugmentCardView): QuizAugment => ({ id: c.id, name: c.name, short: c.short, tier: c.tier, imageUrl: c.imageUrl, kind: c.kind, fit: c.fit, why: c.why });
  const moments = view.situations.flatMap((s) => {
    if (!s.quiz) return [];
    const { board } = s.quiz;
    if (board) units.push(...board.units);
    return [
      {
        id: s.id,
        rule: s.rule,
        quiz: {
          offer: s.quiz.offer.map(card),
          best: s.quiz.best,
          notes: s.quiz.notes,
          takeaway: s.quiz.takeaway,
          difficulty: s.quiz.difficulty,
          situation: s.quiz.situation,
          question: s.quiz.question,
          objective: s.quiz.objective,
          ...(board ? { board: { units: board.units.map((u) => u.id), marked: board.marked, traits: board.traits } } : {}),
        },
      },
    ];
  });
  return { moments, units };
}

/**
 * The saved recommended boards as plain quiz values: positions, stars, the
 * carry, and unit and item ids. Questions use only main boards (not those
 * marked as another board's variant), the most played first, up to
 * `QUIZ.maxBoards`, so the page stays small however many boards are saved.
 * `heldItems` lists, for each of those carries, every item any saved board
 * (variants and boards past the cap included) puts on that unit, so a wrong
 * answer is never an item some board gives it.
 */
export function toQuizBoards(views: readonly BoardView[]): { boards: QuizBoardData[]; heldItems: Record<string, string[]>; units: UnitView[]; items: ItemView[] } {
  const main = views
    .filter((v) => !v.variantOf)
    .sort((a, b) => a.popularity - b.popularity)
    .slice(0, QUIZ.maxBoards);
  const units = main.flatMap((v) => v.pieces.map((p) => p.unit));
  const items = main.flatMap((v) => v.pieces.flatMap((p) => p.items));
  const boards = main.map((v) => ({
    id: v.id,
    name: v.name,
    carryId: v.carry.unit.id,
    pieces: v.pieces.map((p) => ({ unitId: p.unit.id, row: p.row, col: p.col, stars: p.stars ?? 1, itemIds: p.items.map((i) => i.id) })),
  }));
  const held = new Map<string, Set<string>>(boards.map((b) => [b.carryId, new Set<string>()]));
  for (const v of views) for (const p of v.pieces) for (const i of p.items) held.get(p.unit.id)?.add(i.id);
  const heldItems = Object.fromEntries([...held].map(([id, set]) => [id, [...set]]));
  return { boards, heldItems, units, items };
}

/** One of each, by id, leaving out ids already in `have`. */
function extra<T extends { id: string }>(list: readonly T[], have: ReadonlySet<string>): T[] {
  const out = new Map<string, T>();
  for (const x of list) if (!have.has(x.id) && !out.has(x.id)) out.set(x.id, x);
  return [...out.values()];
}

/** The numbers the makers read from data/rules.json. */
export function quizRules(rules: typeof rulesFile): QuizRules {
  return {
    interestPerGold: rules.interestPerGold,
    interestPerStep: rules.interestPerStep,
    maxInterest: rules.maxInterest,
    maxInterestGold: rules.maxInterestGold,
    xpCost: rules.xpCost,
    copiesToUpgrade: rules.copiesToUpgrade,
    copiesForThreeStar: rules.copiesForThreeStar,
    upgradedSellLoss: rules.upgradedSellLoss,
    fullSellBackCost: rules.fullSellBackCost,
    minUnitCost: rules.minUnitCost,
    maxUnitCost: rules.maxUnitCost,
    streakSteps: [
      { from: rules.streakStep1Length, gold: rules.streakStep1Gold },
      { from: rules.streakStep2Length, gold: rules.streakStep2Gold },
      { from: rules.streakStep3Length, gold: rules.maxStreakGold },
    ],
    playerDamageBaseByStage: [...rules.playerDamageBaseByStage],
    playerDamagePerUnit: rules.playerDamagePerUnit,
    startingHealth: rules.startingHealth,
    baseIncome: rules.baseIncome,
    pvpWinGold: rules.pvpWinGold,
  };
}

/**
 * The kit split for the browser: `base` goes with the page (everything the
 * fundamentals ask, the saved boards' extra units and items, and the list of
 * advanced kinds so their subjects still show); `part` holds the advanced
 * section's authored banks (augment moments, scenarios) with every extra unit
 * and item, sent by GET /api/quizzes/advanced when an advanced quiz starts.
 * `withPart` (lib/quizzes/bank.ts) puts them back together.
 */
export function splitQuizKit(kit: QuizKit): { base: QuizKit; part: QuizAdvancedPart } {
  const units = new Set(kit.units.map((u) => u.id));
  const items = new Set([...kit.recipes, ...kit.components].map((i) => i.id));
  const boardUnits = new Set(kit.boards.flatMap((b) => b.pieces.map((p) => p.unitId)).filter((id) => !units.has(id)));
  const boardItems = new Set(kit.boards.flatMap((b) => b.pieces.flatMap((p) => p.itemIds)).filter((id) => !items.has(id)));
  const base: QuizKit = {
    ...kit,
    augmentMoments: [],
    advanced: [],
    extraUnits: kit.extraUnits.filter((u) => boardUnits.has(u.id)),
    extraItems: kit.extraItems.filter((i) => boardItems.has(i.id)),
    deferredKinds: availableKinds(kit).filter((k) => sectionOf(KIND_SUBJECT[k]) === "advanced"),
  };
  return { base, part: { augmentMoments: kit.augmentMoments, advanced: kit.advanced, extraUnits: kit.extraUnits, extraItems: kit.extraItems } };
}

export type KitExtras = {
  shopOdds?: number[][] | null;
  /** Advanced scenarios with the units and items they use. */
  advanced?: { scenarios: QuizScenarioData[]; units: UnitView[]; items: ItemView[] };
  augments?: AugmentChoiceView | null;
  boards?: readonly BoardView[];
  lessons?: QuizKit["lessons"];
  /** The set's saved role rules (lib/sets/lookup roleRules), keyed by raw role value. */
  roleRules?: Record<string, RoleRule>;
};

/**
 * The quiz kit from the set's catalogue, the scenarios, the rules and the
 * extras (shop odds, augment moments, advanced scenarios, saved boards,
 * lesson links, role rules). Only
 * pictured things are used, cut down to what the questions need, so the
 * page stays small. Missing extras leave their kinds unavailable.
 */
export function toQuizKit(catalog: Catalog, scenarios: LevelOrRollScenario[], rules: typeof rulesFile, extras: KitExtras = {}): QuizKit {
  const parts = new Map(catalog.components.map((c) => [c.id, c]));
  const recipes = catalog.recipes.filter(
    (item) => item.imageUrl && item.recipe && item.recipe.every((p) => p.imageUrl && parts.has(p.id)),
  );
  const used = new Set(recipes.flatMap((item) => item.recipe!.map((p) => p.id)));
  const units = catalog.units.filter((u) => u.portraitUrl || u.splashUrl);
  const components = catalog.components.filter((c) => used.has(c.id));
  const augments = toAugmentMoments(extras.augments ?? null);
  const saved = toQuizBoards(extras.boards ?? []);
  return {
    units: units.map(quizUnit),
    traits: catalog.traits.map((t) => ({ id: t.id, name: t.name, iconUrl: t.iconUrl, breakpoints: t.breakpoints })),
    recipes: recipes.map(quizItem),
    components: components.map(quizItem),
    scenarios,
    rules: quizRules(rules),
    shopOdds: extras.shopOdds ?? null,
    augmentMoments: augments.moments,
    advanced: extras.advanced?.scenarios ?? [],
    boards: saved.boards,
    heldItems: saved.heldItems,
    extraUnits: extra([...saved.units, ...augments.units, ...(extras.advanced?.units ?? [])], new Set(units.map((u) => u.id))).map(quizUnit),
    extraItems: extra([...saved.items, ...(extras.advanced?.items ?? [])], new Set([...recipes, ...components].map((i) => i.id))).map(quizItem),
    lessons: extras.lessons ?? {},
    ...(extras.roleRules ? { jobRules: jobRules(extras.roleRules) } : {}),
  };
}

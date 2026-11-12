import "server-only";

import { getRecommendedBoards, type BoardView } from "@/lib/boards";
import { lessonBoards } from "@/lib/boards/derive";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, type ItemView, type TraitView, type UnitView } from "@/lib/sets/catalog";
import { toDemoScreen } from "@/lib/sets/demo-screen";
import type { TraitMember } from "@/lib/sets/trait-rows";
import { boardStages, type BoardStages } from "./board-stages";
import { handoutItems } from "./item-handout";
import { roleChart, type RoleChart } from "./role-chart";
import { slamExample, type SlamExample } from "./slam-or-wait";
import { starterBoards, type StarterBoard } from "./starter-boards";

/**
 * Real game pictures for lesson visuals, picked from the current set's
 * catalogue (never named in code), so lessons show the same units and items,
 * with the same pictures and text, as the cheat sheet.
 */
export type LessonArt = {
  /** A cheap unit from the current set, for the upgrade visual. */
  unit: UnitView | null;
  /** Two item components from the current set, for the item visual. */
  components: ItemView[];
  /** Every pictured item part of the set, for pictures that pick parts by their saved stats. */
  parts: ItemView[];
  /** The finished item those two components make, when the set's recipes are known. */
  finished: ItemView | null;
  /** A tough melee unit and a ranged unit for the positioning board, when the set's details are known. */
  positioning: {
    tank: UnitView;
    carry: UnitView;
    carryItems: ItemView[];
  } | null;
  /** Shop odds per level from the game files (level 1 first, costs 1 to 5), or null. */
  shopOdds: number[][] | null;
  /** Saved recommended final boards for the "Learn two boards well" picture (good first boards, then the most popular), or empty. */
  recommendedBoards: BoardView[];
  /** Fallback when no recommended boards are saved: example boards that are easy to build, picked by data. */
  starterBoards: StarterBoard[];
  /** One example board growing from early to late game, picked by data, or null. */
  boardStages: BoardStages | null;
  /** The set's units grouped by role, with each job's rule, for the role chart picture. */
  roleChart: RoleChart | null;
  /** Finished items that are all offensive or all defensive, for the item hand-out picture. */
  handoutItems: ItemView[];
  /** Two parts to slam now, or a third part to wait for, for the slam-or-wait picture. */
  slam: SlamExample | null;
  /** Trait icons by trait id, for the trait names on shop cards. */
  traitIcons: Record<string, string | null>;
  /**
   * The demo screen's team (units that share traits, for the trait lesson),
   * more pictured units to fill a full board (the level lesson), the traits
   * those units carry and every set unit with those traits (the trait cards).
   */
  team: { units: UnitView[]; extra: UnitView[]; traits: TraitView[]; members: TraitMember[] } | null;
};

const NO_TEAM = { traitIcons: {}, team: null };

export function getLessonArt(): LessonArt {
  const setNumber = currentSetNumber();
  const lookup = getSetLookup(setNumber);
  if (!lookup)
    return { unit: null, components: [], parts: [], finished: null, positioning: null, shopOdds: null, recommendedBoards: [], starterBoards: [], boardStages: null, roleChart: null, handoutItems: [], slam: null, ...NO_TEAM };
  const catalog = getCatalog(lookup);
  const demo = toDemoScreen(lookup);
  const extras = {
    parts: catalog.components.filter((c) => c.imageUrl),
    shopOdds: lookup.shopOdds(),
    recommendedBoards: lessonBoards(getRecommendedBoards(setNumber)?.boards ?? []),
    starterBoards: starterBoards(catalog),
    boardStages: boardStages(catalog),
    roleChart: roleChart(catalog.units, lookup.roleRules()),
    handoutItems: handoutItems(catalog.recipes),
    slam: slamExample(catalog.components, catalog.recipes),
    traitIcons: Object.fromEntries(catalog.traits.map((t) => [t.id, t.iconUrl])),
    team: demo ? teamOf(demo.board.map((b) => b.unit), [...demo.bench, ...demo.shop], catalog) : null,
  };

  // The champion file covers several sets; the current set's pictures carry its number.
  const marker = `Set${setNumber}`;
  const unit =
    catalog.units
      .filter((u) => u.cost === 1 && u.splashUrl?.includes(marker))
      .sort((a, b) => a.name.localeCompare(b.name))[0] ?? null;

  // The positioning board borrows the demo screen's front-row tank and back-row carry.
  const tank = demo?.board.find((b) => !b.unit.ranged);
  const carry = demo?.board.find((b) => b.unit.ranged);
  const positioning = tank && carry ? { tank: tank.unit, carry: carry.unit, carryItems: carry.items } : null;

  // Prefer a real recipe: two different parts and the item they make, all with pictures.
  const recipe = catalog.recipes.find(
    (item) => item.imageUrl && item.recipe && item.recipe[0].id !== item.recipe[1].id && item.recipe.every((p) => p.imageUrl),
  );
  const partView = (id: string) => catalog.components.find((c) => c.id === id);
  const parts = recipe?.recipe?.map((p) => partView(p.id)).filter((p): p is ItemView => Boolean(p)) ?? [];
  if (recipe && parts.length === 2) {
    return { unit, components: parts, finished: recipe, positioning, ...extras };
  }

  const components = catalog.components.filter((item) => item.imageUrl).slice(0, 2);
  return { unit, components, finished: null, positioning, ...extras };
}

/** Board size to fill in the level lesson: one unit per level up to the top level. */
const FULL_BOARD = 10;

function teamOf(units: UnitView[], spare: UnitView[], catalog: ReturnType<typeof getCatalog>): NonNullable<LessonArt["team"]> {
  const used = new Set(units.map((u) => u.id));
  const extra: UnitView[] = [];
  for (const unit of [...spare, ...catalog.units.filter((u) => u.portraitUrl ?? u.splashUrl)]) {
    if (units.length + extra.length >= FULL_BOARD) break;
    if (used.has(unit.id)) continue;
    used.add(unit.id);
    extra.push(unit);
  }
  const traitIds = new Set(units.flatMap((u) => u.traits.map((t) => t.id)));
  const traits = catalog.traits.filter((t) => traitIds.has(t.id));
  const memberIds = new Set(traits.flatMap((t) => t.unitIds));
  const members = catalog.units
    .filter((u) => memberIds.has(u.id))
    .map(({ id, name, cost, portraitUrl, splashUrl }) => ({ id, name, cost, portraitUrl, splashUrl }));
  return { units, extra, traits, members };
}

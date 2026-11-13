import "server-only";

import rules from "@/data/rules.json";

import { getRecommendedBoards, type BoardView } from "@/lib/boards";
import { lessonBoards } from "@/lib/boards/derive";
import { leanExample, type ExampleBoard } from "@/lib/boards/examples";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, type ItemView, type UnitView } from "@/lib/sets/catalog";
import { teachingBoards } from "@/lib/sets/demo-screen";
import type { AugmentChoiceView } from "./augment-choice";
import { augmentChoiceView } from "./augment-examples";
import { boardStagesFrom, type BoardStages } from "./board-stages";
import { boardUnits, carryBuilds, finalPiece, tankBuild, type Build } from "./example-boards";
import { pickExamples, type ExampleUse } from "./example-needs";
import { roleChart, type RoleChart } from "./role-chart";
import { slamFromCarry, type SlamExample } from "./slam-or-wait";
import { starterBoards, type StarterBoard } from "./starter-boards";
import { itemAdds, tankBase, toughItems, type ToughSetup } from "./team-strength";

/**
 * Real game pictures for lesson visuals. Every board, team and item build
 * comes from a saved recommended board (lib/boards/examples, chosen per
 * picture by ./example-needs), or for a set with no saved boards from the
 * made-up fallback, labelled "Example board". Single units and parts are
 * picked from the current set's catalogue by data (never named in code), so
 * lessons show the same units and items, with the same pictures and text, as
 * the cheat sheet.
 */
export type LessonArt = {
  /** A cheap unit from the current set, for the upgrade visual. */
  unit: UnitView | null;
  /** Every pictured item part of the set, for pictures that pick parts by their saved stats. */
  parts: ItemView[];
  /** Shop odds per level from the game files (level 1 first, costs 1 to 5), or null. */
  shopOdds: number[][] | null;
  /** Saved recommended final boards for the "Learn two boards well" picture (good first boards, then the most popular), or empty. */
  recommendedBoards: BoardView[];
  /** Fallback when no recommended boards are saved: example boards that are easy to build, picked by data. */
  starterBoards: StarterBoard[];
  /** The set's units grouped by role, with each job's rule, for the role chart picture. */
  roleChart: RoleChart | null;
  /** Trait icons by trait id, for the trait names on shop cards. */
  traitIcons: Record<string, string | null>;
  /**
   * The example board for each picture (./example-needs), or null when none
   * qualifies, lean for the browser (lib/boards/example-steps `leanExample`:
   * no mid pieces; trait lists only for the trait tracker).
   */
  boards: Record<ExampleUse, ExampleBoard | null>;
  /** One board at its early, mid and late steps. */
  boardStages: BoardStages | null;
  /** The item-combine picture: the carry and its saved items with their parts. */
  combine: { carry: UnitView; builds: Build[]; madeUp: boolean } | null;
  /** The slam-or-wait picture: the carry and its two items. */
  slam: { carry: UnitView; example: SlamExample; madeUp: boolean } | null;
  /** The team-strength picture: one finished item per kind (health, armor, magic resist), what each adds, and the tank's own numbers; null without them. */
  tough: ToughSetup | null;
  /** The team-strength picture: the tank, its saved build and its star level. */
  tank: { unit: UnitView; items: ItemView[]; stars: number; mixed: boolean; madeUp: boolean } | null;
  /** Every unit the spend-or-save board uses (early units first), for its bench, and whether that board is the made-up fallback. */
  spend: { units: UnitView[]; madeUp: boolean };
  /** The enemy that reaches the carry in the fight-review picture: the dearest melee unit not on that board. */
  spare: UnitView[];
  /** The augment picture's hand-picked real augments and situations (./augment-examples), or null for the generic cards. */
  augments: AugmentChoiceView | null;
};

const EMPTY: LessonArt = {
  unit: null,
  parts: [],
  shopOdds: null,
  recommendedBoards: [],
  starterBoards: [],
  roleChart: null,
  traitIcons: {},
  boards: pickExamples([], []),
  boardStages: null,
  combine: null,
  slam: null,
  tough: null,
  tank: null,
  spend: { units: [], madeUp: true },
  spare: [],
  augments: null,
};

export function getLessonArt(): LessonArt {
  const setNumber = currentSetNumber();
  const lookup = getSetLookup(setNumber);
  if (!lookup) return EMPTY;
  const catalog = getCatalog(lookup);
  const parts = catalog.components.filter((c) => c.imageUrl);
  const boards = pickExamples(teachingBoards(lookup), parts);

  // The champion file covers several sets; the current set's pictures carry its number.
  const marker = `Set${setNumber}`;
  const unit =
    catalog.units
      .filter((u) => u.cost === 1 && u.splashUrl?.includes(marker))
      .sort((a, b) => a.name.localeCompare(b.name))[0] ?? null;

  const combineBoard = boards["item-combine"];
  const combineCarry = combineBoard ? finalPiece(combineBoard, combineBoard.carryId) : undefined;
  const slamBoard = boards["slam-or-wait"];
  const slamCarry = slamBoard ? finalPiece(slamBoard, slamBoard.carryId) : undefined;
  const slam = slamCarry ? slamFromCarry(slamCarry.items, slamCarry.unit.recommendedItems ?? [], parts) : null;
  const tankBoard = boards["team-strength"];
  const tank = tankBoard ? tankBuild(tankBoard) : null;
  const toughPicks = toughItems(parts, catalog.recipes);
  const base = tank ? tankBase(tank.unit.stats, tank.stars, rules.healthStarMultipliers) : null;
  const tough = toughPicks && base ? { items: toughPicks, adds: itemAdds(toughPicks, (id) => lookup.item(id)?.textNumbers), base } : null;
  const fight = boards["fight-review"];
  const onFight = new Set(fight?.final.pieces.map((p) => p.unit.id) ?? []);

  return {
    unit,
    parts,
    shopOdds: lookup.shopOdds(),
    recommendedBoards: lessonBoards(getRecommendedBoards(setNumber)?.boards ?? []),
    starterBoards: starterBoards(catalog),
    roleChart: roleChart(catalog.units, lookup.roleRules()),
    traitIcons: Object.fromEntries(catalog.traits.map((t) => [t.id, t.iconUrl])),
    boards: Object.fromEntries(
      Object.entries(boards).map(([use, board]) => [use, board ? leanExample(board, { traits: use === "trait-tracker" }) : null]),
    ) as LessonArt["boards"],
    boardStages: boards["board-stages"] ? boardStagesFrom(boards["board-stages"]) : null,
    combine: combineBoard && combineCarry ? { carry: combineCarry.unit, builds: carryBuilds(combineBoard, parts), madeUp: combineBoard.madeUp } : null,
    slam: slamBoard && slamCarry && slam ? { carry: slamCarry.unit, example: slam, madeUp: slamBoard.madeUp } : null,
    tough,
    tank: tankBoard && tank ? { ...tank, madeUp: tankBoard.madeUp } : null,
    spend: { units: boards["spend-or-save"] ? boardUnits(boards["spend-or-save"]) : [], madeUp: boards["spend-or-save"]?.madeUp ?? true },
    spare: catalog.units
      .filter((u) => !onFight.has(u.id) && !u.ranged && (u.portraitUrl ?? u.splashUrl))
      .sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name))
      .slice(0, 1),
    augments: augmentChoiceView(setNumber, lookup),
  };
}

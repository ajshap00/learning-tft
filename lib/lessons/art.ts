import "server-only";

import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, type ItemView, type UnitView } from "@/lib/sets/catalog";
import { toDemoScreen } from "@/lib/sets/demo-screen";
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
  /** Example boards that are easy to build, picked by data. */
  starterBoards: StarterBoard[];
};

export function getLessonArt(): LessonArt {
  const setNumber = currentSetNumber();
  const lookup = getSetLookup(setNumber);
  if (!lookup) return { unit: null, components: [], finished: null, positioning: null, shopOdds: null, starterBoards: [] };
  const catalog = getCatalog(lookup);
  const extras = { shopOdds: lookup.shopOdds(), starterBoards: starterBoards(catalog) };

  // The champion file covers several sets; the current set's pictures carry its number.
  const marker = `Set${setNumber}`;
  const unit =
    catalog.units
      .filter((u) => u.cost === 1 && u.splashUrl?.includes(marker))
      .sort((a, b) => a.name.localeCompare(b.name))[0] ?? null;

  // The positioning board borrows the demo screen's front-row tank and back-row carry.
  const demo = toDemoScreen(lookup);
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

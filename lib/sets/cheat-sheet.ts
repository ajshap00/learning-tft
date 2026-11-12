import { getCatalog, type ItemView, type TraitView, type UnitView } from "./catalog";
import type { SetLookup } from "./lookup";

/**
 * The current set as a beginner's cheat sheet: which two item parts make
 * which item, the radiant items and artifacts, how many units switch each trait on, and every unit by cost
 * with its traits. Everything comes from the set's catalogue (one source for
 * names, pictures and text), so a new set needs no code change. Plain
 * values, safe to send to the browser.
 */
export type CheatSheet = {
  setNumber: number;
  components: ItemView[];
  /** Finished items made from two parts, each with its recipe. */
  recipes: ItemView[];
  /** The set's radiant items (stronger versions of finished items), by name. */
  radiants: ItemView[];
  /** The set's artifacts, by name. */
  artifacts: ItemView[];
  /** Traits shared by several units. One-unit traits show on that unit's card instead. */
  traits: TraitView[];
  /** One unit per name, cheapest first. */
  units: UnitView[];
};

/** Null when the set has no details file (downloaded before it existed). */
export function toCheatSheet(lookup: SetLookup): CheatSheet | null {
  const catalog = getCatalog(lookup);
  if (catalog.units.length === 0 || catalog.recipes.length === 0) return null;
  return {
    setNumber: catalog.setNumber,
    components: catalog.components,
    recipes: catalog.recipes.filter((item) => item.recipe),
    radiants: catalog.radiants,
    artifacts: catalog.artifacts,
    traits: catalog.traits.filter((trait) => Math.max(...trait.breakpoints) > 1 && trait.unitIds.length > 0),
    units: catalog.units,
  };
}

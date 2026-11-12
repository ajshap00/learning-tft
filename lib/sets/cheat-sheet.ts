import { toDemoUnit, type DemoUnit } from "./demo-screen";
import type { SetLookup } from "./lookup";

/**
 * The current set as a beginner's cheat sheet: which two item parts make
 * which item, how many units switch each trait on, and every unit by cost
 * with its traits. Built from the saved set files only (names and pictures
 * from Data Dragon, the rest from set-details.json), so a new set needs no
 * code change. Plain values, safe to send to the browser.
 */
export type SheetItem = { id: string; name: string; imageUrl: string | null };

export type SheetRecipe = { item: SheetItem; parts: [string, string] };

export type SheetTrait = {
  id: string;
  name: string;
  /** Unit counts at which the trait switches on or grows stronger. */
  breakpoints: number[];
  /** What the trait does, and what each breakpoint gives. */
  summary: string;
  steps: { units: number; text: string }[];
  units: { id: string; name: string; cost: number }[];
};

export type SheetUnit = DemoUnit;

export type CheatSheet = {
  setNumber: number;
  components: SheetItem[];
  recipes: SheetRecipe[];
  traits: SheetTrait[];
  unitsByCost: { cost: number; units: SheetUnit[] }[];
};

function slim(item: { id: string; name: string; imageUrl: string | null }): SheetItem {
  return { id: item.id, name: item.name, imageUrl: item.imageUrl };
}

/** Null when the set has no details file (downloaded before it existed). */
export function toCheatSheet(lookup: SetLookup): CheatSheet | null {
  const units = lookup.setUnits();
  const recipes = lookup.recipes();
  if (units.length === 0 || recipes.length === 0) return null;

  const usedParts = new Set(recipes.flatMap((r) => r.parts.map((p) => p.id)));
  const components = lookup
    .componentIds()
    .filter((id) => usedParts.has(id))
    .map((id) => lookup.item(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(slim);

  // Traits shared by several units. One-unit traits show on that unit instead.
  const traits = lookup
    .setTraits()
    .filter((trait) => Math.max(...trait.breakpoints) > 1)
    .map((trait) => ({
      id: trait.id,
      name: trait.name,
      breakpoints: trait.breakpoints,
      summary: trait.summary,
      steps: trait.steps,
      units: units.filter((u) => u.traits.includes(trait.id)).map((u) => ({ id: u.id, name: u.name, cost: u.cost })),
    }))
    .filter((trait) => trait.units.length > 0);

  const costs = [...new Set(units.map((u) => u.cost))].sort((a, b) => a - b);
  const unitsByCost = costs.map((cost) => ({
    cost,
    units: units
      .filter((u) => u.cost === cost)
      .map((u) => toDemoUnit(u, lookup)),
  }));

  return {
    setNumber: lookup.setNumber,
    components,
    recipes: recipes.map((r) => ({ item: slim(r.item), parts: [r.parts[0].id, r.parts[1].id] })),
    traits,
    unitsByCost,
  };
}

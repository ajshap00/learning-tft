import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { currentPatch, getSetLookup, type SetLookup } from "@/lib/sets";
import { toItemView, toUnitView, type ItemView, type UnitView } from "@/lib/sets/catalog";
import { roleName } from "@/lib/sets/roles";
import { pairKey, type HeroRound, type HeroRoundsFile } from "./types";
import { validateHeroRounds, type HeroSetFacts } from "./validate";

/** A round with everything its client card draws: unit faces, item pictures and what each pair of components makes. */
export type HeroRoundView = {
  round: Pick<HeroRound, "id" | "title" | "units" | "components" | "itemLines" | "builds">;
  units: Record<string, Pick<UnitView, "id" | "name" | "cost" | "portraitUrl" | "splashUrl"> & { role: string | null }>;
  /** Every item the card pictures (components, what they make, held items), without long extras. */
  items: Record<string, ItemView>;
  /** Pair of components (pairKey) to the item they make. */
  combos: Record<string, string>;
};

const DIR = path.join(process.cwd(), "data", "hero-rounds");

/** The rounds file for a patch, or null when there is none. */
export function readHeroRounds(patch: string): HeroRoundsFile | null {
  const file = path.join(DIR, `${patch}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as HeroRoundsFile) : null;
}

/** The set facts the validator checks a rounds file against. */
export function heroSetFacts(lookup: SetLookup): HeroSetFacts {
  const made = new Map(lookup.recipes().map((r) => [pairKey(r.parts[0].id, r.parts[1].id), r.item.id]));
  return { setNumber: lookup.setNumber, unit: (id) => lookup.unit(id), item: (id) => lookup.item(id), combine: (a, b) => made.get(pairKey(a, b)) };
}

/**
 * The current patch's first round, ready for the card, or null when the patch
 * has no rounds file or the file does not pass the validator (the test
 * suite reports why).
 */
export function getHeroRound(): HeroRoundView | null {
  const { setNumber, patch } = currentPatch();
  const file = readHeroRounds(patch);
  const lookup = getSetLookup(setNumber);
  if (!file || !lookup || validateHeroRounds(file, heroSetFacts(lookup)).length > 0) return null;
  const round = file.rounds[0];
  if (!round) return null;
  const facts = heroSetFacts(lookup);
  const combos: Record<string, string> = {};
  round.components.forEach((a, i) =>
    round.components.slice(i + 1).forEach((b) => {
      const made = facts.combine(a, b);
      if (made) combos[pairKey(a, b)] = made;
    }),
  );
  const items: Record<string, ItemView> = {};
  for (const id of [...round.components, ...Object.values(combos), ...round.units.flatMap((u) => u.holds.map((h) => h.item))]) {
    const item = lookup.item(id);
    if (item) items[id] = { ...toItemView(item, lookup), bestOn: undefined };
  }
  const units: HeroRoundView["units"] = {};
  for (const u of round.units) {
    const unit = lookup.unit(u.unit);
    if (!unit) continue;
    const view = toUnitView(unit, lookup);
    units[u.unit] = { id: view.id, name: view.name, cost: view.cost, portraitUrl: view.portraitUrl, splashUrl: view.splashUrl, role: view.role ? roleName(view.role) : null };
  }
  // The owner's notes stay in the file.
  const builds = round.builds.map((b) => ({ tier: b.tier, ...(b.place ? { place: b.place } : {}), ...(b.items ? { items: b.items } : {}), reason: b.reason }));
  return { round: { id: round.id, title: round.title, units: round.units, components: round.components, itemLines: round.itemLines, builds }, units, items, combos };
}

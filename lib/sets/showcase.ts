import "server-only";

import type { HeroArt } from "@/components/stage/mural";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { artFocus } from "@/lib/sets/art-focus";
import { baseName, getCatalog, type UnitView } from "@/lib/sets/catalog";

/** The picture's file name, so two units drawn with the same art count as one. */
const artFile = (url: string) => url.split("/").pop() ?? url;

/**
 * Pick `count` units for a showcase: each champion and each picture once,
 * taken in turn from the most expensive cost down (5, 4, 3, 2, then round
 * again), and within a cost the unit whose traits have shown up least so
 * far, so the row mixes costs and traits. Picked by rule, never by name.
 */
export function pickShowcase(units: readonly UnitView[], count: number, marker: string): UnitView[] {
  const seenNames = new Set<string>();
  const seenArt = new Set<string>();
  const byCost = new Map<number, UnitView[]>();
  for (const unit of [...units].sort((a, b) => a.name.localeCompare(b.name))) {
    const url = unit.splashUrl;
    if (unit.cost < 2 || !url?.includes(marker)) continue;
    const name = baseName(unit.name);
    if (seenNames.has(name) || seenArt.has(artFile(url))) continue;
    seenNames.add(name);
    seenArt.add(artFile(url));
    byCost.set(unit.cost, [...(byCost.get(unit.cost) ?? []), unit]);
  }

  const costs = [...byCost.keys()].sort((a, b) => b - a);
  const traitSeen = new Map<string, number>();
  const overlap = (unit: UnitView) => unit.traits.reduce((sum, t) => sum + (traitSeen.get(t.id) ?? 0), 0);
  const picked: UnitView[] = [];
  while (picked.length < count && costs.some((c) => (byCost.get(c)?.length ?? 0) > 0)) {
    for (const cost of costs) {
      const pool = byCost.get(cost) ?? [];
      if (pool.length === 0 || picked.length >= count) continue;
      // The first unit with the least overlap (the pool is A to Z, so ties go by name).
      const best = pool.reduce((a, b) => (overlap(b) < overlap(a) ? b : a));
      pool.splice(pool.indexOf(best), 1);
      picked.push(best);
      for (const t of best.traits) traitSeen.set(t.id, (traitSeen.get(t.id) ?? 0) + 1);
    }
  }
  return picked;
}

/**
 * Official unit pictures from the current set's Data Dragon files, for the
 * landing page mural: distinct champions, a spread of costs and traits,
 * each with its saved focus (where the face is) when it has one.
 */
export function getShowcaseArt(count = 8): HeroArt[] {
  const setNumber = currentSetNumber();
  const lookup = getSetLookup(setNumber);
  if (!lookup) return [];
  return pickShowcase(getCatalog(lookup).units, count, `Set${setNumber}`).map((u) => ({ src: u.splashUrl as string, focus: artFocus(u.id, "splash") }));
}

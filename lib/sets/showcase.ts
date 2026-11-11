import "server-only";

import { currentSetNumber, getSetLookup } from "@/lib/sets";

/**
 * Official unit pictures from the current set's Data Dragon files, for the
 * landing page backdrop. Picked from the data, never named in code.
 */
export function getShowcaseArt(count = 12): string[] {
  const setNumber = currentSetNumber();
  const lookup = getSetLookup(setNumber);
  if (!lookup) return [];
  const marker = `Set${setNumber}`;
  return lookup
    .allUnits()
    .filter((u) => u.cost >= 2 && u.imageUrl?.includes(marker))
    .sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name))
    .slice(0, count)
    .map((u) => u.imageUrl as string);
}

import "server-only";

import { currentSetNumber, getSetLookup } from "@/lib/sets";

/** Real game pictures for lesson visuals, picked from the current set's data (never named in code). */
export type LessonArt = {
  /** A cheap unit from the current set, for the upgrade visual. */
  unit: { name: string; cost: number; imageUrl: string } | null;
  /** Two item components from the current set, for the item visual. */
  components: { name: string; imageUrl: string }[];
};

export function getLessonArt(): LessonArt {
  const setNumber = currentSetNumber();
  const lookup = getSetLookup(setNumber);
  if (!lookup) return { unit: null, components: [] };

  // The champion file covers several sets; the current set's pictures carry its number.
  const marker = `Set${setNumber}`;
  const unit =
    lookup
      .allUnits()
      .filter((u) => u.cost === 1 && u.imageUrl?.includes(marker))
      .sort((a, b) => a.name.localeCompare(b.name))[0] ?? null;

  const components = lookup
    .componentIds()
    .map((id) => lookup.item(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item?.imageUrl))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 2)
    .map((item) => ({ name: item.name, imageUrl: item.imageUrl as string }));

  return {
    unit: unit?.imageUrl ? { name: unit.name, cost: unit.cost, imageUrl: unit.imageUrl } : null,
    components,
  };
}

import "server-only";

import { currentSetNumber, getSetLookup } from "@/lib/sets";

/** Real game pictures for lesson visuals, picked from the current set's data (never named in code). */
export type LessonArt = {
  /** A cheap unit from the current set, for the upgrade visual. */
  unit: { name: string; cost: number; imageUrl: string } | null;
  /** Two item components from the current set, for the item visual. */
  components: { name: string; imageUrl: string }[];
  /** The finished item those two components make, when the set's recipes are known. */
  finished: { name: string; imageUrl: string } | null;
};

export function getLessonArt(): LessonArt {
  const setNumber = currentSetNumber();
  const lookup = getSetLookup(setNumber);
  if (!lookup) return { unit: null, components: [], finished: null };

  // The champion file covers several sets; the current set's pictures carry its number.
  const marker = `Set${setNumber}`;
  const unit =
    lookup
      .allUnits()
      .filter((u) => u.cost === 1 && u.imageUrl?.includes(marker))
      .sort((a, b) => a.name.localeCompare(b.name))[0] ?? null;

  // Prefer a real recipe: two different parts and the item they make, all with pictures.
  const recipe = lookup
    .recipes()
    .find((r) => r.parts[0].id !== r.parts[1].id && r.item.imageUrl && r.parts.every((p) => p.imageUrl));
  if (recipe) {
    return {
      unit: unit?.imageUrl ? { name: unit.name, cost: unit.cost, imageUrl: unit.imageUrl } : null,
      components: recipe.parts.map((p) => ({ name: p.name, imageUrl: p.imageUrl as string })),
      finished: { name: recipe.item.name, imageUrl: recipe.item.imageUrl as string },
    };
  }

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
    finished: null,
  };
}

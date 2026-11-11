import { ITEM_COMPONENT_ID_PATTERN } from "@/config/rating";
import { DATA_DRAGON_BASE_URL } from "@/config/riot";

/**
 * Turns Riot IDs (like a unit's character_id) into names, costs and picture
 * addresses from the saved Data Dragon files. Pure: the caller passes the
 * file contents in, so tests can use the real files or small fakes.
 */

type DataDragonImage = { full: string; group: string };
type DataDragonEntry = { id: string; name: string; image?: DataDragonImage };

/** Shape of tft-champion.json, tft-item.json and tft-trait.json (fields the app reads). */
export type DataDragonFile<Extra = object> = {
  data: Record<string, DataDragonEntry & Extra>;
};

export type SetUnit = { id: string; name: string; cost: number; imageUrl: string | null };
export type SetItem = { id: string; name: string; isComponent: boolean; imageUrl: string | null };
export type SetTrait = { id: string; name: string; imageUrl: string | null };

export type SetLookup = {
  setNumber: number;
  unit(id: string): SetUnit | undefined;
  item(id: string): SetItem | undefined;
  trait(id: string): SetTrait | undefined;
  /** Whether an item ID is a component (an unbuilt part). Works for IDs missing from the files too. */
  isComponent(id: string): boolean;
  /** Every component in the item file. */
  componentIds(): string[];
  /** Every unit in the champion file (all sets the file covers). */
  allUnits(): SetUnit[];
};

export type SetFiles = {
  setNumber: number;
  dataDragonVersion: string;
  champions: DataDragonFile<{ cost?: number }>;
  items: DataDragonFile;
  traits: DataDragonFile;
};

/** Address of a Data Dragon picture, like …/cdn/16.22.1/img/tft-item/X.png. */
export function dataDragonImageUrl(version: string, image: DataDragonImage | undefined): string | null {
  if (!image?.full || !image.group) return null;
  return `${DATA_DRAGON_BASE_URL}/cdn/${version}/img/${image.group}/${image.full}`;
}

export function isComponentId(id: string): boolean {
  return ITEM_COMPONENT_ID_PATTERN.test(id);
}

/** Data Dragon files are keyed by a path, not the ID used in matches, so index by `id`. */
function byId<Extra, R>(file: DataDragonFile<Extra>, map: (entry: DataDragonEntry & Extra) => R) {
  const index = new Map<string, R>();
  for (const entry of Object.values(file.data)) {
    if (!index.has(entry.id)) index.set(entry.id, map(entry));
  }
  return index;
}

export function createSetLookup(files: SetFiles): SetLookup {
  const version = files.dataDragonVersion;
  const units = byId(files.champions, (entry) => ({
    id: entry.id,
    name: entry.name,
    cost: typeof entry.cost === "number" ? entry.cost : 0,
    imageUrl: dataDragonImageUrl(version, entry.image),
  }));
  const items = byId(files.items, (entry) => ({
    id: entry.id,
    name: entry.name,
    isComponent: isComponentId(entry.id),
    imageUrl: dataDragonImageUrl(version, entry.image),
  }));
  const traits = byId(files.traits, (entry) => ({
    id: entry.id,
    name: entry.name,
    imageUrl: dataDragonImageUrl(version, entry.image),
  }));

  return {
    setNumber: files.setNumber,
    unit: (id) => units.get(id),
    item: (id) => items.get(id),
    trait: (id) => traits.get(id),
    isComponent: isComponentId,
    componentIds: () => [...items.values()].filter((item) => item.isComponent).map((item) => item.id),
    allUnits: () => [...units.values()],
  };
}

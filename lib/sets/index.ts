import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { EXTRA_STANDARD_QUEUE_IDS, STANDARD_QUEUE_NAMES } from "@/config/riot";
import { createSetLookup, type DataDragonFile, type SetDetails, type SetLookup, type UnitItemsFile, type ItemEffectsFile } from "./lookup";
import { queueLabel, resolveStandardQueueIds, type QueuesFile } from "./queues";

export type { SetItem, SetLookup, SetRecipe, SetTrait, SetUnit } from "./lookup";

/**
 * Loads the Data Dragon files saved by `npm run fetch-set-data` from
 * data/sets/{set}/. Unit, trait, item and queue names always come from these
 * files, never from code. Files are read once per server process.
 */

const SETS_DIR = path.join(process.cwd(), "data", "sets");
const cache = new Map<string, unknown>();

function readJson<T>(...parts: string[]): T {
  const file = path.join(SETS_DIR, ...parts);
  if (!cache.has(file)) cache.set(file, JSON.parse(readFileSync(file, "utf8")));
  return cache.get(file) as T;
}

/** The live set, as chosen when set data was last downloaded. */
export function currentSetNumber(): number {
  return readJson<{ setNumber: number }>("current.json").setNumber;
}

export type SetManifest = {
  setNumber: number;
  dataDragonVersion: string;
  fetchedAt: string;
  files: string[];
};

export function getSetManifest(setNumber = currentSetNumber()): SetManifest {
  return readJson<SetManifest>(String(setNumber), "manifest.json");
}

export function loadSetFile<T>(fileName: string, setNumber = currentSetNumber()): T {
  return readJson<T>(String(setNumber), fileName);
}

export function getQueues(): QueuesFile {
  return loadSetFile<QueuesFile>("tft-queues.json");
}

/** Queue IDs shown in the match list (normal and ranked, plus hand-listed extras). */
export function standardQueueIds(): Set<number> {
  return resolveStandardQueueIds(getQueues(), STANDARD_QUEUE_NAMES, EXTRA_STANDARD_QUEUE_IDS);
}

export function getQueueLabel(queueId: number): string {
  return queueLabel(getQueues(), queueId);
}

const lookups = new Map<number, SetLookup>();

/** Whether `npm run fetch-set-data` has saved files for this set. */
export function hasSetData(setNumber: number): boolean {
  return existsSync(path.join(SETS_DIR, String(setNumber), "manifest.json"));
}

/**
 * Names, costs and pictures for a set's units, items and traits. Null when
 * that set's files were never downloaded (for example, games from an older
 * set), so callers can skip those games instead of failing.
 */
export function getSetLookup(setNumber: number): SetLookup | null {
  if (!Number.isInteger(setNumber) || setNumber < 1 || !hasSetData(setNumber)) return null;
  let lookup = lookups.get(setNumber);
  if (!lookup) {
    lookup = createSetLookup({
      setNumber,
      dataDragonVersion: getSetManifest(setNumber).dataDragonVersion,
      champions: loadSetFile<DataDragonFile<{ cost?: number }>>("tft-champion.json", setNumber),
      items: loadSetFile<DataDragonFile>("tft-item.json", setNumber),
      traits: loadSetFile<DataDragonFile>("tft-trait.json", setNumber),
      ...(existsSync(path.join(SETS_DIR, String(setNumber), "tft-augments.json"))
        ? { augments: loadSetFile<DataDragonFile<{ description?: string }>>("tft-augments.json", setNumber) }
        : {}),
      details: existsSync(path.join(SETS_DIR, String(setNumber), "set-details.json"))
        ? loadSetFile<SetDetails>("set-details.json", setNumber)
        : undefined,
      ...(existsSync(path.join(SETS_DIR, String(setNumber), "unit-items.json"))
        ? { unitItems: loadSetFile<UnitItemsFile>("unit-items.json", setNumber) }
        : {}),
      ...(existsSync(path.join(SETS_DIR, String(setNumber), "item-effects.json"))
        ? { itemEffects: loadSetFile<ItemEffectsFile>("item-effects.json", setNumber) }
        : {}),
    });
    lookups.set(setNumber, lookup);
  }
  return lookup;
}

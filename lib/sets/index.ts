import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { PATCH_CALENDAR } from "@/config/patches";
import { EXTRA_STANDARD_QUEUE_IDS, STANDARD_QUEUE_NAMES } from "@/config/riot";
import { previewSet } from "./preview";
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

/**
 * data/sets/current.json: the one place that says which set and patch the
 * site is on. `setNumber` is written by `npm run fetch-set-data`; `patch` is
 * edited by hand at every patch, after checking the live game (the same day
 * config/patches.ts gets the patch's start date). Every page that shows a
 * patch reads it through `currentPatch()`.
 */
type CurrentFile = { setNumber: number; patch: string };

/**
 * current.json, or the PREVIEW_SET set and its first patch when that override
 * applies (lib/sets/preview.ts: local dev and Vercel previews only, and only
 * for a set with downloaded files). Server only, like the rest of this file.
 */
function currentFile(): CurrentFile {
  const live = readJson<CurrentFile>("current.json");
  const preview = previewSet({ value: process.env.PREVIEW_SET, vercelEnv: process.env.VERCEL_ENV, hasData: hasSetData, calendar: PATCH_CALENDAR });
  return preview && preview.setNumber !== live.setNumber ? preview : live;
}

/** The live set, as chosen when set data was last downloaded (or the PREVIEW_SET set). */
export function currentSetNumber(): number {
  return currentFile().setNumber;
}

export type CurrentPatch = {
  setNumber: number;
  /** Set-style patch number, like "18.6". */
  patch: string;
  /** When the patch started (config/patches.ts), ISO with offset, or null when the calendar does not list it. */
  startsAt: string | null;
};

/** The current set and patch (data/sets/current.json, or the PREVIEW_SET set) with the patch's start date from the patch calendar. */
export function currentPatch(): CurrentPatch {
  const { setNumber, patch } = currentFile();
  return { setNumber, patch, startsAt: PATCH_CALENDAR.find((p) => p.set === setNumber && p.patch === patch)?.startsAt ?? null };
}

export type SetManifest = {
  setNumber: number;
  dataDragonVersion: string;
  /** "communitydragon-pbe" for files built by `fetch-set-data --pbe` before the set is live; absent for Data Dragon files. */
  source?: string;
  /** The CommunityDragon PBE build (pbe/content-metadata.json) a --pbe run read. */
  communityDragonVersion?: string;
  fetchedAt: string;
  files: string[];
};

export function getSetManifest(setNumber = currentSetNumber()): SetManifest {
  return readJson<SetManifest>(String(setNumber), "manifest.json");
}

export function loadSetFile<T>(fileName: string, setNumber = currentSetNumber()): T {
  return readJson<T>(String(setNumber), fileName);
}

/** Data Dragon's queue list for the current set; an empty list when that set's folder has none (labels read "Other mode"). */
export function getQueues(): QueuesFile {
  const setNumber = currentSetNumber();
  if (!existsSync(path.join(SETS_DIR, String(setNumber), "tft-queues.json"))) return { type: "tft-queue-types", version: "", data: {} };
  return loadSetFile<QueuesFile>("tft-queues.json", setNumber);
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
/** Each unit's held items on the saved boards, one entry per unit per board (for build items, lib/sets/lookup). */
function heldItemsOf(file: { boards?: { units?: { unit: string; items?: string[] }[] }[] }): { unit: string; items: string[] }[] {
  return (file.boards ?? []).flatMap((b) => (b.units ?? []).map((u) => ({ unit: u.unit, items: u.items ?? [] })));
}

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
      ...(existsSync(path.join(SETS_DIR, String(setNumber), "meta-boards.json"))
        ? { heldItems: heldItemsOf(loadSetFile<{ boards?: { units?: { unit: string; items?: string[] }[] }[] }>("meta-boards.json", setNumber)) }
        : {}),
      ...(existsSync(path.join(SETS_DIR, String(setNumber), "item-effects.json"))
        ? { itemEffects: loadSetFile<ItemEffectsFile>("item-effects.json", setNumber) }
        : {}),
    });
    lookups.set(setNumber, lookup);
  }
  return lookup;
}

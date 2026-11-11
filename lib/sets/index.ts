import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";
import { EXTRA_STANDARD_QUEUE_IDS, STANDARD_QUEUE_NAMES } from "@/config/riot";
import { queueLabel, resolveStandardQueueIds, type QueuesFile } from "./queues";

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

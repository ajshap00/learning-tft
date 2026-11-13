import { PATCH_BOUNDARY_BUFFER_MS, PATCH_CALENDAR, type PatchStart } from "@/config/patches";

export type PatchOfGame = { patch: string; boundary: boolean };

function startMs(entry: PatchStart): number {
  return Date.parse(entry.startsAt);
}

/** Calendar entries oldest first (the config is written that way, but this does not rely on it). */
function ordered(calendar: readonly PatchStart[]): PatchStart[] {
  return [...calendar].sort((a, b) => startMs(a) - startMs(b));
}

/**
 * The patch a game of this set was played on, from the calendar, or null
 * when the calendar has no patch of that set started by then. `boundary` is
 * true within the buffer after the patch's listed start.
 */
export function patchOfGame(
  setNumber: number,
  playedAtMs: number,
  { calendar = PATCH_CALENDAR, bufferMs = PATCH_BOUNDARY_BUFFER_MS }: { calendar?: readonly PatchStart[]; bufferMs?: number } = {},
): PatchOfGame | null {
  let found: PatchStart | null = null;
  for (const entry of ordered(calendar)) {
    if (entry.set === setNumber && startMs(entry) <= playedAtMs) found = entry;
  }
  if (!found) return null;
  return { patch: found.patch, boundary: playedAtMs < startMs(found) + bufferMs };
}

/**
 * Patches whose trimmed raw copies are kept at this time: the current patch
 * and the one before it (owner, 2026-11-13: the last 2 patches).
 */
export function rawKeepPatches(nowMs: number, calendar: readonly PatchStart[] = PATCH_CALENDAR): string[] {
  const started = ordered(calendar).filter((entry) => startMs(entry) <= nowMs);
  return started.slice(-2).map((entry) => entry.patch);
}

/** When a patch starts (ms), or 0 when the calendar does not list it for that set. */
export function patchStartMs(setNumber: number, patch: string, calendar: readonly PatchStart[] = PATCH_CALENDAR): number {
  const entry = calendar.find((p) => p.set === setNumber && p.patch === patch);
  return entry ? startMs(entry) : 0;
}

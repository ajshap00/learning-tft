"use client";

// Browser side of lesson replays (lib/lessons/replay-store): reads and writes
// the device-only replay history. If storage is blocked, the history is kept
// in memory for this visit and replays still work.
import {
  finishReplay,
  loadReplayStore,
  nextReplay,
  openReplay,
  saveReplayStore,
  entryFor,
  type ReplayStore,
  type StorageLike,
} from "@/lib/lessons/replay-store";

/** Fired on this window when a replay is finished, so the lesson's "Replayed N times" line can update. */
export const REPLAY_CHANGE_EVENT = "learning-tft:replay-change";

let memory: ReplayStore | null = null;

function getStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function read(): ReplayStore {
  return memory ?? loadReplayStore(getStorage());
}

function write(store: ReplayStore) {
  memory = saveReplayStore(getStorage(), store) ? null : store;
}

/** Open a finished lesson's replay: the one already open, or a fresh pick that is remembered. */
export function openStoredReplay(lessonId: string, replayIds: readonly string[]): { replayId: string | undefined; done: number } {
  const before = read();
  const { store, replayId } = openReplay(before, lessonId, replayIds, Date.now());
  if (store !== before) write(store);
  return { replayId, done: entryFor(store, lessonId).done };
}

/** "Try another situation": leave the open replay for another one, remembered. */
export function nextStoredReplay(lessonId: string, replayIds: readonly string[]): string | undefined {
  const { store, replayId } = nextReplay(read(), lessonId, replayIds, Date.now());
  write(store);
  return replayId;
}

/** A replay's last check answered: count it as practice, and let the next visit pick a fresh one. */
export function finishStoredReplay(lessonId: string, replayId: string) {
  write(finishReplay(read(), lessonId, replayId, Date.now()));
  window.dispatchEvent(new Event(REPLAY_CHANGE_EVENT));
}

/** How many replays of the lesson were finished on this device. */
export function storedReplayCount(lessonId: string): number {
  return entryFor(read(), lessonId).done;
}

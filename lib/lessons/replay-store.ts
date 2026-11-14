// Which replay of a finished lesson to show, kept on this device only (no
// account, no server: the owner wants minimal data). Pure functions: storage
// and the time are passed in, so this file never touches `window` and is
// tested in node. Kept apart from lesson progress (./progress), which the
// account sync replaces wholesale.
//
// Per lesson: the replay open right now (kept until it is finished or the
// player asks for another, so a refresh or coming back shows the same one),
// when each replay was last picked, and how many replays were finished.

export const REPLAY_KEY = "learning-tft:replays:v1";

export interface ReplayEntry {
  /** The replay open right now, by id. */
  current?: string;
  /** When each replay was last picked (ms since 1970), by id. */
  seen: Record<string, number>;
  /** Replays finished (practice): never changes the lesson's own result. */
  done: number;
  /** When the last replay was finished (ms). */
  lastDone?: number;
}

export type ReplayStore = Record<string, ReplayEntry>;

/** The parts of the Web Storage API this module uses. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const emptyEntry = (): ReplayEntry => ({ seen: {}, done: 0 });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isTime = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** Read a stored string. Anything missing or malformed becomes an empty store; bad entries and fields are dropped. */
export function parseReplayStore(raw: string | null | undefined): ReplayStore {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!isRecord(data)) return {};
  const store: ReplayStore = {};
  for (const [lessonId, value] of Object.entries(data)) {
    if (!isRecord(value)) continue;
    const seen: Record<string, number> = {};
    if (isRecord(value.seen)) for (const [id, at] of Object.entries(value.seen)) if (isTime(at)) seen[id] = at;
    const done = typeof value.done === "number" && Number.isInteger(value.done) && value.done > 0 ? value.done : 0;
    store[lessonId] = {
      ...(typeof value.current === "string" ? { current: value.current } : {}),
      seen,
      done,
      ...(isTime(value.lastDone) ? { lastDone: value.lastDone } : {}),
    };
  }
  return store;
}

export function entryFor(store: ReplayStore, lessonId: string): ReplayEntry {
  return store[lessonId] ?? emptyEntry();
}

/**
 * The replay to show next: the first, in order, never picked on this device;
 * when every one has been picked, the one picked longest ago. `skip` (the
 * replay just left) is passed over whenever another exists.
 */
export function pickReplay(entry: ReplayEntry, replayIds: readonly string[], skip?: string): string | undefined {
  const pool = replayIds.length > 1 && skip ? replayIds.filter((id) => id !== skip) : [...replayIds];
  const fresh = pool.find((id) => entry.seen[id] === undefined);
  if (fresh) return fresh;
  let oldest: string | undefined;
  for (const id of pool) if (oldest === undefined || entry.seen[id] < entry.seen[oldest]) oldest = id;
  return oldest;
}

/**
 * Open a finished lesson: keep the replay already open when it still exists,
 * otherwise pick one and remember it. Calling it again returns the same
 * replay, so a refresh never changes it.
 */
export function openReplay(store: ReplayStore, lessonId: string, replayIds: readonly string[], now: number): { store: ReplayStore; replayId: string | undefined } {
  const entry = entryFor(store, lessonId);
  if (entry.current && replayIds.includes(entry.current)) return { store, replayId: entry.current };
  const replayId = pickReplay(entry, replayIds);
  if (!replayId) return { store, replayId: undefined };
  return { store: { ...store, [lessonId]: { ...entry, current: replayId, seen: { ...entry.seen, [replayId]: now } } }, replayId };
}

/** "Try another situation": leave the open replay and pick another (the one picked longest ago when all were seen). */
export function nextReplay(store: ReplayStore, lessonId: string, replayIds: readonly string[], now: number): { store: ReplayStore; replayId: string | undefined } {
  const entry = entryFor(store, lessonId);
  const replayId = pickReplay(entry, replayIds, entry.current);
  if (!replayId) return { store, replayId: undefined };
  return { store: { ...store, [lessonId]: { ...entry, current: replayId, seen: { ...entry.seen, [replayId]: now } } }, replayId };
}

/** A replay finished: count it as practice and let the next visit pick a fresh one. */
export function finishReplay(store: ReplayStore, lessonId: string, replayId: string, now: number): ReplayStore {
  const { current, ...entry } = entryFor(store, lessonId);
  return {
    ...store,
    [lessonId]: { ...entry, ...(current && current !== replayId ? { current } : {}), done: entry.done + 1, lastDone: now },
  };
}

/** "Replayed once", "Replayed 3 times", or undefined before the first finished replay. */
export function replayedLine(done: number): string | undefined {
  if (done <= 0) return undefined;
  return done === 1 ? "Replayed once" : `Replayed ${done} times`;
}

// Storage wrappers: every access is guarded, so blocked or full storage never breaks a lesson.

export function loadReplayStore(storage: StorageLike | null | undefined): ReplayStore {
  if (!storage) return {};
  try {
    return parseReplayStore(storage.getItem(REPLAY_KEY));
  } catch {
    return {};
  }
}

/** Returns false when the value could not be saved. */
export function saveReplayStore(storage: StorageLike | null | undefined, store: ReplayStore): boolean {
  if (!storage) return false;
  try {
    storage.setItem(REPLAY_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

/**
 * Whether a lesson page may choose, once, between the lesson and a replay
 * (components/lesson/LessonPlayer): "now", "wait" (keep the lesson on show:
 * likely a guest, still unknown) or "hold" (signed in, the account's progress
 * is still on its way: show a placeholder, not the lesson, so a second device
 * does not open the lesson and then switch). Finished on this device already
 * means now: the account's copy only adds lessons (lib/lessons/progress
 * mergeProgress). A guest never waits; `timedOut` stops a slow sync from
 * holding the page for ever.
 */
export function replayDecision(input: {
  hydrated: boolean;
  completedHere: boolean;
  account: { status: "unknown" } | { status: "guest" } | { status: "signed-in"; userId: string };
  syncedFor: string | null;
  timedOut: boolean;
}): "now" | "wait" | "hold" {
  const { hydrated, completedHere, account, syncedFor, timedOut } = input;
  if (!hydrated) return "wait";
  if (completedHere || account.status === "guest" || timedOut) return "now";
  if (account.status === "unknown") return "wait";
  return syncedFor === account.userId ? "now" : "hold";
}

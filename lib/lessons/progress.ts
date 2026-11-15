// Lesson progress, kept on this device only (no accounts yet).
// Pure functions: storage and lesson lists are passed in as arguments, so this
// file never touches `window` and can be tested in a node environment.

export const PROGRESS_KEY = "learning-tft:progress:v1";

export interface LessonResult {
  /** True when the first answer the player checked was the right one. */
  firstTryCorrect: boolean;
  /** When the lesson was finished (ms since 1970). Missing on lessons saved before times were kept. */
  at?: number;
}

export interface Progress {
  version: 1;
  /** Completed lessons, keyed by lesson id. */
  completed: Record<string, LessonResult>;
}

/** The parts of the Web Storage API this module uses. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function emptyProgress(): Progress {
  return { version: 1, completed: {} };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Read a stored progress string. Anything missing, malformed or from another
 * version becomes empty progress; individual bad entries are dropped.
 */
export function parseProgress(raw: string | null | undefined): Progress {
  if (!raw) return emptyProgress();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return emptyProgress();
  }
  if (!isRecord(data) || data.version !== 1 || !isRecord(data.completed)) {
    return emptyProgress();
  }
  const completed: Record<string, LessonResult> = {};
  for (const [id, entry] of Object.entries(data.completed)) {
    if (isRecord(entry) && typeof entry.firstTryCorrect === "boolean") {
      const at = entry.at;
      completed[id] =
        typeof at === "number" && Number.isFinite(at)
          ? { firstTryCorrect: entry.firstTryCorrect, at }
          : { firstTryCorrect: entry.firstTryCorrect };
    }
  }
  return { version: 1, completed };
}

export function serializeProgress(progress: Progress): string {
  return JSON.stringify(progress);
}

/**
 * Mark a lesson as completed at time `at` (ms). If it was already completed,
 * the original result is kept (and returned as the same object), so going
 * back to a lesson never changes it.
 */
export function recordResult(
  progress: Progress,
  lessonId: string,
  firstTryCorrect: boolean,
  at: number = Date.now(),
): Progress {
  if (progress.completed[lessonId]) return progress;
  return {
    version: 1,
    completed: { ...progress.completed, [lessonId]: { firstTryCorrect, at } },
  };
}

/**
 * Progress from the server and from this device put together: every lesson
 * done on either side. A lesson done on both keeps the earlier result (the
 * first result counts); when either side has no time, the server's copy wins.
 * Neither input is changed.
 */
export function mergeProgress(server: Progress, device: Progress): Progress {
  const completed: Record<string, LessonResult> = {};
  for (const [id, result] of Object.entries(device.completed)) completed[id] = { ...result };
  for (const [id, result] of Object.entries(server.completed)) {
    const mine = completed[id];
    const deviceEarlier = mine?.at !== undefined && result.at !== undefined && mine.at < result.at;
    if (!deviceEarlier) completed[id] = { ...result };
  }
  return { version: 1, completed };
}

/** Progress without the given lessons (start one track again, keep the other). */
export function forgetLessons(progress: Progress, lessonIds: readonly string[]): Progress {
  const completed = { ...progress.completed };
  for (const id of lessonIds) delete completed[id];
  return { version: 1, completed };
}

export function isCompleted(progress: Progress, lessonId: string): boolean {
  return Object.prototype.hasOwnProperty.call(progress.completed, lessonId);
}

/** The first lesson in order that is not completed, or undefined when all are. */
export function firstUncompletedLessonId(
  progress: Progress,
  lessonIds: readonly string[],
): string | undefined {
  return lessonIds.find((id) => !isCompleted(progress, id));
}

export interface ProgressSummary {
  total: number;
  completed: number;
  firstTryCorrect: number;
}

/** Counts for the given lessons only; stored ids that are not in the list are ignored. */
export function summarize(progress: Progress, lessonIds: readonly string[]): ProgressSummary {
  let completed = 0;
  let firstTryCorrect = 0;
  for (const id of lessonIds) {
    const result = progress.completed[id];
    if (!result) continue;
    completed += 1;
    if (result.firstTryCorrect) firstTryCorrect += 1;
  }
  return { total: lessonIds.length, completed, firstTryCorrect };
}

/** Every given lesson is done: a track's finish page celebrates only then (an empty list never counts as finished). */
export function isTrackFinished(summary: ProgressSummary): boolean {
  return summary.total > 0 && summary.completed === summary.total;
}

/**
 * A kind, plain sentence about first-try answers, or undefined when nothing
 * was recorded (for example when storage is unavailable).
 */
export function firstTrySentence(summary: ProgressSummary): string | undefined {
  const { completed, firstTryCorrect } = summary;
  if (completed === 0) return undefined;
  if (firstTryCorrect === completed) {
    return completed === 1
      ? "You got the check right on the first try."
      : `You got all ${completed} checks right on the first try.`;
  }
  if (firstTryCorrect === 0) {
    return `You worked through ${completed} ${completed === 1 ? "check" : "checks"} and found every answer. That is how learning works.`;
  }
  return `You got ${firstTryCorrect} of ${completed} right on the first try, and found the rest on a second look.`;
}

// Storage wrappers: every access is guarded, so a blocked or full storage
// never breaks a lesson.

export function loadProgress(storage: StorageLike | null | undefined): Progress {
  if (!storage) return emptyProgress();
  try {
    return parseProgress(storage.getItem(PROGRESS_KEY));
  } catch {
    return emptyProgress();
  }
}

/** Returns false when the value could not be saved. */
export function saveProgress(storage: StorageLike | null | undefined, progress: Progress): boolean {
  if (!storage) return false;
  try {
    storage.setItem(PROGRESS_KEY, serializeProgress(progress));
    return true;
  } catch {
    return false;
  }
}

/** Returns false when the value could not be removed. */
export function clearProgress(storage: StorageLike | null | undefined): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(PROGRESS_KEY);
    return true;
  } catch {
    return false;
  }
}

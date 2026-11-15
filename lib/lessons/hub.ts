// The lessons page's progress picture, from the one progress store
// (lib/lessons/progress.ts): per-track counts, the whole course's count, the
// current track and the next lesson to open. Pure: lesson ids come from the
// registry and progress from useProgress, so stored ids that are no longer
// lessons are never counted.
import { firstUncompletedLessonId, summarize, type Progress } from "./progress";

export interface HubTrackInput {
  id: string;
  /** The track's lesson ids in course order. */
  lessonIds: readonly string[];
}

export interface HubTrackState {
  done: number;
  total: number;
  /** The track's first unfinished lesson, or undefined when the track is done. */
  nextId?: string;
}

export interface HubState {
  tracks: HubTrackState[];
  done: number;
  total: number;
  /** Index of the current track: the preferred one until it is done, then the first unfinished one. */
  current: number;
  /** The lesson to continue with (in the current track), or undefined when every lesson is done. */
  next?: { track: number; lessonId: string; index: number };
}

export function hubState(tracks: readonly HubTrackInput[], progress: Progress, preferredId?: string): HubState {
  const states = tracks.map(({ lessonIds }) => {
    const { completed, total } = summarize(progress, lessonIds);
    const nextId = firstUncompletedLessonId(progress, lessonIds);
    return { done: completed, total, ...(nextId ? { nextId } : {}) };
  });
  const preferred = Math.max(0, tracks.findIndex((t) => t.id === preferredId));
  const firstOpen = states.findIndex((s) => s.nextId !== undefined);
  const current = states[preferred]?.nextId !== undefined || firstOpen === -1 ? preferred : firstOpen;
  const nextId = states[current]?.nextId;
  return {
    tracks: states,
    done: states.reduce((sum, s) => sum + s.done, 0),
    total: states.reduce((sum, s) => sum + s.total, 0),
    current,
    ...(nextId ? { next: { track: current, lessonId: nextId, index: tracks[current].lessonIds.indexOf(nextId) } } : {}),
  };
}

/** How far through a level (or the whole course) the player is, for a progress bar: untouched, partway or complete. */
export interface LevelProgress {
  done: number;
  total: number;
  /** Whole percent done, 0 to 100 (100 only once every lesson is done). */
  percent: number;
  state: "untouched" | "partial" | "complete";
}

/**
 * Lessons done out of a level's lessons, the measure that opens its final quiz,
 * as a share for a bar and a state for its look. Rounds down, so a level one
 * lesson short never shows 100%.
 */
export function levelProgress({ done, total }: { done: number; total: number }): LevelProgress {
  const clamped = Math.max(0, Math.min(done, total));
  const percent = total > 0 ? Math.floor((clamped / total) * 100) : 0;
  const state = total > 0 && clamped >= total ? "complete" : clamped > 0 ? "partial" : "untouched";
  return { done: clamped, total, percent, state };
}

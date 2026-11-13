"use client";

// Browser side of lesson progress. While signed in, each finished lesson is
// also sent to the account (components/account/sync.ts). Reads localStorage through
// useSyncExternalStore: the server and the first client render both see
// "no progress", then stored progress is applied after hydration, so there is
// never a hydration mismatch. If storage is blocked, progress is kept in memory
// for this visit and everything still works.
import { useMemo, useSyncExternalStore } from "react";
import { sendLessonResult } from "@/components/account/sync";
import {
  PROGRESS_KEY,
  clearProgress,
  forgetLessons,
  loadProgress,
  parseProgress,
  recordResult,
  saveProgress,
  serializeProgress,
  type Progress,
  type StorageLike,
} from "@/lib/lessons/progress";

const CHANGE_EVENT = "learning-tft:progress-change";

// Fallback when localStorage cannot be written (private mode, blocked, full).
let memoryRaw: string | null = null;
let useMemory = false;

function getStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readRaw(): string | null {
  if (useMemory) return memoryRaw;
  const storage = getStorage();
  if (!storage) return memoryRaw;
  try {
    return storage.getItem(PROGRESS_KEY);
  } catch {
    return memoryRaw;
  }
}

function notify() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === PROGRESS_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

const getServerSnapshot = () => null;

/** Record a completed lesson. Keeps the first result if it was already done. */
export function completeLesson(lessonId: string, firstTryCorrect: boolean) {
  const current = useMemory ? parseProgress(memoryRaw) : loadProgress(getStorage());
  const next = recordResult(current, lessonId, firstTryCorrect);
  if (next === current) return;
  memoryRaw = serializeProgress(next);
  if (!saveProgress(getStorage(), next)) useMemory = true;
  notify();
  sendLessonResult(lessonId, next.completed[lessonId]);
}

/** Progress as stored right now (outside React). */
export function currentProgress(): Progress {
  return useMemory ? parseProgress(memoryRaw) : loadProgress(getStorage());
}

/** The raw stored string, to tell whether progress changed while something was in flight. */
export function progressSnapshot(): string | null {
  return readRaw();
}

/** Replace this browser's copy with the account's (signed in: the server copy wins after the first upload). */
export function replaceProgress(progress: Progress) {
  memoryRaw = serializeProgress(progress);
  if (!saveProgress(getStorage(), progress)) useMemory = true;
  notify();
}

/** Forget saved progress: only the given lessons, or everything when none are given. */
export function resetProgress(lessonIds?: readonly string[]) {
  if (!lessonIds) {
    memoryRaw = null;
    useMemory = false;
    clearProgress(getStorage());
    notify();
    return;
  }
  const current = useMemory ? parseProgress(memoryRaw) : loadProgress(getStorage());
  const next = forgetLessons(current, lessonIds);
  memoryRaw = serializeProgress(next);
  if (!saveProgress(getStorage(), next)) useMemory = true;
  notify();
}

/**
 * Current progress. `ready` is false on the server and during hydration;
 * treat that as "nothing stored yet".
 */
export function useProgress(): { progress: Progress; ready: boolean } {
  const raw = useSyncExternalStore(subscribe, readRaw, getServerSnapshot);
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const progress = useMemo(() => parseProgress(raw), [raw]);
  return { progress, ready };
}


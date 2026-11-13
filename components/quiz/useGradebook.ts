"use client";

// Browser side of the quiz gradebook, the same way as lesson progress: read
// from localStorage through useSyncExternalStore (server and first client
// render see an empty gradebook, so no hydration mismatch); when storage is
// blocked, answers are kept in memory for this visit.
import { useMemo, useSyncExternalStore } from "react";
import {
  GRADEBOOK_KEY,
  loadGradebook,
  parseGradebook,
  recordAnswer,
  saveGradebook,
  serializeGradebook,
  type Gradebook,
} from "@/lib/quizzes/gradebook";
import type { StorageLike } from "@/lib/lessons/progress";
import type { QuizSubject } from "@/lib/quizzes/types";

const CHANGE_EVENT = "learning-tft:gradebook-change";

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
    return storage.getItem(GRADEBOOK_KEY);
  } catch {
    return memoryRaw;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === GRADEBOOK_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The gradebook as stored right now (outside React, for a before-and-after snapshot). */
export function currentGradebook(): Gradebook {
  return useMemory ? parseGradebook(memoryRaw) : loadGradebook(getStorage());
}

/** Count one quiz answer toward its subject. */
export function recordQuizAnswer(subject: QuizSubject, correct: boolean) {
  const next = recordAnswer(currentGradebook(), subject, correct);
  memoryRaw = serializeGradebook(next);
  if (!saveGradebook(getStorage(), next)) useMemory = true;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Forget every saved quiz answer in this browser (sign out, delete my data). */
export function resetGradebook() {
  memoryRaw = null;
  useMemory = false;
  try {
    getStorage()?.removeItem(GRADEBOOK_KEY);
  } catch {
    // Blocked storage holds nothing to clear.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** The gradebook; `ready` is false on the server and during hydration. */
export function useGradebook(): { book: Gradebook; ready: boolean } {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const book = useMemo(() => parseGradebook(raw), [raw]);
  return { book, ready };
}

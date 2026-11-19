"use client";

import { useSyncExternalStore } from "react";

/**
 * One string kept in this browser's localStorage under `key`, for the quiz
 * gradebook, the unfinished attempt and the attempt history. Every access is
 * guarded; when storage is blocked the value is kept in memory for this visit.
 * Components read it with `useDeviceRaw` (useSyncExternalStore: the server
 * and the first client render see null, so no hydration mismatch) and change
 * it only from event handlers with `write`.
 */
type DeviceStore = {
  read: () => string | null;
  /** Save (null removes it); false when only memory holds it. */
  write: (raw: string | null) => boolean;
  /** Forget it in storage and memory (sign out, delete my data). */
  reset: () => void;
  subscribe: (onChange: () => void) => () => void;
};

/** This browser's localStorage, or null where touching it throws (blocked site data). */
export function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const serverNull = () => null;

export function deviceStore(key: string): DeviceStore {
  const event = `learning-tft:change:${key}`;
  let memoryRaw: string | null = null;
  let useMemory = false;

  function read(): string | null {
    if (useMemory) return memoryRaw;
    const storage = safeLocalStorage();
    if (!storage) return memoryRaw;
    try {
      return storage.getItem(key);
    } catch {
      return memoryRaw;
    }
  }

  function write(raw: string | null): boolean {
    memoryRaw = raw;
    let saved = false;
    const storage = safeLocalStorage();
    if (storage) {
      try {
        if (raw === null) storage.removeItem(key);
        else storage.setItem(key, raw);
        saved = true;
      } catch {
        saved = false;
      }
    }
    if (!saved) useMemory = true;
    window.dispatchEvent(new Event(event));
    return saved;
  }

  function reset() {
    memoryRaw = null;
    useMemory = false;
    try {
      safeLocalStorage()?.removeItem(key);
    } catch {
      // Blocked storage holds nothing to clear.
    }
    window.dispatchEvent(new Event(event));
  }

  function subscribe(onChange: () => void) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === key) onChange();
    };
    window.addEventListener(event, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(event, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }

  return { read, write, reset, subscribe };
}

/** The stored string, kept current; null on the server and during hydration. */
export function useDeviceRaw(store: DeviceStore): string | null {
  return useSyncExternalStore(store.subscribe, store.read, serverNull);
}

const subscribeNothing = () => () => {};

/** False on the server and during hydration, true after. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

let nowCache = 0;
/** The clock, moved on at most every 30 seconds, so a render reads one steady value. */
function readNow(): number {
  const t = Date.now();
  if (t - nowCache > 30_000) nowCache = t;
  return nowCache;
}

/** The time for "2 days ago" lines: null on the server and during hydration, so render stays pure and matches. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribeNothing, readNow, () => null);
}

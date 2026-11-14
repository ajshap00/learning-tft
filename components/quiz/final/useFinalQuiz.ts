"use client";

// Browser side of the final quizzes (lib/quizzes/final.ts): each track's
// results and the question ids its last attempt asked, in one device store,
// and each track's unfinished attempt in its own (never the ordinary quiz's
// ATTEMPT_KEY). Signed in, each finished result is also sent to the account
// (components/account/sync.ts) and the account's copy comes back on each page
// load (components/account/AccountSync.tsx). Final quiz answers never go to
// the subject gradebook.
import { useEffect, useMemo } from "react";
import { sendFinalQuizResult } from "@/components/account/sync";
import {
  FINAL_RESULTS_KEY,
  addFinalResult,
  finalAttemptKey,
  parseFinalAttempt,
  parseFinalDevice,
  serializeFinalDevice,
  type FinalAttempt,
  type FinalDevice,
  type FinalResults,
} from "@/lib/quizzes/final";
import type { AttemptResult } from "@/lib/quizzes/history";
import { TRACK_IDS, type TrackId } from "@/lib/lessons/types";
import { deviceStore, useDeviceRaw, useHydrated } from "../deviceStore";

const results = deviceStore(FINAL_RESULTS_KEY);
const attempts = Object.fromEntries(TRACK_IDS.map((t) => [t, deviceStore(finalAttemptKey(t))])) as Record<TrackId, ReturnType<typeof deviceStore>>;

export function currentFinalDevice(): FinalDevice {
  return parseFinalDevice(results.read());
}

/** The raw stored string, to tell whether the results changed while a request was out. */
export function finalSnapshot(): string | null {
  return results.read();
}

export function saveFinalDevice(next: FinalDevice) {
  results.write(serializeFinalDevice(next));
}

/** Replace the results with the account's (the asked-last-time ids stay: they are this device's own). */
export function replaceFinalResults(next: FinalResults) {
  saveFinalDevice({ ...currentFinalDevice(), results: next });
}

/** Keep a finished final quiz on this device and, signed in, on the account. */
export function recordFinalResult(track: TrackId, result: AttemptResult) {
  saveFinalDevice(addFinalResult(currentFinalDevice(), track, result));
  sendFinalQuizResult(track, result);
}

/** The device copy, kept current; `ready` is false on the server and during hydration (empty then). */
export function useFinalDevice(): { device: FinalDevice; ready: boolean } {
  const raw = useDeviceRaw(results);
  const ready = useHydrated();
  const device = useMemo(() => parseFinalDevice(raw), [raw]);
  return { device, ready };
}

export function currentFinalAttempt(track: TrackId): FinalAttempt | null {
  return parseFinalAttempt(attempts[track].read(), track, Date.now());
}

/** Save a track's attempt, or clear it with null (finished, or replaced). */
export function saveFinalAttempt(track: TrackId, attempt: FinalAttempt | null) {
  attempts[track].write(attempt ? JSON.stringify(attempt) : null);
}

/** A track's saved, unfinished attempt (null on the server and during hydration, or when stale or malformed: dropped then). */
export function useFinalAttempt(track: TrackId): FinalAttempt | null {
  const raw = useDeviceRaw(attempts[track]);
  const attempt = useMemo(() => parseFinalAttempt(raw, track, null), [raw, track]);
  useEffect(() => {
    if (raw !== null && !parseFinalAttempt(raw, track, Date.now())) attempts[track].write(null);
  }, [raw, track]);
  return attempt;
}

/** Forget every final quiz result and unfinished attempt in this browser (sign out, delete my data). */
export function resetFinalQuizDevice() {
  results.reset();
  for (const t of TRACK_IDS) attempts[t].reset();
}

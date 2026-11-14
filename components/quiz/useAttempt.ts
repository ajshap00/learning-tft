"use client";

// Browser side of quiz attempts: the unfinished attempt and the attempt
// history (lib/quizzes/attempt.ts, lib/quizzes/history.ts), each in a device
// store. Device only: never sent to the account.
import { useEffect, useMemo } from "react";
import { ATTEMPT_KEY, parseAttempt, serializeAttempt, type QuizAttempt } from "@/lib/quizzes/attempt";
import { HISTORY_KEY, parseHistory, serializeHistory, type QuizHistory } from "@/lib/quizzes/history";
import { deviceStore, useDeviceRaw, useHydrated } from "./deviceStore";

const attempts = deviceStore(ATTEMPT_KEY);
const history = deviceStore(HISTORY_KEY);

/** The saved, unfinished attempt right now (outside React, for event handlers); null when there is none or it is stale. */
export function currentAttempt(): QuizAttempt | null {
  return parseAttempt(attempts.read(), Date.now());
}

/** Save the attempt, or clear it with null (finished, or replaced by a new one). */
export function saveAttempt(attempt: QuizAttempt | null) {
  attempts.write(attempt ? serializeAttempt(attempt) : null);
}

export function deviceHistory(): QuizHistory {
  return parseHistory(history.read());
}

/** The attempt history, kept current (empty on the server and during hydration). */
export function useDeviceHistory(): QuizHistory {
  const raw = useDeviceRaw(history);
  return useMemo(() => parseHistory(raw), [raw]);
}

export function saveDeviceHistory(next: QuizHistory) {
  history.write(serializeHistory(next));
}

/** Forget the unfinished attempt and the attempt history (with the gradebook: sign out, delete my data). */
export function resetQuizDevice() {
  attempts.reset();
  history.reset();
}

/**
 * The saved, unfinished attempt; `ready` is false on the server and during
 * hydration (null then). A stale or malformed saved attempt is dropped.
 */
export function useSavedAttempt(): { attempt: QuizAttempt | null; ready: boolean } {
  const raw = useDeviceRaw(attempts);
  const ready = useHydrated();
  // Shape only here (render stays pure); the age is checked just below and in event handlers.
  const attempt = useMemo(() => parseAttempt(raw, null), [raw]);
  useEffect(() => {
    if (raw !== null && !parseAttempt(raw, Date.now())) attempts.write(null);
  }, [raw]);
  return { attempt, ready };
}

"use client";

// Browser side of the quiz gradebook, the same way as lesson progress (and,
// signed in, each answer is also sent to the account): kept in a device store
// (./deviceStore: localStorage, read through useSyncExternalStore, so server
// and first client render see an empty gradebook; in memory when storage is
// blocked).
import { useMemo } from "react";
import { sendQuizAnswer } from "@/components/account/sync";
import { GRADEBOOK_KEY, parseGradebook, recordAnswer, serializeGradebook, type Gradebook } from "@/lib/quizzes/gradebook";
import type { QuizSubject } from "@/lib/quizzes/types";
import { deviceStore, useDeviceRaw, useHydrated } from "./deviceStore";
import { resetQuizDevice } from "./useAttempt";

const store = deviceStore(GRADEBOOK_KEY);

/** The gradebook as stored right now (outside React, for a before-and-after snapshot). */
export function currentGradebook(): Gradebook {
  return parseGradebook(store.read());
}

/** Count one quiz answer toward its subject. */
export function recordQuizAnswer(subject: QuizSubject, correct: boolean) {
  const next = recordAnswer(currentGradebook(), subject, correct);
  store.write(serializeGradebook(next));
  const answer = next.answers[subject].at(-1);
  if (answer) sendQuizAnswer(subject, answer.correct, answer.at);
}

/** The raw stored string, to tell whether the gradebook changed while something was in flight. */
export function gradebookSnapshot(): string | null {
  return store.read();
}

/** Replace this browser's copy with the account's (signed in: the server copy wins after the first upload). */
export function replaceGradebook(book: Gradebook) {
  store.write(serializeGradebook(book));
}

/** Forget every saved quiz answer in this browser (sign out, delete my data), with the unfinished attempt and the attempt history. */
export function resetGradebook() {
  store.reset();
  resetQuizDevice();
}

/** The gradebook; `ready` is false on the server and during hydration. */
export function useGradebook(): { book: Gradebook; ready: boolean } {
  const raw = useDeviceRaw(store);
  const ready = useHydrated();
  const book = useMemo(() => parseGradebook(raw), [raw]);
  return { book, ready };
}

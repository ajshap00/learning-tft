"use client";

import { useMemo } from "react";
import { useProgress } from "@/components/lesson/useProgress";
import { FINAL_QUIZ } from "@/config/quiz";
import type { TrackId } from "@/lib/lessons/types";
import { finalStatus, passMark, type FinalStatus } from "@/lib/quizzes/final";
import { useFinalDevice } from "./useFinalQuiz";

/** Where a track's final quiz lives. */
export const finalQuizHref = (track: TrackId) => `/lessons/${track}/final`;

/**
 * A track's final quiz status from this device's lesson progress and results.
 * `ready` is false on the server and during hydration: show nothing that
 * says locked or unlocked until it is true, so neither flashes.
 */
export function useFinalStatus(track: TrackId, lessonIds: readonly string[]): { status: FinalStatus; ready: boolean } {
  const { progress, ready: progressReady } = useProgress();
  const { device, ready: deviceReady } = useFinalDevice();
  const list = device.results[track];
  const status = useMemo(() => finalStatus(lessonIds, progress, list ?? []), [lessonIds, progress, list]);
  return { status, ready: progressReady && deviceReady };
}

const lessonsToGo = (n: number) => `${n} ${n === 1 ? "lesson" : "lessons"} to go`;

/**
 * The status in a few words, the same on every tile: "Locked · 3 lessons to go",
 * "All lessons done · ready", "Best 8 of 12 · pass mark 10", "Passed · best 11 of 12".
 * "All lessons done" and "Passed" are never the same thing.
 */
export function finalStatusLine(status: FinalStatus): string {
  const { best } = status;
  if (status.state === "passed" && best) return `Passed · best ${best.right} of ${best.total}`;
  if (status.state === "locked") return `Locked · ${lessonsToGo(status.remaining.length)}`;
  if (best) return `Best ${best.right} of ${best.total} · pass mark ${passMark(best.total)}`;
  return `All lessons done · ready`;
}

/** "10 of 12 (80%)" for a track's pass mark. */
export function passMarkLine(track: TrackId): string {
  const total = FINAL_QUIZ.questions[track];
  return `${passMark(total)} of ${total} (${Math.round(FINAL_QUIZ.passShare * 100)}%)`;
}

"use client";

import { clearMarker } from "@/lib/account/marker";
import { resetProgress } from "@/components/lesson/useProgress";
import { resetFinalQuizDevice } from "@/components/quiz/final/useFinalQuiz";
import { resetGradebook } from "@/components/quiz/useGradebook";

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Forgets this browser's copies of lesson progress, quiz answers and final
 * quiz results (with any unfinished final quiz), and the
 * account marker: on sign out (so the next person on a shared computer starts
 * fresh; a signed-in player's data is safe on the server) and after deleting
 * an account or a guest's data.
 */
export function clearLocalLearningData() {
  resetProgress();
  resetGradebook();
  resetFinalQuizDevice();
  clearMarker(storage());
}

/** A one-line note to show on the next page (sessionStorage), e.g. after deleting an account. */
export const FLASH_KEY = "learning-tft:flash";

export function setFlash(text: string) {
  try {
    window.sessionStorage.setItem(FLASH_KEY, text);
  } catch {
    // The note is a courtesy; without storage it is skipped.
  }
}

export function takeFlash(): string | null {
  try {
    const text = window.sessionStorage.getItem(FLASH_KEY);
    if (text) window.sessionStorage.removeItem(FLASH_KEY);
    return text;
  } catch {
    return null;
  }
}

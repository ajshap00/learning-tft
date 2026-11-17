"use client";

// Sends each lesson finished, quiz answer given and final quiz finished to the signed-in account
// as it happens (docs/archive/milestone-4-plan.md, section 5). The browser copy is
// saved first and is never undone here: if a send fails (offline, signed out
// meanwhile) the account marker is cleared, so the next page load uploads
// everything again and the missed change reaches the server then.
import { clearMarker } from "@/lib/account/marker";
import type { LessonResult } from "@/lib/lessons/progress";
import type { TrackId } from "@/lib/lessons/types";
import type { AttemptResult } from "@/lib/quizzes/history";
import type { QuizSubject } from "@/lib/quizzes/types";
import { signedInUserId } from "./accountState";

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Sends JSON to one of our routes; true only for a 2xx answer. Never throws. */
export async function sendJson(method: "POST" | "DELETE", url: string, body: unknown): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
    });
    return response.ok;
  } catch {
    return false;
  }
}

function send(url: string, body: unknown) {
  if (!signedInUserId()) return;
  void sendJson("POST", url, body).then((ok) => {
    if (!ok) clearMarker(storage());
  });
}

export function sendLessonResult(lessonId: string, result: LessonResult) {
  send(`/api/lessons/${encodeURIComponent(lessonId)}/complete`, { firstTryCorrect: result.firstTryCorrect, at: result.at });
}

export function sendQuizAnswer(subject: QuizSubject, correct: boolean, at: number | null) {
  send("/api/quizzes/answers", { subject, correct, ...(at === null ? {} : { at }) });
}

export function sendFinalQuizResult(trackId: TrackId, result: AttemptResult) {
  send("/api/quizzes/final", { trackId, right: result.right, total: result.total, at: result.at });
}

/**
 * "Start again" while signed in: the account forgets the lessons first, so
 * no device brings them back. True when it worked (or nobody is signed in);
 * false means nothing should change in this browser either.
 */
export async function forgetLessonsOnServer(lessonIds: readonly string[]): Promise<boolean> {
  if (!signedInUserId()) return true;
  return sendJson("DELETE", "/api/lessons/progress", { lessonIds });
}

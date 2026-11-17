"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearMarker, readMarker, writeMarker } from "@/lib/account/marker";
import { parseProgress } from "@/lib/lessons/progress";
import { parseFinalResults } from "@/lib/quizzes/final";
import { parseGradebook, serializeGradebook, stampUntimed } from "@/lib/quizzes/gradebook";
import { currentProgress, markProgressSynced, progressSnapshot, replaceProgress } from "@/components/lesson/useProgress";
import { currentFinalDevice, finalSnapshot, replaceFinalResults } from "@/components/quiz/final/useFinalQuiz";
import { currentGradebook, gradebookSnapshot, replaceGradebook } from "@/components/quiz/useGradebook";
import { StatusNotice } from "@/components/ui/StatusNotice";
import { setAccountState } from "./accountState";
import { takeFlash } from "./localData";

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function getJson(url: string): Promise<Record<string, unknown> | null> {
  try {
    const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
    return response.ok ? ((await response.json()) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Once per page load and user, even if the header mounts again. */
let syncedFor: string | null = null;

/**
 * After the first upload: the account's final quiz results replace this
 * browser's, unless they changed while the request was out (then the marker
 * is cleared and the next load uploads again). Its own request, so a failure
 * here never holds up lessons and quiz answers.
 */
async function syncFinalResults() {
  const before = finalSnapshot();
  const data = await getJson("/api/quizzes/final");
  if (!data) return;
  if (finalSnapshot() !== before) {
    clearMarker(storage());
    return;
  }
  replaceFinalResults(parseFinalResults(data.results));
}

/**
 * Brings this browser's lessons, quiz answers and final quiz results in step
 * with the account (docs/archive/milestone-4-plan.md, section 5).
 * - First time for this user here (no matching marker): give untimed
 *   answers a time, upload both, take the merged copies back, set the
 *   marker. The server also claims this browser's guest Riot ID and games
 *   then; when anything moved, the page is refreshed so Profile shows it.
 * - Afterwards: fetch the account's copies and replace this browser's.
 * If this browser's copy changed while a request was out, nothing is
 * replaced and the marker is cleared, so the next load uploads again
 * (a union, so nothing is lost). A failed request changes nothing. The
 * marker is set only once the final quiz results were saved too.
 */
async function syncAccount(userId: string, refresh: () => void) {
  const store = storage();
  if (readMarker(store) === userId) {
    void syncFinalResults();
    const before = [progressSnapshot(), gradebookSnapshot()];
    const [lessons, answers] = await Promise.all([getJson("/api/lessons"), getJson("/api/quizzes/answers")]);
    if (!lessons || !answers) return;
    if (progressSnapshot() !== before[0] || gradebookSnapshot() !== before[1]) {
      clearMarker(store);
      return;
    }
    replaceProgress(parseProgress(JSON.stringify(lessons.progress)));
    replaceGradebook(parseGradebook(JSON.stringify(answers.gradebook)));
    return;
  }

  const book = currentGradebook();
  const stamped = stampUntimed(book, Date.now());
  if (serializeGradebook(stamped) !== serializeGradebook(book)) replaceGradebook(stamped);
  const before = [progressSnapshot(), gradebookSnapshot(), finalSnapshot()];
  let data: Record<string, unknown>;
  try {
    const response = await fetch("/api/account/import", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ progress: currentProgress(), gradebook: stamped, finalResults: currentFinalDevice().results }),
      credentials: "same-origin",
    });
    if (!response.ok) return;
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    return;
  }
  if (progressSnapshot() === before[0] && gradebookSnapshot() === before[1]) {
    replaceProgress(parseProgress(JSON.stringify(data.progress)));
    replaceGradebook(parseGradebook(JSON.stringify(data.gradebook)));
    // Final quiz results not saved (null): keep this browser's and upload again on the next load.
    const finalSaved = typeof data.finalResults === "object" && data.finalResults !== null;
    if (finalSaved && finalSnapshot() === before[2]) {
      replaceFinalResults(parseFinalResults(data.finalResults));
      writeMarker(store, userId);
    }
  }
  const outcome = (data.claim as { outcome?: unknown } | undefined)?.outcome;
  if (typeof outcome === "string" && outcome !== "none") refresh();
}

/**
 * Rendered in the header's account slot on every page, with the signed-in
 * user's ID (or null for a guest). Tells the rest of the page who this is
 * and keeps lessons and quiz answers in step with the account. With no
 * session it forgets the account marker, so anything done while signed out
 * is uploaded again at the next sign-in. Also shows a note left by the
 * previous page (after deleting an account).
 */
export function AccountSync({ userId }: { userId: string | null }) {
  const router = useRouter();
  const [flash, setFlashText] = useState<string | null>(null);
  // Close fades the note out (motion-pop) rather than dropping it at once; it then stays hidden and inert.
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    setAccountState(userId ? { status: "signed-in", userId } : { status: "guest" });
    if (!userId) {
      syncedFor = null;
      markProgressSynced(null);
      clearMarker(storage());
      return;
    }
    if (syncedFor === userId) return;
    syncedFor = userId;
    // Settled on every way out (worked, failed, or skipped), so a lesson waiting on it never waits for ever.
    void syncAccount(userId, () => router.refresh()).finally(() => markProgressSynced(userId));
  }, [userId, router]);

  useEffect(() => {
    // Read once after mount: sessionStorage only exists in the browser. Taking
    // it removes it, so a second run (React's dev double effect) finds nothing
    // and must not hide the note the first run found.
    const text = takeFlash();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (text) setFlashText(text);
  }, []);

  if (!flash) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4">
      <div
        data-state={closed ? "closed" : "open"}
        inert={closed}
        className="motion-pop pointer-events-auto flex max-w-xl items-start gap-2 rounded-control bg-surface shadow-lift"
      >
        <StatusNotice tone="success" className="flex-1">
          {flash}
        </StatusNotice>
        <button
          type="button"
          onClick={() => setClosed(true)}
          className="m-1 inline-flex min-h-12 cursor-pointer items-center rounded-control px-3 text-body font-bold text-ink-muted transition-colors hover:bg-raised hover:text-ink"
        >
          Close
        </button>
      </div>
    </div>
  );
}

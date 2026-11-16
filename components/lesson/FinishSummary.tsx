"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { forgetLessonsOnServer } from "@/components/account/sync";
import { FinalQuiz, type FinalLesson, type FinalTrack } from "@/components/quiz/final/FinalQuiz";
import { Button } from "@/components/ui/Button";
import { firstTrySentence, isTrackFinished, summarize } from "@/lib/lessons/progress";
import { resetProgress, useProgress } from "./useProgress";

/** The first-try line (read from this device after hydration). */
export function FirstTryLine({ lessonIds }: { lessonIds: string[] }) {
  const { progress } = useProgress();
  const sentence = firstTrySentence(summarize(progress, lessonIds));
  // Nothing stored (first render, or storage unavailable): show nothing.
  if (!sentence) return null;
  return (
    <p className="mx-auto mt-6 max-w-md animate-rise rounded-control bg-accent-tint px-4 py-3 text-lg font-bold text-ink">
      {sentence}
    </p>
  );
}

/**
 * A track's finish page body, decided in the browser from saved progress
 * (guests use this browser's): the celebration (children) only once every
 * lesson is done; before that, the same "lessons to go" card the final quiz
 * page shows, with Continue. "Start again" sits under either once at least
 * one lesson is done. Holds its height until progress has loaded.
 */
export function FinishGate({ track, lessons, children }: { track: FinalTrack; lessons: FinalLesson[]; children: ReactNode }) {
  const { progress, ready } = useProgress();
  const lessonIds = useMemo(() => lessons.map((l) => l.id), [lessons]);
  if (!ready) return <div aria-hidden="true" className="min-h-[28rem]" />;
  const summary = summarize(progress, lessonIds);
  const first = lessons[0];
  return (
    <>
      {isTrackFinished(summary) ? children : <FinalQuiz track={track} lessons={lessons} pool={null} heading={`The ${track.level} finish line`} />}
      {first && summary.completed > 0 && <StartAgain count={summary.completed} firstLessonHref={first.href} lessonIds={lessonIds} />}
    </>
  );
}

type StartAgainState = "idle" | "confirm" | "busy" | "failed";

/**
 * "Start again": a quiet text button that first asks "Clear your N finished
 * lessons?" (Cancel or Escape leaves everything as it was). On yes, signed
 * in, the account forgets the lessons first; if that fails, nothing changes
 * and a plain line says so. Then this browser forgets them and the first
 * lesson opens. Focus moves to Cancel when the question opens and back to
 * "Start again" when it closes.
 */
function StartAgain({ count, firstLessonHref, lessonIds }: { count: number; firstLessonHref: string; lessonIds: string[] }) {
  const router = useRouter();
  const [state, setState] = useState<StartAgainState>("idle");
  const wrap = useRef<HTMLDivElement | null>(null);
  const focusNext = useRef<"start" | "cancel" | "confirm" | null>(null);
  const questionId = useId();
  const busy = state === "busy";

  useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    focusNext.current = null;
    wrap.current?.querySelector<HTMLButtonElement>(`[data-focus="${target}"]`)?.focus();
  }, [state]);

  function move(next: StartAgainState, focus: "start" | "cancel" | "confirm") {
    focusNext.current = focus;
    setState(next);
  }

  async function confirm() {
    setState("busy");
    if (!(await forgetLessonsOnServer(lessonIds))) {
      move("failed", "confirm");
      return;
    }
    resetProgress(lessonIds);
    router.push(firstLessonHref);
  }

  const lessonsWord = count === 1 ? "lesson" : "lessons";
  return (
    <div ref={wrap} className="mt-8 flex flex-col items-center text-center">
      {state === "idle" ? (
        <Button variant="ghost" data-focus="start" onClick={() => move("confirm", "cancel")}>
          Start again
        </Button>
      ) : (
        <div
          role="group"
          aria-labelledby={questionId}
          className="flex w-full animate-rise flex-col items-center gap-4 rounded-card bg-surface p-5 shadow-card sm:w-auto sm:p-6"
          onKeyDown={(e) => {
            if (e.key !== "Escape" || busy) return;
            e.preventDefault();
            move("idle", "start");
          }}
        >
          <p id={questionId} className="m-0 max-w-md text-lg">
            Clear your {count} finished {lessonsWord}? This can&apos;t be undone.
          </p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button variant="secondary" data-focus="cancel" disabled={busy} fullWidth className="sm:w-auto" onClick={() => move("idle", "start")}>
              Cancel
            </Button>
            <Button variant="ghost" data-focus="confirm" disabled={busy} fullWidth className="sm:w-auto" onClick={confirm}>
              {busy ? "Clearing…" : `Clear ${count} ${lessonsWord}`}
            </Button>
          </div>
          {state === "failed" && (
            <p role="alert" className="m-0 max-w-xs text-base text-retry">
              We couldn&apos;t clear your lessons just now. Check your connection, then try again.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

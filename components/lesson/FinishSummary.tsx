"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { forgetLessonsOnServer } from "@/components/account/sync";
import { Button } from "@/components/ui/Button";
import { firstTrySentence, summarize } from "@/lib/lessons/progress";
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
 * "Start again": clears this track's saved progress and opens its first
 * lesson. Signed in, the account forgets the lessons first; if that fails,
 * nothing changes and a plain line says so.
 */
export function StartAgainButton({ firstLessonHref, lessonIds }: { firstLessonHref: string; lessonIds: string[] }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  return (
    <div className="flex flex-col items-center gap-2 sm:items-start">
      <Button
        variant="secondary"
        size="lg"
        fullWidth
        className="sm:w-auto"
        disabled={state === "busy"}
        onClick={async () => {
          setState("busy");
          if (!(await forgetLessonsOnServer(lessonIds))) {
            setState("failed");
            return;
          }
          resetProgress(lessonIds);
          router.push(firstLessonHref);
        }}
      >
        Start again
      </Button>
      {state === "failed" && (
        <p role="alert" className="m-0 max-w-xs text-base text-retry">
          We couldn&apos;t start the lesson again just now. Check your connection, then try again.
        </p>
      )}
    </div>
  );
}

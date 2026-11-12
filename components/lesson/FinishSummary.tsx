"use client";

import { useRouter } from "next/navigation";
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

/** "Start again": clears this track's saved progress and opens its first lesson. */
export function StartAgainButton({ firstLessonHref, lessonIds }: { firstLessonHref: string; lessonIds?: string[] }) {
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      size="lg"
      fullWidth
      className="sm:w-auto"
      onClick={() => {
        resetProgress(lessonIds);
        router.push(firstLessonHref);
      }}
    >
      Start again
    </Button>
  );
}

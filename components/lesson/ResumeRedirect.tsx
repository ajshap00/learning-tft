"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { firstUncompletedLessonId } from "@/lib/lessons/progress";
import { useProgress } from "./useProgress";

type ResumeRedirectProps = {
  /** Base path of the track, for example "/lessons/quick-start". */
  basePath: string;
  lessonIds: string[];
};

/**
 * Sends the player to the first lesson they have not finished, or to the
 * finish screen when all are done. Progress lives in the browser, so this
 * happens after hydration; the page around it shows a plain link meanwhile.
 */
export function ResumeRedirect({ basePath, lessonIds }: ResumeRedirectProps) {
  const router = useRouter();
  const { progress, ready } = useProgress();

  useEffect(() => {
    if (!ready) return;
    const next = firstUncompletedLessonId(progress, lessonIds);
    router.replace(next ? `${basePath}/${next}` : `${basePath}/done`);
  }, [ready, progress, lessonIds, basePath, router]);

  return null;
}

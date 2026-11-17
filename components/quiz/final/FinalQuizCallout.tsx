"use client";

import { ArrowRightIcon, CheckIcon } from "@/components/lesson/icons";
import { LessonIcon } from "@/components/lesson/LessonIcon";
import { Button } from "@/components/ui/Button";
import { FINAL_QUIZ } from "@/config/quiz";
import type { TrackId } from "@/lib/lessons/types";
import { finalQuizHref, passMarkLine, useFinalStatus } from "./status";

/**
 * The finish page's final quiz block, under "All lessons done": once every
 * lesson is done, "Take the final quiz" (the page's one yellow button) with
 * the question count and pass mark; once passed, the best score and a quiet
 * "Take it again"; with lessons left (a visit before finishing), how many.
 * Holds its height until stored progress has loaded.
 */
export function FinalQuizCallout({ trackId, lessonIds, level }: { trackId: TrackId; lessonIds: readonly string[]; level: string }) {
  const { status, ready } = useFinalStatus(trackId, lessonIds);
  const href = finalQuizHref(trackId);
  const count = FINAL_QUIZ.questions[trackId];
  if (!ready) return <div aria-hidden="true" className="mt-8 min-h-36" />;
  const passed = status.state === "passed";
  return (
    <section aria-labelledby="final-callout" className="mt-8 flex animate-rise flex-col items-start gap-4 rounded-card bg-surface p-5 shadow-card sm:flex-row sm:items-center sm:p-6">
      <span
        aria-hidden="true"
        className={`inline-flex size-14 shrink-0 items-center justify-center rounded-control ${passed ? "bg-correct-tint text-correct" : status.unlocked ? "bg-raised text-ink ring-1 ring-line-strong" : "bg-sunken text-ink-muted"}`}
      >
        {passed ? <CheckIcon size={28} /> : <LessonIcon name="flag" size={28} />}
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="final-callout" className="text-h3">
          {passed ? `${level} final quiz passed` : `${level} final quiz`}
        </h2>
        <p className="mt-1 text-body leading-snug text-ink-muted">
          {passed && status.best
            ? `Best score ${status.best.right} of ${status.best.total}. Take it again any time to keep it fresh.`
            : status.unlocked
              ? `All lessons done, so it is open: ${count} questions, pass mark ${passMarkLine(trackId)}.`
              : `It opens once every lesson is done. ${status.remaining.length} to go.`}
        </p>
      </div>
      {passed ? (
        <Button href={href} variant="secondary" size="lg" fullWidth className="sm:w-auto">
          Take it again
        </Button>
      ) : status.unlocked ? (
        <Button href={href} variant="advance" size="lg" fullWidth className="sm:w-auto">
          Take the final quiz
          <ArrowRightIcon size={20} />
        </Button>
      ) : null}
    </section>
  );
}

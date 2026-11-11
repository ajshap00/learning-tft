"use client";

import { isCompleted } from "@/lib/lessons/progress";
import { useProgress } from "./useProgress";

type ProgressDotsProps = {
  lessonIds: string[];
  /** Zero-based index of the lesson on screen. */
  currentIndex: number;
};

/** One dot per lesson: current one wider, completed ones filled. */
export function ProgressDots({ lessonIds, currentIndex }: ProgressDotsProps) {
  const { progress } = useProgress();
  const total = lessonIds.length;
  const doneCount = lessonIds.filter((id) => isCompleted(progress, id)).length;

  return (
    <div className="flex items-center justify-between gap-4">
      <ol aria-hidden="true" className="flex list-none items-center gap-1.5 sm:gap-2">
        {lessonIds.map((id, i) => {
          const current = i === currentIndex;
          const done = isCompleted(progress, id);
          let look = "size-2.5 border-2 border-line-strong bg-transparent";
          if (done) look = "size-2.5 border-2 border-primary bg-primary";
          if (current) {
            look = `h-2.5 w-7 border-2 border-primary ${done ? "bg-primary" : "bg-primary-tint"}`;
          }
          return (
            <li
              key={id}
              className={`rounded-full transition-[width,background-color] duration-300 ${look}`}
            />
          );
        })}
      </ol>
      <p className="text-sm font-bold text-ink-muted">
        Lesson {currentIndex + 1} of {total}
        {doneCount > 0 && <span className="sr-only">, {doneCount} completed</span>}
      </p>
    </div>
  );
}

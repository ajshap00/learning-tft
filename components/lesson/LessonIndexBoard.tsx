"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { firstUncompletedLessonId, isCompleted } from "@/lib/lessons/progress";
import { ArrowRightIcon, CheckIcon } from "./icons";
import { useProgress } from "./useProgress";

type LessonTile = { id: string; title: string; subtitle: string };

/**
 * Every lesson as a tile with its title and subtitle. Finished lessons show
 * "Done"; the first unfinished one is the single lit tile, "Start here" before
 * any lesson is done and "Up next" after, and a Continue button opens it.
 * Progress is read from this device after hydration.
 */
export function LessonIndexBoard({
  basePath,
  lessons,
  compact = false,
}: {
  basePath: string;
  lessons: LessonTile[];
  /** A second track on the same page: tiles and a count, no Continue button (one primary per screen). */
  compact?: boolean;
}) {
  const { progress, ready } = useProgress();
  const ids = lessons.map((l) => l.id);
  const nextId = ready ? firstUncompletedLessonId(progress, ids) : ids[0];
  const doneCount = ids.filter((id) => isCompleted(progress, id)).length;
  const next = lessons.find((l) => l.id === nextId);

  return (
    <>
      {compact ? (
        <p className="mt-3 text-base text-ink-muted">
          {doneCount} of {lessons.length} lessons done.
        </p>
      ) : (
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
        {next ? (
          <Button href={`${basePath}/${next.id}`} size="lg" className="w-full sm:w-auto">
            {doneCount === 0 ? "Start with lesson 1" : `Continue: ${next.title}`}
            <ArrowRightIcon />
          </Button>
        ) : (
          <Button href={`${basePath}/done`} size="lg" className="w-full sm:w-auto">
            All done: see what is next
            <ArrowRightIcon />
          </Button>
        )}
        <p className="text-base text-ink-muted" aria-live="polite">
          Do them in order, one at a time. {doneCount} of {lessons.length} done.
        </p>
      </div>
      )}

      <ol className="perspective-stage mt-8 grid list-none grid-cols-1 gap-3 p-0 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {lessons.map((lesson, i) => {
          const done = isCompleted(progress, lesson.id);
          const upNext = !compact && lesson.id === nextId;
          return (
            <li key={lesson.id} className="animate-flip-in" style={{ animationDelay: `${100 + i * 45}ms` }}>
              <Link
                href={`${basePath}/${lesson.id}`}
                className={`group flex h-full flex-col rounded-card p-4 min-[420px]:min-h-36 sm:p-5 no-underline transition-[transform,background-color] duration-200 ease-out hover:-translate-y-1 ${
                  upNext ? "bg-raised text-ink shadow-lift ring-2 ring-accent" : "bg-surface text-ink shadow-card hover:bg-raised"
                }`}
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="font-display text-2xl leading-none text-accent sm:text-3xl">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {done && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-correct-tint px-2.5 py-1 text-sm font-bold text-correct">
                      <CheckIcon size={14} />
                      Done
                    </span>
                  )}
                  {upNext && !done && (
                    <span className="rounded-full bg-accent px-2.5 py-1 text-sm font-bold text-on-accent">
                      {doneCount === 0 ? "Start here" : "Up next"}
                    </span>
                  )}
                </span>
                <span className="mt-2 block min-[420px]:mt-3">
                  <span className="block text-xl leading-tight font-extrabold">{lesson.title}</span>
                  <span className="mt-1 block text-base leading-snug text-ink-muted">{lesson.subtitle}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}

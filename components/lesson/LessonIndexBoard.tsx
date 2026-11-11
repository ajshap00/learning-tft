"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { firstUncompletedLessonId, isCompleted } from "@/lib/lessons/progress";
import { ArrowRightIcon, CheckIcon } from "./icons";
import { useProgress } from "./useProgress";

type LessonTile = { id: string; title: string; teaser: string };

/**
 * Every lesson as a tile you can open in any order. Finished lessons show a
 * check; the next unfinished one is lit as "Up next", and a Continue button
 * opens it. Progress is read from this device after hydration.
 */
export function LessonIndexBoard({ basePath, lessons }: { basePath: string; lessons: LessonTile[] }) {
  const { progress, ready } = useProgress();
  const ids = lessons.map((l) => l.id);
  const nextId = ready ? firstUncompletedLessonId(progress, ids) : ids[0];
  const doneCount = ids.filter((id) => isCompleted(progress, id)).length;
  const next = lessons.find((l) => l.id === nextId);

  return (
    <>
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
          {doneCount} of {lessons.length} lessons done. Open any lesson below, in any order.
        </p>
      </div>

      <ol className="perspective-stage mt-8 grid list-none grid-cols-1 gap-3 p-0 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {lessons.map((lesson, i) => {
          const done = isCompleted(progress, lesson.id);
          const upNext = lesson.id === nextId;
          return (
            <li key={lesson.id} className="animate-flip-in" style={{ animationDelay: `${100 + i * 45}ms` }}>
              <Link
                href={`${basePath}/${lesson.id}`}
                className={`group flex h-full min-h-36 flex-col justify-between rounded-card p-5 no-underline transition-[transform,background-color] duration-200 ease-out hover:-translate-y-1 ${
                  upNext ? "bg-primary text-on-primary shadow-press" : "bg-surface text-ink shadow-card hover:bg-raised"
                }`}
              >
                <span className="flex items-start justify-between gap-3">
                  <span className={`font-display text-3xl leading-none ${upNext ? "" : "text-accent"}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {done && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-correct-tint px-2.5 py-1 text-sm font-bold text-correct">
                      <CheckIcon size={14} />
                      Done
                    </span>
                  )}
                  {upNext && !done && (
                    <span className="rounded-full bg-on-primary/15 px-2.5 py-1 font-display text-xs tracking-wide">Up next</span>
                  )}
                </span>
                <span className="mt-4 block">
                  <span className="block text-xl leading-tight font-extrabold">{lesson.title}</span>
                  <span className={`mt-1 block text-base leading-snug ${upNext ? "" : "text-ink-muted"}`}>{lesson.teaser}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}

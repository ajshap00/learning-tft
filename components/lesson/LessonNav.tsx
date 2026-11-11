"use client";

import Link from "next/link";
import { isCompleted } from "@/lib/lessons/progress";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "./icons";
import { useProgress } from "./useProgress";

type LessonNavProps = {
  basePath: string;
  lessons: { id: string; title: string }[];
  /** Zero-based index of the lesson on screen. */
  currentIndex: number;
};

/**
 * Moving between lessons from inside a lesson. On wider screens: one numbered
 * chip per lesson, so any lesson is one click away; the lesson on screen is
 * yellow and finished lessons carry a check. On a phone, where bare numbers
 * say little and nine chips crowd the top, it is "Lesson 3 of 9" between
 * previous and next arrows ("All lessons" in the header lists them by name).
 */
export function LessonNav({ basePath, lessons, currentIndex }: LessonNavProps) {
  const { progress } = useProgress();
  const doneCount = lessons.filter((l) => isCompleted(progress, l.id)).length;
  const previous = lessons[currentIndex - 1];
  const next = lessons[currentIndex + 1];
  const stepLink =
    "flex size-12 items-center justify-center rounded-control bg-surface text-ink no-underline shadow-card hover:bg-raised";

  return (
    <nav aria-label="Lessons">
      {/* Phones: previous, where you are, next. */}
      <div className="flex items-center justify-between gap-3 sm:hidden">
        {previous ? (
          <Link href={`${basePath}/${previous.id}`} className={stepLink}>
            <ArrowLeftIcon size={20} />
            <span className="sr-only">
              Previous lesson: {previous.title}
            </span>
          </Link>
        ) : (
          <span aria-hidden="true" className="size-12" />
        )}
        <p className="text-base font-bold text-ink-muted">
          Lesson {currentIndex + 1} of {lessons.length}
        </p>
        {next ? (
          <Link href={`${basePath}/${next.id}`} className={stepLink}>
            <ArrowRightIcon size={20} />
            <span className="sr-only">Next lesson: {next.title}</span>
          </Link>
        ) : (
          <span aria-hidden="true" className="size-12" />
        )}
      </div>

      {/* Wider screens: every lesson as a chip. */}
      <div className="hidden items-center justify-between gap-4 sm:flex">
        <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
          {lessons.map((lesson, i) => {
            const current = i === currentIndex;
            const done = isCompleted(progress, lesson.id);
            let look = "bg-surface text-ink-muted shadow-card hover:bg-raised hover:text-ink";
            if (done) look = "bg-correct-tint text-correct hover:bg-raised";
            if (current) look = "bg-accent text-on-accent";
            return (
              <li key={lesson.id}>
                <Link
                  href={`${basePath}/${lesson.id}`}
                  aria-current={current ? "page" : undefined}
                  title={lesson.title}
                  className={`relative flex size-12 items-center justify-center rounded-control font-display text-lg no-underline transition-colors duration-150 ${look}`}
                >
                  <span aria-hidden="true">{i + 1}</span>
                  {done && !current && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-correct text-correct-tint"
                    >
                      <CheckIcon size={12} />
                    </span>
                  )}
                  <span className="sr-only">
                    Lesson {i + 1}: {lesson.title}
                    {done ? ", done" : ""}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
        <p className="shrink-0 text-sm font-bold text-ink-muted">
          {doneCount} of {lessons.length} done
        </p>
      </div>
    </nav>
  );
}

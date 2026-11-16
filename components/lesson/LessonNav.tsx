"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { play } from "@/components/game/motion";
import { isCompleted } from "@/lib/lessons/progress";
import { ArrowLeftIcon, ArrowRightIcon } from "./icons";
import { useProgress } from "./useProgress";

type LessonNavProps = {
  basePath: string;
  /** The track's level ("Fundamentals"), named beside the lesson count. */
  level?: string;
  lessons: { id: string; title: string }[];
  /** Zero-based index of the lesson on screen. */
  currentIndex: number;
};

/**
 * The quiet top row of a lesson: "All lessons" back to the track's list on the
 * left; on the right where you are in one line ("Lesson 3 of 9 · Fundamentals")
 * between previous and next arrows. On wide screens a thin strip sits under
 * the line, one short bar per lesson, each a link to its lesson (a 44px target
 * around the thin bar, the title on hover): green when done, yellow for the one
 * on screen (taller, and green once it is done), grey ahead. Phones and tablets
 * show the line only (one counter, not two). Kept small on purpose: the
 * lesson's steps below are the navigation that leads.
 */
export function LessonNav({ basePath, level, lessons, currentIndex }: LessonNavProps) {
  const { progress } = useProgress();
  const previous = lessons[currentIndex - 1];
  const next = lessons[currentIndex + 1];
  // Finishing this lesson's quick check turns its bar green with a short swell (none under reduced motion).
  const currentDone = isCompleted(progress, lessons[currentIndex]?.id ?? "");
  const wasDone = useRef(currentDone);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (currentDone && !wasDone.current) {
      for (const bar of Array.from(navRef.current?.querySelectorAll("[data-current-bar]") ?? [])) {
        play(bar, [{ transform: "scaleY(1)" }, { transform: "scaleY(2.4)", offset: 0.4 }, { transform: "scaleY(1)" }], { speed: "move", id: "lesson-done" });
      }
    }
    wasDone.current = currentDone;
  }, [currentDone]);
  const stepLink =
    "flex size-11 shrink-0 items-center justify-center rounded-control text-ink-muted no-underline transition-colors duration-150 hover:bg-surface hover:text-ink";

  return (
    <nav ref={navRef} aria-label="Lessons" className="flex items-center justify-between gap-3">
      <Link
        href={basePath}
        className="-ml-3 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control px-3 text-base font-bold text-ink-muted no-underline transition-colors duration-150 hover:bg-surface hover:text-ink"
      >
        <ArrowLeftIcon size={18} />
        All lessons
      </Link>

      <div className="flex min-w-0 items-center gap-1 sm:gap-2">
        {previous ? (
          <Link href={`${basePath}/${previous.id}`} className={stepLink}>
            <ArrowLeftIcon size={18} />
            <span className="sr-only">Previous lesson: {previous.title}</span>
          </Link>
        ) : (
          <span aria-hidden="true" className="size-11 shrink-0" />
        )}

        <div className="flex min-w-0 flex-col items-center gap-0.5 lg:items-stretch">
          {/* One line: where you are ("Lesson 3 of 9 · Fundamentals"; "Lesson" is for screen readers only on phones). */}
          <p className="m-0 text-sm leading-tight whitespace-nowrap text-ink-muted lg:text-center">
            <span className="sr-only sm:not-sr-only">Lesson </span>
            <span className="font-bold text-ink tabular">{currentIndex + 1}</span> of {lessons.length}
            {/* The narrowest phones keep the count only on screen; the level stays for screen readers. */}
            {level && <span className="max-[359px]:sr-only"> · {level}</span>}
          </p>

          {/* Wide screens: every bar is a link to its lesson. */}
          <ol className="m-0 -my-3 hidden list-none items-center p-0 lg:flex">
            {lessons.map((lesson, i) => {
              const current = i === currentIndex;
              const done = isCompleted(progress, lesson.id);
              return (
                <li key={lesson.id}>
                  <Link
                    href={`${basePath}/${lesson.id}`}
                    aria-current={current ? "page" : undefined}
                    title={`${i + 1}. ${lesson.title}`}
                    className="group flex h-11 w-11 items-center justify-center rounded-sm px-1 no-underline"
                  >
                    <span
                      data-current-bar={current ? "" : undefined}
                      className={`w-full rounded-full transition-[background-color,scale] duration-150 ease-snap group-hover:scale-y-150 ${current ? "h-2" : "h-1.5"} ${barLook(current && !done, done)} ${
                        current || done ? "" : "group-hover:bg-ink-muted"
                      }`}
                    />
                    <span className="sr-only">
                      Lesson {i + 1}: {lesson.title}
                      {done ? ", done" : ""}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>

        {next ? (
          <Link href={`${basePath}/${next.id}`} className={stepLink}>
            <ArrowRightIcon size={18} />
            <span className="sr-only">Next lesson: {next.title}</span>
          </Link>
        ) : (
          <span aria-hidden="true" className="size-11 shrink-0" />
        )}
      </div>
    </nav>
  );
}

/** One lesson's bar in the strip: yellow on screen, green done, grey ahead. */
function barLook(current: boolean, done: boolean): string {
  if (current) return "bg-accent";
  if (done) return "bg-correct";
  return "bg-line-strong/70";
}

import Link from "next/link";
import { ArrowLeftIcon, ArrowRightIcon } from "./icons";

type LessonNavProps = {
  basePath: string;
  /** The track's level ("Fundamentals"), named in the breadcrumb. */
  level?: string;
  /** The level's small dot (a `bg-level-…` class): the level's colour as a dot only. */
  levelDot?: string;
  lessons: { id: string; title: string }[];
  /** Zero-based index of the lesson on screen. */
  currentIndex: number;
};

/**
 * The quiet top row of a lesson, one breadcrumb line (2026-11-16, visual audit: the lesson strip merged into
 * it): "All lessons" back to the track's list, then where you are, "• Fundamentals · Lesson 3 of 9", and on
 * the right the previous and next lessons as 44px arrows. Kept small on purpose: the lesson's steps below
 * are the navigation that leads, and the card marks under them say where you are in a step.
 */
export function LessonNav({ basePath, level, levelDot, lessons, currentIndex }: LessonNavProps) {
  const previous = lessons[currentIndex - 1];
  const next = lessons[currentIndex + 1];
  const stepLink =
    "flex size-11 shrink-0 items-center justify-center rounded-control text-ink-muted no-underline transition-colors duration-fast hover:bg-surface hover:text-ink";

  return (
    <nav aria-label="Lessons" className="flex items-center justify-between gap-3">
      <p className="m-0 flex min-w-0 items-center gap-x-2 text-small text-ink-muted">
        <Link
          href={basePath}
          className="-ml-3 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control px-3 font-bold text-ink-muted no-underline transition-colors duration-fast hover:bg-surface hover:text-ink"
        >
          <ArrowLeftIcon size={18} />
          All lessons
        </Link>
        <span aria-hidden="true">/</span>
        <span className="flex min-w-0 items-center gap-2 whitespace-nowrap" aria-current="page">
          {level && (
            // Phones keep the count only on screen; the level stays for screen readers.
            <span className="flex items-center gap-2 max-sm:sr-only">
              {levelDot && <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${levelDot}`} />}
              {level}
              <span aria-hidden="true">·</span>
            </span>
          )}
          <span>
            Lesson <span className="font-bold text-ink tabular">{currentIndex + 1}</span> of {lessons.length}
          </span>
        </span>
      </p>

      <div className="flex shrink-0 items-center gap-1">
        {previous ? (
          <Link href={`${basePath}/${previous.id}`} className={stepLink}>
            <ArrowLeftIcon size={18} />
            <span className="sr-only">Previous lesson: {previous.title}</span>
          </Link>
        ) : (
          <span aria-hidden="true" className="size-11 shrink-0" />
        )}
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

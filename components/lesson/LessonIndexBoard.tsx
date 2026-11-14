"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { firstUncompletedLessonId, isCompleted, type Progress } from "@/lib/lessons/progress";
import type { LessonIconName } from "@/lib/lessons/types";
import { ArrowRightIcon, CheckIcon } from "./icons";
import { LessonIcon } from "./LessonIcon";
import { useProgress } from "./useProgress";

type LessonTile = { id: string; title: string; subtitle: string; icon: LessonIconName };
export type TrackBoard = {
  id: string;
  /** The course level: "Fundamentals", "Intermediate", "Advanced". */
  level: string;
  /** What the level is about, one short line. */
  levelLine: string;
  /** What to finish first, for a level that builds on others. */
  needs?: string;
  title: string;
  description: string;
  lessons: LessonTile[];
};

/**
 * Each track's accent, by course position, used the same way on its overview
 * card and its section (kicker, bar, tile numbers and icon badges, next-up outline).
 * Green and pink are left out: they already mean "done" and "the action".
 * Full class strings so Tailwind sees them.
 */
const ACCENTS = [
  { text: "text-accent", bg: "bg-accent", tint: "bg-accent-tint", ring: "ring-accent" },
  { text: "text-sky", bg: "bg-sky", tint: "bg-sky-tint", ring: "ring-sky" },
  { text: "text-retry", bg: "bg-retry", tint: "bg-retry-tint", ring: "ring-retry" },
] as const;

/** One summary per track, shared by its card and its section so they never disagree. */
function summarize(track: TrackBoard, progress: Progress, ready: boolean) {
  const ids = track.lessons.map((l) => l.id);
  const done = ids.filter((id) => isCompleted(progress, id)).length;
  const nextId = ready ? firstUncompletedLessonId(progress, ids) : ids[0];
  const action = done === 0 ? "Start" : nextId ? "Continue" : "Review";
  const href = `/lessons/${track.id}/${nextId ?? ids[0]}`;
  return { done, total: ids.length, nextId, action, href };
}

/**
 * The whole course on one page: an overview card per track (count, progress,
 * one action) in course order, then each track's lessons as tiles. The track
 * from the URL is the current one (once it is finished, the first unfinished
 * track takes over): its card is outlined and holds the one primary button,
 * and its next lesson is the lit "Start here" / "Up next" tile.
 * Progress is read from this device after hydration.
 */
export function LessonIndexBoard({ tracks, trackId }: { tracks: TrackBoard[]; trackId: string }) {
  const { progress, ready } = useProgress();
  const summaries = tracks.map((t) => summarize(t, progress, ready));
  const unfinished = (id: string) => summaries[tracks.findIndex((t) => t.id === id)]?.nextId !== undefined;
  const currentId = unfinished(trackId) ? trackId : (tracks.find((t) => unfinished(t.id))?.id ?? trackId);

  return (
    <>
      <nav aria-label="Lesson tracks" className="mt-8">
        <ol className="grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-3 md:gap-4">
          {tracks.map((track, t) => {
            const s = summaries[t];
            const a = ACCENTS[t % ACCENTS.length];
            const current = track.id === currentId;
            return (
              <li
                key={track.id}
                aria-current={current ? "true" : undefined}
                className={`flex flex-col rounded-card p-4 sm:p-5 ${
                  current ? `bg-raised shadow-lift ring-2 ${a.ring}` : "bg-surface shadow-card"
                }`}
              >
                <p className="flex items-baseline justify-between gap-3 text-sm font-bold">
                  <span>
                    <span className={`font-display text-base ${a.text}`}>
                      {t + 1} · {track.level}
                    </span>
                    <span className="text-ink-muted"> · {s.total} lessons</span>
                  </span>
                  {current && <span className="text-ink-muted">You are here</span>}
                </p>
                <a
                  href={`#track-${track.id}`}
                  className="-my-1.5 py-2.5 text-xl leading-tight font-extrabold text-ink no-underline hover:underline"
                >
                  {track.title}
                </a>
                <p className="text-base leading-snug text-ink-muted">{track.levelLine}</p>
                {track.needs && (
                  <p className="mt-2 text-sm leading-snug font-bold text-ink">{track.needs}</p>
                )}
                <div className="mt-3 flex items-center gap-x-4 gap-y-4 md:mt-auto md:flex-wrap md:pt-3">
                  <div className="flex flex-1 items-center gap-3 md:basis-full">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
                      <span
                        className={`block h-full rounded-full ${a.bg}`}
                        style={{ width: `${(s.done / s.total) * 100}%` }}
                      />
                    </span>
                    <span className="shrink-0 text-base text-ink-muted">
                      {s.done} of {s.total} done
                    </span>
                  </div>
                  <Button href={s.href} variant={current ? "primary" : "secondary"} className="shrink-0">
                    {s.action}
                    <span className="sr-only">: {track.title}</span>
                    <ArrowRightIcon size={18} />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      </nav>

      {tracks.map((track, t) => {
        const s = summaries[t];
        const a = ACCENTS[t % ACCENTS.length];
        const current = track.id === currentId;
        return (
          <section
            key={track.id}
            id={`track-${track.id}`}
            aria-labelledby={`track-${track.id}-title`}
            className="mt-12 scroll-mt-6 border-t border-line pt-8 sm:mt-14 sm:pt-10"
          >
            <p className={`font-display text-base ${a.text}`}>
              {t + 1} · {track.level}: {track.levelLine}
            </p>
            <h2
              id={`track-${track.id}-title`}
              className="mt-1 font-display text-3xl font-normal tracking-normal sm:text-4xl"
            >
              {track.title}
            </h2>
            <p className="mt-2 max-w-prose text-lg text-ink-muted">
              {track.description}{" "}
              <span className="whitespace-nowrap" aria-live="polite">
                {s.done} of {s.total} done.
              </span>
            </p>
            {track.needs && <p className="mt-2 max-w-prose text-base font-bold text-ink">{track.needs}</p>}

            <ol className="perspective-stage mt-6 grid list-none grid-cols-1 gap-2.5 p-0 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
              {track.lessons.map((lesson, i) => {
                const done = isCompleted(progress, lesson.id);
                const next = lesson.id === s.nextId;
                const lit = next && current;
                const look = lit
                  ? `bg-raised shadow-lift ring-2 ${a.ring}`
                  : next
                    ? `bg-surface shadow-card ring-1 ${a.ring} hover:bg-raised`
                    : done
                      ? "bg-surface/50 hover:bg-surface"
                      : "bg-surface shadow-card hover:bg-raised";
                return (
                  <li key={lesson.id} className="animate-flip-in" style={{ animationDelay: `${80 + i * 35}ms` }}>
                    <Link
                      href={`/lessons/${track.id}/${lesson.id}`}
                      className={`grid h-full grid-cols-[auto_1fr_auto] content-start items-start gap-x-3 rounded-card p-3.5 text-ink no-underline transition-[translate,background-color] duration-150 ease-snap hover:-translate-y-0.5 sm:grid-cols-[1fr_auto] sm:p-4 ${look}`}
                    >
                      <span className={`col-start-1 row-start-1 flex items-center gap-2 sm:gap-3 ${done ? "text-ink-muted" : a.text}`}>
                        <span
                          className={`inline-flex size-9 shrink-0 items-center justify-center rounded-control sm:size-10 ${
                            done ? "bg-sunken" : a.tint
                          }`}
                        >
                          <LessonIcon name={lesson.icon} className="size-5.5 sm:size-6" />
                        </span>
                        <span className="w-6 font-display text-xl leading-none sm:w-auto sm:text-2xl">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                      </span>
                      {done ? (
                        <span className="col-start-3 row-start-1 inline-flex items-center gap-1 rounded-full bg-correct-tint px-2 py-1 text-sm font-bold text-correct sm:col-start-2 sm:px-2.5">
                          <CheckIcon size={14} />
                          <span className="sr-only sm:not-sr-only">Done</span>
                        </span>
                      ) : (
                        lit && (
                          <span
                            className={`col-start-2 row-start-2 mt-2 justify-self-start rounded-full px-2.5 py-1 text-sm font-bold text-on-accent sm:col-start-2 sm:row-start-1 sm:mt-0 sm:justify-self-auto ${a.bg}`}
                          >
                            {s.done === 0 ? "Start here" : "Up next"}
                          </span>
                        )
                      )}
                      <span className={`col-start-2 row-start-1 block pt-1.5 sm:col-span-2 sm:pt-0 sm:col-start-1 sm:row-start-2 sm:mt-2.5 ${done ? "" : "col-span-2"}`}>
                        <span
                          className={`block text-lg leading-tight font-extrabold sm:text-xl ${done ? "text-ink-muted" : ""}`}
                        >
                          {lesson.title}
                        </span>
                        <span className={`mt-1 text-base leading-snug text-ink-muted ${done ? "hidden sm:block" : "block"}`}>
                          {lesson.subtitle}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </>
  );
}

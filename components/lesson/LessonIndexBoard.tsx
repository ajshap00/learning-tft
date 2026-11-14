"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { Button } from "@/components/ui/Button";
import { countWord } from "@/lib/format";
import { hubState, type HubState } from "@/lib/lessons/hub";
import { isCompleted, type Progress } from "@/lib/lessons/progress";
import type { LessonIconName } from "@/lib/lessons/types";
import { ArrowRightIcon, CheckIcon } from "./icons";
import { LessonIcon } from "./LessonIcon";
import { useProgress } from "./useProgress";

type LessonTile = { id: string; title: string; subtitle: string; icon: LessonIconName };
export type TrackBoard = {
  id: string;
  /** The course level: "Fundamentals", "Intermediate", "Advanced". */
  level: string;
  /** What to finish first, for a level that builds on others. */
  needs?: string;
  title: string;
  description: string;
  lessons: LessonTile[];
};

/**
 * Each track's look, by course position: one accent (yellow, sky, orange; green
 * and pink are left out, they mean "done" and "the action") and one ground
 * texture drawn in CSS: a dot grid for the foundations, diagonal links for how
 * things connect, contour rings for reading a situation. Full class strings so
 * Tailwind sees them.
 */
const TRACK_LOOKS = [
  {
    text: "text-accent",
    bg: "bg-accent",
    tint: "bg-accent-tint",
    ring: "ring-accent",
    hoverText: "group-hover:text-accent",
    color: "var(--color-accent)",
    texture: "radial-gradient(circle, var(--c) 1.3px, transparent 1.8px) 0 0 / 22px 22px",
  },
  {
    text: "text-sky",
    bg: "bg-sky",
    tint: "bg-sky-tint",
    ring: "ring-sky",
    hoverText: "group-hover:text-sky",
    color: "var(--color-sky)",
    texture: "repeating-linear-gradient(135deg, var(--c) 0 1px, transparent 1px 15px)",
  },
  {
    text: "text-retry",
    bg: "bg-retry",
    tint: "bg-retry-tint",
    ring: "ring-retry",
    hoverText: "group-hover:text-retry",
    color: "var(--color-retry)",
    texture: "repeating-radial-gradient(circle at 100% 0%, transparent 0 15px, var(--c) 15px 16px)",
  },
] as const;

const lookOf = (t: number) => TRACK_LOOKS[t % TRACK_LOOKS.length];

/** A track's texture with a soft wash of its accent from above, fading out downwards. Decorative. */
function TrackGround({
  t,
  strong,
  className = "",
  fade = "to bottom, black 35%, transparent",
}: {
  t: number;
  strong: boolean;
  className?: string;
  /** Where the ground fades out (a linear-gradient direction and stops). */
  fade?: string;
}) {
  const look = lookOf(t);
  const style = {
    "--c": look.color,
    background: `radial-gradient(70% 90% at 20% 0%, color-mix(in srgb, var(--c) ${strong ? 16 : 9}%, transparent), transparent 70%), ${look.texture}`,
    opacity: strong ? 0.75 : 0.22,
    maskImage: `linear-gradient(${fade})`,
  } as CSSProperties;
  return <span aria-hidden="true" className={`pointer-events-none absolute ${className}`} style={style} />;
}

const lessonHref = (trackId: string, lessonId: string) => `/lessons/${trackId}/${lessonId}`;
const number = (i: number) => String(i + 1).padStart(2, "0");

/**
 * The lessons hub: where you are and what's next, then the whole course as
 * one route through three tracks. The Continue panel names the next lesson
 * (the current track's first unfinished one) and holds the page's one yellow
 * button; the course meter counts every lesson and jumps to each track. Each
 * track is a lane (side by side on wide screens) with its lessons on a rail:
 * done lessons are checked and light the rail below them, the next one is lit.
 * The track from the URL is the current one until it is finished.
 * Progress is read from this device after hydration (signed in, the account's
 * copy arrives through the same store), so the panel waits for it.
 */
export function LessonIndexBoard({ tracks, trackId }: { tracks: TrackBoard[]; trackId: string }) {
  const { progress, ready } = useProgress();
  const hub = hubState(
    tracks.map((t) => ({ id: t.id, lessonIds: t.lessons.map((l) => l.id) })),
    progress,
    trackId,
  );

  return (
    <>
      <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-5">
        <ContinuePanel tracks={tracks} hub={hub} ready={ready} />
        <CourseMeter tracks={tracks} hub={hub} progress={progress} ready={ready} />
      </div>

      <div className="mt-14 grid gap-y-14 sm:mt-16 lg:grid-cols-3 lg:grid-rows-[auto_auto] lg:gap-x-8 lg:gap-y-0">
        {tracks.map((track, t) => (
          <TrackLane
            key={track.id}
            track={track}
            t={t}
            last={t === tracks.length - 1}
            current={t === hub.current && hub.next !== undefined}
            nextId={hub.tracks[t].nextId}
            done={hub.tracks[t].done}
            started={hub.done > 0}
            progress={progress}
            ready={ready}
          />
        ))}
      </div>
    </>
  );
}

/** The next lesson, big, with the one Continue button; once every lesson is done, a pointer to the quizzes. */
function ContinuePanel({ tracks, hub, ready }: { tracks: TrackBoard[]; hub: HubState; ready: boolean }) {
  const next = hub.next;
  const track = next ? tracks[next.track] : undefined;
  const lesson = next && track ? track.lessons[next.index] : undefined;
  const look = lookOf(next?.track ?? 0);
  return (
    <section
      aria-labelledby="hub-next-title"
      className={`relative isolate flex flex-col justify-center overflow-hidden rounded-card bg-raised p-5 shadow-lift sm:p-7 ${ready ? "animate-rise" : "opacity-0"}`}
    >
      {next && <TrackGround t={next.track} strong className="inset-0 -z-10" fade="135deg, black, transparent 28%" />}
      <h2 id="hub-next-title" className="sr-only">
        {lesson ? (hub.done === 0 ? "Start here" : "Your next lesson") : "Every lesson done"}
      </h2>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-4 sm:gap-x-6">
        <span
          aria-hidden="true"
          className={`inline-flex size-16 items-center justify-center rounded-card shadow-card sm:size-24 ${
            lesson ? `${look.tint} ${look.text}` : "bg-correct-tint text-correct"
          }`}
        >
          {lesson ? <LessonIcon name={lesson.icon} size={40} className="sm:size-14" /> : <CheckIcon size={40} />}
        </span>
        <div className="min-w-0 self-center">
          <p className="text-2xl leading-tight font-extrabold text-balance sm:text-3xl">
            {lesson ? lesson.title : "Every lesson done"}
          </p>
          <p className="mt-1.5 text-base leading-snug text-ink-muted sm:text-lg">
            {lesson ? lesson.subtitle : "Open any lesson to go over it again, or test yourself with a quiz."}
          </p>
        </div>
        <div className="col-span-2 flex flex-wrap items-center gap-x-5 gap-y-3 sm:col-start-2 sm:col-span-1">
          {lesson && track && next ? (
            <Button href={lessonHref(track.id, lesson.id)} variant="advance" size="lg" className="w-full sm:w-auto">
              {hub.done === 0 ? "Start here" : "Continue"}
              <span className="sr-only">: {lesson.title}</span>
              <ArrowRightIcon size={20} />
            </Button>
          ) : (
            <Button href="/quizzes" variant="advance" size="lg" className="w-full sm:w-auto">
              Take a quiz
              <ArrowRightIcon size={20} />
            </Button>
          )}
          <p className="text-base font-bold text-ink-muted tabular">
            {track && next
              ? `${track.level} · Lesson ${next.index + 1} of ${track.lessons.length}`
              : `${hub.total} of ${hub.total} lessons`}
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * Every lesson as one pip, in three runs by track (lit in its colour when done,
 * outlined in cream when it is next), the overall count, and one row per track
 * that jumps to its lane. The pips light in course order once progress loads.
 */
function CourseMeter({
  tracks,
  hub,
  progress,
  ready,
}: {
  tracks: TrackBoard[];
  hub: HubState;
  progress: Progress;
  ready: boolean;
}) {
  let order = 0;
  return (
    <section aria-labelledby="hub-meter-title" className="rounded-card bg-surface p-5 shadow-card sm:p-6">
      {/* Nothing done yet: the course's size, not a score of zero. Waits for stored progress like the panel. */}
      <h2 id="hub-meter-title" className={`flex items-baseline gap-2.5 ${ready ? "" : "opacity-0"}`}>
        <span className="font-display text-4xl leading-none text-ink tabular">{hub.done === 0 ? hub.total : hub.done}</span>{" "}
        <span className="text-lg font-bold text-ink-muted">
          {hub.done === 0 ? `lessons in ${countWord(tracks.length)} levels` : `of ${hub.total} lessons done`}
        </span>
      </h2>
      <div aria-hidden="true" className="mt-4 flex gap-2">
        {tracks.map((track, t) => {
          const look = lookOf(t);
          return (
            <span key={track.id} className="flex flex-1 gap-[3px]" style={{ flexGrow: track.lessons.length }}>
              {track.lessons.map((lesson) => {
                const lit = ready && isCompleted(progress, lesson.id);
                const next = ready && hub.next?.lessonId === lesson.id;
                const delay = `${order++ * 28}ms`;
                return (
                  <span
                    key={lesson.id}
                    className={`h-3.5 flex-1 rounded-[3px] transition-[background-color,scale] duration-300 ease-snap ${
                      lit ? `${look.bg} scale-y-100` : "scale-y-75 bg-sunken"
                    } ${next ? "scale-y-100 ring-2 ring-ink" : ""}`}
                    style={{ transitionDelay: delay }}
                  />
                );
              })}
            </span>
          );
        })}
      </div>
      <ul className="m-0 mt-4 list-none divide-y divide-line p-0">
        {tracks.map((track, t) => {
          const look = lookOf(t);
          const s = hub.tracks[t];
          return (
            <li key={track.id}>
              <a
                href={`#track-${track.id}`}
                className="group -mx-2 flex min-h-12 items-center gap-3 rounded-control px-2 text-ink no-underline transition-colors duration-150 hover:bg-raised"
              >
                <span className={`w-5 font-display text-lg ${look.text}`} aria-hidden="true">
                  {t + 1}
                </span>
                <span className="flex-1 text-base font-bold">{track.level}</span>
                <span className="text-base text-ink-muted tabular">
                  {s.done === s.total ? (
                    <span className="inline-flex items-center gap-1 font-bold text-correct">
                      <CheckIcon size={14} /> Done
                    </span>
                  ) : (
                    `${s.done} of ${s.total} done`
                  )}
                </span>
                <span
                  aria-hidden="true"
                  className="text-ink-muted transition-[translate,color] duration-150 ease-snap group-hover:translate-y-0.5 group-hover:text-ink"
                >
                  <ArrowRightIcon size={16} className="rotate-90" />
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** One track: its heading on its own ground, then its lessons on a rail. */
function TrackLane({
  track,
  t,
  last,
  current,
  nextId,
  done,
  started,
  progress,
  ready,
}: {
  track: TrackBoard;
  t: number;
  last: boolean;
  current: boolean;
  nextId?: string;
  done: number;
  /** Any lesson in the course done: the lit row then says "Up next", like the panel says "Continue". */
  started: boolean;
  progress: Progress;
  ready: boolean;
}) {
  const look = lookOf(t);
  const total = track.lessons.length;
  return (
    <section
      id={`track-${track.id}`}
      aria-labelledby={`track-${track.id}-title`}
      className="relative isolate scroll-mt-6 md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:gap-x-8 lg:row-span-2 lg:grid-cols-1 lg:grid-rows-subgrid"
    >
      <TrackGround t={t} strong={current} className="-inset-x-3 top-0 -z-10 h-28 rounded-t-card md:right-auto md:w-[17rem] lg:-right-3 lg:w-auto" />
      <header className="pt-1 md:sticky md:top-6 md:self-start lg:static lg:pb-6">
        <h2 id={`track-${track.id}-title`}>
          {/* The level sits beside its number, or under it in the narrow tablet column; a smaller size where lanes are narrow. */}
          <span className="flex flex-wrap items-center gap-3 lg:flex-nowrap">
            <span
              aria-hidden="true"
              className={`inline-flex size-12 shrink-0 items-center justify-center rounded-control font-display text-2xl shadow-card ${look.tint} ${look.text}`}
            >
              {t + 1}
            </span>
            <span className={`font-display text-3xl leading-none font-normal md:basis-full md:text-2xl lg:basis-auto xl:text-3xl ${look.text}`}>{track.level}</span>
            {/* The route on to the next track, across the gap between lanes. */}
            {!last && <span aria-hidden="true" className="hidden h-0.5 min-w-6 flex-1 rounded-full bg-line-strong/60 lg:-mr-8 lg:block" />}
          </span>
          <span className="mt-3 block text-2xl leading-tight font-extrabold text-ink">{track.title}</span>
        </h2>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-ink-muted">{track.description}</p>
        {track.needs && <p className="mt-3 max-w-prose text-base leading-snug text-ink">{track.needs}</p>}
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-bold text-ink-muted tabular">
          <span>
            {done} of {total} done
          </span>
          {current && <span className="text-ink">· You are here</span>}
        </p>
      </header>

      <ol className="m-0 mt-6 list-none p-0 md:mt-0">
        {track.lessons.map((lesson, i) => {
          const isDone = ready && isCompleted(progress, lesson.id);
          const isNext = ready && lesson.id === nextId;
          const lit = isNext && current;
          const joined = isDone && ready && isCompleted(progress, track.lessons[i + 1]?.id ?? "");
          return (
            <li key={lesson.id} className="relative pb-2 last:pb-0">
              {/* Rail to the next lesson: grey, lit in the track colour when both lessons are done (fills once progress loads). */}
              {i < total - 1 && (
                <span aria-hidden="true" className="absolute top-[3.75rem] bottom-0 left-[1.875rem] w-0.5 rounded-full bg-line">
                  <span
                    className={`block h-full origin-top rounded-full ${look.bg} transition-[scale] duration-500 ease-snap ${
                      joined ? "scale-y-100" : "scale-y-0"
                    }`}
                    style={{ transitionDelay: `${150 + t * 120 + i * 55}ms` }}
                  />
                </span>
              )}
              <Link
                href={lessonHref(track.id, lesson.id)}
                aria-current={lit ? "step" : undefined}
                className={`group grid min-h-14 grid-cols-[3rem_minmax(0,1fr)] items-start gap-x-3.5 rounded-control p-1.5 pr-3 text-ink no-underline transition-[background-color,translate] duration-150 ease-snap hover:translate-x-0.5 ${
                  lit ? `bg-raised shadow-lift ring-2 ${look.ring}` : "hover:bg-surface"
                }`}
              >
                <span className="relative">
                  <span
                    className={`inline-flex size-12 items-center justify-center rounded-control transition-[background-color,color] duration-300 ${
                      lit
                        ? `${look.bg} text-on-accent`
                        : isDone
                          ? `${look.tint} ${look.text}`
                          : `bg-sunken text-ink-muted ring-1 ${isNext ? `ring-2 ${look.ring}` : "ring-line"} ${look.hoverText}`
                    }`}
                  >
                    <LessonIcon name={lesson.icon} size={24} />
                  </span>
                  {isDone && (
                    <span className="absolute -right-1.5 -bottom-1.5 inline-flex size-5.5 items-center justify-center rounded-full bg-correct text-on-accent ring-2 ring-paper">
                      <CheckIcon size={12} />
                    </span>
                  )}
                </span>
                <span className="min-w-0 py-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`font-display text-sm leading-none tabular ${isDone ? "text-ink-muted" : look.text}`}>
                      {number(i)}
                    </span>
                    {isDone && <span className="text-sm leading-none font-bold text-correct">Done</span>}
                    {lit && (
                      <span className={`rounded-full px-2 py-0.5 text-sm leading-tight font-bold text-on-accent ${look.bg}`}>
                        {started ? "Up next" : "Start here"}
                      </span>
                    )}
                  </span>
                  <span className={`mt-1 block text-lg leading-tight font-extrabold ${isDone ? "text-ink-muted" : "text-ink"}`}>
                    {lesson.title}
                  </span>
                  <span className="mt-0.5 block text-base leading-snug text-ink-muted">{lesson.subtitle}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

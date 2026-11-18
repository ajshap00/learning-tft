"use client";

import type { ReactNode } from "react";
import { RISE } from "@/components/home/motion";
import { lookOf } from "@/components/hub/looks";
import { ArrowRightIcon, CheckIcon } from "@/components/lesson/icons";
import { useProgress } from "@/components/lesson/useProgress";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { hubState } from "@/lib/lessons/hub";
import type { TrackId } from "@/lib/lessons/types";

/** A lesson as the closing card needs it: whether it has a Try it step decides its path. */
export type ClosingLesson = { id: string; title: string; tryIt: boolean };
export type ClosingTrack = { id: TrackId; level: string; lessons: ClosingLesson[] };

/** A lesson's steps as the lesson strip names them (lesson/LessonPlayer, short names on phones): yellow numbers, cream names (2026-11-16, one role per colour). */
const STEPS = [
  { id: "idea", label: "The idea", short: "Idea" },
  { id: "try", label: "Try it", short: "Try it" },
  { id: "check", label: "Quick check", short: "Check" },
] as const;

const lessonHref = (trackId: string, lessonId: string) => `/lessons/${trackId}/${lessonId}`;

/**
 * The home page's last way in: the next lesson as a small card (its level,
 * number, title and steps), with the one pink button under it. A first visit,
 * and the server's render, show lesson 1 with "Start learning"; once this
 * device's progress is read (after hydration) a returning player sees the
 * lesson they are up to and "Continue: <title>", the same pick as the lessons
 * hub's Continue panel. The card is not a link, so the button is the only tab
 * stop. The title fits one line (two kept on phones) and the button keeps one,
 * so the swap does not move the page. `note` is the line under the button
 * (the page passes "Free, no account needed." for guests only).
 */
export function ClosingCard({ tracks, note }: { tracks: ClosingTrack[]; note?: ReactNode }) {
  const { progress } = useProgress();
  const hub = hubState(
    tracks.map((t) => ({ id: t.id, lessonIds: t.lessons.map((l) => l.id) })),
    progress,
  );
  const next = hub.next;
  const track = next ? tracks[next.track] : undefined;
  const lesson = next && track ? track.lessons[next.index] : undefined;

  return (
    <div className="mx-auto w-full min-w-0 max-w-md lg:mx-0 lg:max-w-none">
      <div className="gloss rounded-card bg-raised p-5 text-left sm:p-6">
        {lesson && track && next ? (
          <>
            <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-small font-bold">
              <Badge dot={lookOf(next.track).bg}>{track.level}</Badge>
              <span className="text-ink-muted">{hub.done > 0 ? "Up next" : "Start here"}</span>
            </p>
            <p className="m-0 mt-4 text-small font-bold text-ink-muted">Lesson {next.index + 1}</p>
            {/* Two lines kept on phones, where a long title wraps; wider cards fit every title on one. */}
            <p className="m-0 mt-1 text-h3 font-extrabold text-ink max-sm:min-h-[2lh]">{lesson.title}</p>
            <ol aria-label="Steps in this lesson" className="m-0 mt-4 flex list-none flex-wrap items-center gap-x-1.5 gap-y-2 p-0 text-small font-bold sm:gap-x-2">
              {STEPS.filter((s) => s.id !== "try" || lesson.tryIt).map((step, i) => (
                // The steps walk in one after another, each arrow drawing out from the step before (transform and opacity only; instant under reduced motion).
                <li key={step.id} className={`flex items-center gap-1.5 sm:gap-2 ${RISE}`} style={{ animationDelay: `calc(var(--dur-base) * ${i})` }}>
                  {i > 0 && (
                    <span
                      className="inline-flex origin-left animate-[fill-x_var(--dur-slow)_var(--ease)_both]"
                      style={{ animationDelay: `calc(var(--dur-base) * ${i})` }}
                    >
                      <ArrowRightIcon size={14} className="text-ink-muted" />
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-ink">
                    <span className="font-display text-small leading-none font-normal text-accent">{i + 1}</span>
                    <span className="sm:hidden">{step.short}</span>
                    <span className="hidden sm:inline">{step.label}</span>
                  </span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            <p className="m-0 flex items-center gap-3 text-small font-bold">
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-correct-tint text-correct">
                <CheckIcon size={18} />
              </span>
              <span className="text-correct">Every lesson done</span>
            </p>
            <p className="m-0 mt-4 text-h3 font-extrabold text-ink">
              Test yourself with a quiz, or open any lesson again.
            </p>
          </>
        )}
      </div>
      {lesson && track && next ? (
        <Button href={lessonHref(track.id, lesson.id)} size="lg" className="group mt-5 w-full">
          {/* One line always, so the swap after hydration never changes the button's height; the card above shows the full title. */}
          <span className="min-w-0 truncate">{hub.done > 0 ? `Continue: ${lesson.title}` : "Start learning"}</span>
          <ArrowRightIcon size={22} className="shrink-0 transition-transform group-hover:translate-x-1" />
        </Button>
      ) : (
        <Button href="/quizzes" size="lg" className="group mt-5 w-full">
          Take a quiz
          <ArrowRightIcon size={22} className="shrink-0 transition-transform group-hover:translate-x-1" />
        </Button>
      )}
      {note}
    </div>
  );
}

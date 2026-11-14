"use client";

import Link from "next/link";
import { HubLane, HubMeter, MeterDone, NextPanel, RailNode, RailSegment, RowText, railRowClass } from "@/components/hub/Hub";
import { lookOf } from "@/components/hub/looks";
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

const lessonHref = (trackId: string, lessonId: string) => `/lessons/${trackId}/${lessonId}`;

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
    <NextPanel
      ready={ready}
      ground={next?.track}
      srTitle={lesson ? (hub.done === 0 ? "Start here" : "Your next lesson") : "Every lesson done"}
      iconClass={lesson ? `${look.tint} ${look.text}` : "bg-correct-tint text-correct"}
      icon={lesson ? <LessonIcon name={lesson.icon} size={40} className="sm:size-14" /> : <CheckIcon size={40} />}
      title={lesson ? lesson.title : "Every lesson done"}
      subtitle={lesson ? lesson.subtitle : "Open any lesson to go over it again, or test yourself with a quiz."}
    >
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
        {track && next ? `${track.level} · Lesson ${next.index + 1} of ${track.lessons.length}` : `${hub.total} of ${hub.total} lessons`}
      </p>
    </NextPanel>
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
  return (
    <HubMeter
      ready={ready}
      // Nothing done yet: the course's size, not a score of zero. Waits for stored progress like the panel.
      count={hub.done === 0 ? hub.total : hub.done}
      label={hub.done === 0 ? `lessons in ${countWord(tracks.length)} levels` : `of ${hub.total} lessons done`}
      rows={tracks.map((track, t) => {
        const s = hub.tracks[t];
        return {
          id: track.id,
          href: `#track-${track.id}`,
          label: track.level,
          t,
          status: s.done === s.total ? <MeterDone>Done</MeterDone> : `${s.done} of ${s.total} done`,
          pips: track.lessons.map((lesson) => ({
            id: lesson.id,
            lit: ready && isCompleted(progress, lesson.id),
            next: ready && hub.next?.lessonId === lesson.id,
          })),
        };
      })}
    />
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
    <HubLane
      id={`track-${track.id}`}
      t={t}
      level={track.level}
      title={track.title}
      description={track.description}
      needs={track.needs}
      count={`${done} of ${total} done`}
      last={last}
      current={current}
      className="relative isolate scroll-mt-6 md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:gap-x-8 lg:row-span-2 lg:grid-cols-1 lg:grid-rows-subgrid"
      groundClassName="-inset-x-3 top-0 -z-10 h-28 rounded-t-card md:right-auto md:w-[17rem] lg:-right-3 lg:w-auto"
    >
      <ol className="m-0 mt-6 list-none p-0 md:mt-0">
        {track.lessons.map((lesson, i) => {
          const isDone = ready && isCompleted(progress, lesson.id);
          const isNext = ready && lesson.id === nextId;
          const lit = isNext && current;
          const joined = isDone && ready && isCompleted(progress, track.lessons[i + 1]?.id ?? "");
          return (
            <li key={lesson.id} className="relative pb-2 last:pb-0">
              {i < total - 1 && <RailSegment look={look} joined={joined} delay={`${150 + t * 120 + i * 55}ms`} />}
              <Link href={lessonHref(track.id, lesson.id)} aria-current={lit ? "step" : undefined} className={railRowClass(look, lit)}>
                <RailNode look={look} lit={lit} done={isDone} next={isNext}>
                  <LessonIcon name={lesson.icon} size={24} />
                </RailNode>
                <RowText
                  i={i}
                  look={look}
                  done={isDone}
                  doneLabel="Done"
                  pill={lit ? (started ? "Up next" : "Start here") : undefined}
                  title={lesson.title}
                  subtitle={lesson.subtitle}
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </HubLane>
  );
}

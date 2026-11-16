"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { LaneGround, LaneTitle, LevelMeter, NextPanel, ProgressBar } from "@/components/hub/Hub";
import { lookOf, rowNumber, type LaneLook } from "@/components/hub/looks";
import { Button } from "@/components/ui/Button";
import { Collapse } from "@/components/ui/Collapse";
import { countWord } from "@/lib/format";
import { hubState, levelProgress, type HubState } from "@/lib/lessons/hub";
import { isCompleted, type Progress } from "@/lib/lessons/progress";
import type { LessonIconName, TrackId } from "@/lib/lessons/types";
import { ArrowRightIcon, CheckIcon, ChevronDownIcon } from "./icons";
import { LessonIcon } from "./LessonIcon";
import { useProgress } from "./useProgress";

type LessonTile = { id: string; title: string; subtitle: string; icon: LessonIconName };
export type TrackBoard = {
  id: TrackId;
  /** The course level: "Fundamentals", "Intermediate", "Advanced". */
  level: string;
  /** What to finish first, for a level that builds on others. */
  needs?: string;
  title: string;
  description: string;
  lessons: LessonTile[];
};

/** Something to show at the end of a track's lane, after its last lesson (a track's final quiz tile), by track. */
export type TrackSlots = Partial<Record<TrackId, ReactNode>>;

const lessonHref = (trackId: string, lessonId: string) => `/lessons/${trackId}/${lessonId}`;

/**
 * The lessons hub: where you are and what's next, then the whole course as
 * one route through three tracks, kept compact so every lesson fits in view.
 * The Continue panel names the next lesson (the current track's first
 * unfinished one), holds the page's one yellow button and the course count:
 * lessons done, a percentage, one bar and the current level and lesson. Each track is a lane (side by side on wide
 * screens) with its lessons as one-line rows on a rail: done lessons are
 * ticked and light the rail between them, the next one is lit with its line.
 * Below `lg` the lanes stack and only the current one starts open; the
 * others open from their header. The track from the URL is the current one
 * until it is finished. Progress is read from this device after hydration
 * (signed in, the account's copy arrives through the same store), so the
 * panel waits for it.
 */
export function LessonIndexBoard({ tracks, trackId, finalQuiz }: { tracks: TrackBoard[]; trackId: string; finalQuiz?: TrackSlots }) {
  const { progress, ready } = useProgress();
  const hub = hubState(
    tracks.map((t) => ({ id: t.id, lessonIds: t.lessons.map((l) => l.id) })),
    progress,
    trackId,
  );
  // Narrow screens: which lanes the player opened or closed; the rest follow the current track.
  const [opened, setOpened] = useState<Partial<Record<string, boolean>>>({});

  return (
    <>
      <div className="mt-8">
        <ContinuePanel tracks={tracks} hub={hub} ready={ready} />
      </div>

      <div className="mt-8 grid gap-y-8 sm:mt-10 lg:grid-cols-3 lg:grid-rows-[auto_auto] lg:gap-x-8 lg:gap-y-0 xl:gap-x-10">
        {tracks.map((track, t) => {
          const open = opened[track.id] ?? t === hub.current;
          return (
            <TrackLane
              key={track.id}
              track={track}
              t={t}
              last={t === tracks.length - 1}
              current={t === hub.current && hub.next !== undefined}
              open={open}
              onToggle={() => setOpened((o) => ({ ...o, [track.id]: !open }))}
              nextId={hub.tracks[t].nextId}
              done={hub.tracks[t].done}
              started={hub.done > 0}
              progress={progress}
              ready={ready}
              end={finalQuiz?.[track.id]}
            />
          );
        })}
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
  // "Start here" belongs to the course's first lesson only; a later level opened first (its URL) names itself instead.
  const courseStart = hub.done === 0 && next?.track === 0;
  const levelStart = next !== undefined && track !== undefined && next.index === 0 && hub.tracks[next.track].done === 0;
  return (
    <NextPanel
      ready={ready}
      ground={next?.track}
      srTitle={lesson ? (courseStart ? "Start here" : "Your next lesson") : "Every lesson done"}
      iconClass={lesson ? `${look.tint} ${look.text}` : "bg-correct-tint text-correct"}
      icon={lesson ? <LessonIcon name={lesson.icon} size={40} className="sm:size-14" /> : <CheckIcon size={40} />}
      label={
        levelStart && track ? (
          <>
            First lesson in <span className={look.text}>{track.level}</span>
          </>
        ) : undefined
      }
      title={lesson ? lesson.title : "Every lesson done"}
      subtitle={lesson ? lesson.subtitle : "Open any lesson to go over it again, or test yourself with a quiz."}
      aside={<CourseCount tracks={tracks} hub={hub} ready={ready} />}
    >
      {lesson && track && next ? (
        <Button href={lessonHref(track.id, lesson.id)} variant="advance" size="lg" className="w-full sm:w-auto">
          {courseStart ? "Start here" : hub.done === 0 ? "Start" : "Continue"}
          <span className="sr-only">: {lesson.title}</span>
          <ArrowRightIcon size={20} />
        </Button>
      ) : null}
      {/* A later level opened first (its URL) with nothing done yet: a quiet way back to the course's start. */}
      {lesson && hub.done === 0 && next && next.track > 0 && tracks[0]?.lessons[0] && (
        <Link
          href={lessonHref(tracks[0].id, tracks[0].lessons[0].id)}
          className="inline-flex min-h-11 items-center text-base font-bold text-ink-muted underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:text-ink hover:decoration-ink"
        >
          New to TFT? Start with {tracks[0].level}
        </Link>
      )}
      {lesson && track && next ? null : (
        <Button href="/quizzes" variant="advance" size="lg" className="w-full sm:w-auto">
          Take a quiz
          <ArrowRightIcon size={20} />
        </Button>
      )}
    </NextPanel>
  );
}

/**
 * The course in one look, beside the next lesson: lessons done out of the
 * total with a percentage (the course's size before the first lesson, never
 * a score of zero), one clean bar, and where the player is: the current level
 * and lesson. Each level's own meter sits in its lane header.
 */
function CourseCount({ tracks, hub, ready }: { tracks: TrackBoard[]; hub: HubState; ready: boolean }) {
  const course = levelProgress(hub);
  const next = hub.next;
  const track = next ? tracks[next.track] : undefined;
  return (
    <div className={ready ? "" : "opacity-0"}>
      <p className="m-0 flex items-baseline gap-2.5">
        <span className="font-display text-3xl leading-none text-ink tabular">{course.state === "untouched" ? hub.total : hub.done}</span>
        <span className="min-w-0 flex-1 text-base font-bold text-ink-muted">
          {course.state === "untouched" ? `lessons in ${countWord(tracks.length)} levels` : `of ${hub.total} lessons done`}
        </span>
        {course.state !== "untouched" && <span className="font-display text-xl leading-none text-ink tabular">{course.percent}%</span>}
      </p>
      <ProgressBar share={hub.total > 0 ? hub.done / hub.total : 0} fill={course.state === "complete" ? "bg-correct" : "bg-ink"} ready={ready} className="mt-3 h-2" />
      <p className="m-0 mt-3 text-base leading-snug font-bold text-ink-muted tabular">
        {track && next ? (
          <>
            <span className={lookOf(next.track).text}>{track.level}</span> · lesson {next.index + 1} of {track.lessons.length}
          </>
        ) : (
          "Lessons done in every level"
        )}
      </p>
    </div>
  );
}

/**
 * One track: its heading on its own ground (number, level, title, the count
 * and "About this level", which opens the description and what to finish
 * first), then its lessons on a rail and anything the page adds at the end
 * (the final quiz). A started lane that is not the current one rings its next lesson.
 * Below `lg` the header is a button that opens and closes the rest.
 */
function TrackLane({
  track,
  t,
  last,
  current,
  open,
  onToggle,
  nextId,
  done,
  started,
  progress,
  ready,
  end,
}: {
  track: TrackBoard;
  t: number;
  last: boolean;
  current: boolean;
  /** Narrow screens only: the lane's lessons are showing (wide screens always show them). */
  open: boolean;
  onToggle: () => void;
  nextId?: string;
  done: number;
  /** Any lesson in the course done: the lit row then says "Up next", like the panel says "Continue". */
  started: boolean;
  progress: Progress;
  ready: boolean;
  end?: ReactNode;
}) {
  const look = lookOf(t);
  const total = track.lessons.length;
  const id = `track-${track.id}`;
  const [aboutOpen, setAboutOpen] = useState(false);
  const doneAt = (i: number) => ready && i >= 0 && i < total && isCompleted(progress, track.lessons[i].id);
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="relative isolate scroll-mt-6 lg:row-span-2 lg:grid lg:grid-rows-subgrid">
      <LaneGround t={t} strong={current} className="-inset-x-3 top-0 -z-10 h-24 rounded-t-card" />
      <header className="relative flex items-start gap-3 pt-1 pb-3">
        <div className="min-w-0 flex-1">
          <LaneTitle
            id={`${id}-title`}
            t={t}
            level={track.level}
            title={track.title}
            last={last}
            narrowColumn={false}
          />
          <LevelMeter t={t} progress={levelProgress({ done, total })} ready={ready} className="mt-3" />
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-base font-bold text-ink-muted tabular">
            {/* The level being worked through: a pill in its colour, on the same row in every lane so the lanes stay aligned. */}
            {current && <span className={`rounded-full px-2 py-0.5 text-sm leading-tight font-bold text-on-accent ${look.bg}`}>You are here</span>}
            {/* Above the header's open-and-close hit area, so it takes its own presses; hidden while the lane is closed. */}
            <button
              type="button"
              aria-expanded={aboutOpen}
              aria-controls={`${id}-about`}
              onClick={() => setAboutOpen((o) => !o)}
              className={`relative z-10 -mx-1 inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-control px-1 font-bold text-ink-muted transition-colors duration-150 hover:text-ink ${open ? "" : "max-lg:hidden"}`}
            >
              About this level
              <ChevronDownIcon size={16} className={`transition-transform duration-200 ease-snap ${aboutOpen ? "rotate-180" : ""}`} />
            </button>
          </p>
        </div>
        {/* Narrow screens: the whole header opens and closes the lane (the button's hit area covers it). */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-lessons`}
          aria-labelledby={`${id}-title`}
          onClick={onToggle}
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-ink-muted transition-colors duration-150 after:absolute after:inset-0 after:rounded-card after:content-[''] hover:text-ink focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-focus focus-visible:after:outline-solid lg:hidden"
        >
          <ChevronDownIcon size={22} className={`transition-transform duration-200 ease-snap ${open ? "rotate-180" : ""}`} />
        </button>
      </header>
      {/* Below lg the lane folds open and shut; from lg it is always open. */}
      <Collapse open={open} openFrom="lg" id={`${id}-lessons`}>
        <Collapse open={aboutOpen} id={`${id}-about`} className="mb-3">
          <p className="max-w-prose text-base leading-relaxed text-ink-muted">{track.description}</p>
          {track.needs && <p className="mt-2 max-w-prose text-base leading-snug text-ink">{track.needs}</p>}
        </Collapse>
        <ol className="m-0 list-none p-0">
          {track.lessons.map((lesson, i) => {
            const isDone = doneAt(i);
            const isNext = ready && lesson.id === nextId;
            const lit = isNext && current;
            const delay = (half: number) => `${150 + t * 120 + i * 55 + half * 25}ms`;
            return (
              <li key={lesson.id} className={`relative ${lit ? "py-1.5" : "py-0.5"}`}>
                {i > 0 && <RailHalf look={look} at="top" joined={isDone && doneAt(i - 1)} delay={delay(0)} />}
                {i < total - 1 && <RailHalf look={look} at="bottom" joined={isDone && doneAt(i + 1)} delay={delay(1)} />}
                {/* Every row is at least a 48px target (the course's tap size); the space between rows is padding on the li, so the rail stays joined through it. */}
                <Link
                  href={lessonHref(track.id, lesson.id)}
                  aria-current={lit ? "step" : undefined}
                  className={`group relative grid min-h-12 grid-cols-[1.75rem_minmax(0,1fr)] items-center gap-x-2.5 rounded-control px-1.5 text-ink no-underline transition-[background-color,translate] duration-fast ease-snap ${
                    lit ? `bg-raised py-3 ring-1 ${look.ringSoft}` : "py-2 hover:translate-x-0.5 hover:bg-surface active:translate-x-0"
                  }`}
                >
                  <RowNode look={look} i={i} lit={lit} done={isDone} next={isNext && done > 0} />
                  <span className="min-w-0">
                    {lit && (
                      <span className={`mb-1 ml-6 inline-block rounded-full px-2 py-0.5 text-sm leading-tight font-bold text-on-accent ${look.bg}`}>
                        {started ? "Up next" : t === 0 ? "Start here" : "First lesson"}
                      </span>
                    )}
                    {/* The lesson's subject glyph sits on the title's first line, small and quiet so the title leads; decorative, the title carries the meaning. */}
                    <span
                      className={`flex items-start gap-1.5 text-base leading-snug font-bold transition-colors duration-fast ${isDone ? "text-ink-muted group-hover:text-ink" : "text-ink"}`}
                    >
                      <LessonIcon
                        name={lesson.icon}
                        size={18}
                        className={`mt-0.5 shrink-0 transition-colors duration-150 ${lit ? look.text : `text-ink-muted ${look.hoverText}`}`}
                      />
                      <span className="min-w-0 text-pretty">{lesson.title}</span>
                    </span>
                    {lit && <span className="mt-0.5 ml-6 block text-base leading-snug text-ink-muted">{lesson.subtitle}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
        {end && <div className="mt-2">{end}</div>}
      </Collapse>
    </section>
  );
}

/** Half of the rail through a row (above or below its node): grey, lit in the lane colour when the rows it joins are both done. */
function RailHalf({ look, at, joined, delay }: { look: LaneLook; at: "top" | "bottom"; joined: boolean; delay: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute left-[1.25rem] z-10 w-0.5 -translate-x-1/2 bg-line ${at === "top" ? "top-0 bottom-1/2" : "top-1/2 bottom-0"}`}
    >
      <span
        className={`block h-full rounded-full origin-top ${look.bg} transition-[scale] duration-300 ease-snap ${joined ? "scale-y-100" : "scale-y-0"}`}
        style={{ transitionDelay: delay }}
      />
    </span>
  );
}

/** A row's node on the rail: its number in a small circle, filled when lit, ringed when next; a done lesson's shows a green check on its track's tint instead. */
function RowNode({ look, i, lit, done, next }: { look: LaneLook; i: number; lit: boolean; done: boolean; next: boolean }) {
  return (
    <span
      className={`relative z-20 inline-flex size-7 items-center justify-center rounded-full font-display text-xs leading-none tabular transition-[background-color,color] duration-300 ${
        lit
          ? `${look.bg} text-on-accent`
          : done
            ? `${look.tint} ${look.text}`
            : `bg-sunken ring-1 ${next ? `ring-2 ${look.ring} ${look.text}` : "text-ink-muted ring-line"}`
      }`}
    >
      {done ? (
        <>
          <CheckIcon size={16} className="text-correct" />
          <span className="sr-only">{rowNumber(i)}, done:</span>
        </>
      ) : (
        rowNumber(i)
      )}
    </span>
  );
}

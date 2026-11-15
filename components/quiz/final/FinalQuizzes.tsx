"use client";

import Link from "next/link";
import { lookOf } from "@/components/hub/looks";
import { ArrowRightIcon, CheckIcon, RetryIcon, StarIcon } from "@/components/lesson/icons";
import { LessonIcon } from "@/components/lesson/LessonIcon";
import { Button } from "@/components/ui/Button";
import { FINAL_QUIZ } from "@/config/quiz";
import { TRACK_IDS, type TrackId } from "@/lib/lessons/types";
import { passMark } from "@/lib/quizzes/final";
import { finalQuizHref, useFinalStatus } from "./status";

/** A track as the quizzes hub lists its final quiz. */
export type FinalTrackInfo = { id: TrackId; level: string; lessonIds: string[] };

const lessonsLeft = (n: number) => `${n} more ${n === 1 ? "lesson" : "lessons"}`;

/**
 * The quizzes hub's "Final quizzes": one compact row per lesson level, in
 * course order, on one squared band split by hairlines. Each row lines up on
 * one grid: a flag badge (grey while locked, the level's colour once open,
 * green with a star once passed), "<Level> final quiz" with a state chip
 * (Locked, Open, Passed: a word, never colour alone), one detail line (what
 * unlocks it, the question count and pass mark, or the best and last
 * results), then the action in a fixed column: a link to the level's lessons
 * while locked, Start (or Try again after a miss) once open, and a quiet
 * "Take it again" once passed. From lesson progress and final quiz results
 * only; every state waits for stored progress.
 */
export function FinalQuizzesGroup({ tracks }: { tracks: FinalTrackInfo[] }) {
  if (tracks.length === 0) return null;
  return (
    <section id="quiz-finals" aria-labelledby="quiz-finals-title" className="ruled relative isolate mt-8 scroll-mt-6 rounded-card bg-sunken px-4 pt-5 pb-1 shadow-card sm:px-6">
      <h2 id="quiz-finals-title" className="font-display text-2xl leading-none font-normal">
        Final quizzes
      </h2>
      <p className="mt-2 max-w-prose text-base leading-snug text-ink-muted">
        One per level. It opens once every lesson in the level is done and passes at {Math.round(FINAL_QUIZ.passShare * 100)}%.
      </p>
      <ul className="m-0 mt-2 list-none divide-y divide-line p-0">
        {tracks.map((t) => (
          <FinalRow key={t.id} track={t} />
        ))}
      </ul>
    </section>
  );
}

const chip = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-sm leading-tight font-bold";

/** One level's final quiz as a row. */
function FinalRow({ track }: { track: FinalTrackInfo }) {
  const { status, ready } = useFinalStatus(track.id, track.lessonIds);
  const look = lookOf(TRACK_IDS.indexOf(track.id));
  const passed = ready && status.state === "passed";
  const open = ready && status.state !== "locked";
  const total = FINAL_QUIZ.questions[track.id];
  const { best, last } = status;
  // "last" only when it scored differently from the best (an equal retake adds nothing).
  const results = best && last ? `Best ${best.right} of ${best.total}${last.right !== best.right || last.total !== best.total ? ` · last ${last.right} of ${last.total}` : ""}` : null;
  const detail = !ready
    ? ""
    : status.state === "locked"
      ? `Finish ${lessonsLeft(status.remaining.length)} to unlock it`
      : passed
        ? results
        : results
          ? `${results} · pass mark ${passMark(total)} of ${total}`
          : `${total} questions · pass mark ${passMark(total)}`;
  return (
    <li className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 py-3.5 sm:grid-cols-[2.75rem_minmax(0,1fr)_15.5rem]">
      <span
        aria-hidden="true"
        className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-base ${
          passed ? "bg-correct text-on-accent" : open ? `${look.bg} text-on-accent` : "bg-surface text-ink-muted ring-1 ring-line-strong"
        }`}
      >
        {passed ? <StarIcon size={22} /> : <LessonIcon name="flag" size={20} />}
      </span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="text-lg leading-tight font-extrabold">
            <span className={look.text}>{track.level}</span> final quiz
          </span>
          {ready &&
            (passed ? (
              <span className={`${chip} bg-correct-tint text-correct`}>
                <CheckIcon size={12} />
                Passed
              </span>
            ) : open ? (
              <span className={`${chip} ${look.tint} ${look.text}`}>{best ? "Not passed yet" : "Open"}</span>
            ) : (
              <span className={`${chip} bg-surface text-ink-muted ring-1 ring-line`}>Locked</span>
            ))}
        </span>
        <span className={`mt-1 block min-h-6 text-base leading-snug text-pretty tabular ${passed ? "font-bold text-correct" : "text-ink-muted"}`}>{detail}</span>
      </span>
      {ready && (
        <span className="col-span-2 flex sm:col-span-1 sm:justify-end">
          {status.state === "locked" ? (
            <Link
              href={`/lessons/${track.id}`}
              className="group inline-flex min-h-11 items-center gap-1.5 rounded-control text-base font-bold text-ink underline decoration-line-strong underline-offset-4 transition-colors duration-fast hover:decoration-ink max-sm:pl-15"
            >
              Go to the lessons<span className="sr-only">: {track.level}</span>
              <ArrowRightIcon size={16} className="transition-[translate] duration-fast ease-snap group-hover:translate-x-0.5" />
            </Link>
          ) : (
            <Button href={finalQuizHref(track.id)} variant={passed ? "secondary" : "advance"} className="w-full">
              {passed && <RetryIcon size={18} />}
              {passed ? "Take it again" : best ? "Try it again" : "Start the final quiz"}
              <span className="sr-only">: {track.level}</span>
              {!passed && <ArrowRightIcon size={18} />}
            </Button>
          )}
        </span>
      )}
    </li>
  );
}

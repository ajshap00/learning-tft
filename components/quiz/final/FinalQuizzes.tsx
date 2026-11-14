"use client";

import Link from "next/link";
import { lookOf } from "@/components/hub/looks";
import { ArrowRightIcon, CheckIcon, StarIcon } from "@/components/lesson/icons";
import { LessonIcon } from "@/components/lesson/LessonIcon";
import { Button } from "@/components/ui/Button";
import { FINAL_QUIZ } from "@/config/quiz";
import { TRACK_IDS, type TrackId } from "@/lib/lessons/types";
import { passMark } from "@/lib/quizzes/final";
import { finalQuizHref, useFinalStatus } from "./status";

/** A track as the quizzes hub lists its final quiz. */
export type FinalTrackInfo = { id: TrackId; level: string; lessonIds: string[] };

const lessonsLeft = (n: number) => `${n} ${n === 1 ? "lesson" : "lessons"}`;

/**
 * The quizzes hub's "Final quizzes": one compact row per lesson level, in
 * course order, on one squared band split by hairlines. Each row: a flag
 * badge (grey while locked, the level's colour once open, green with a star
 * once passed), "<Level> final quiz", its state with best and last in one
 * line, then Start or Take it again, or a link to the lessons while locked.
 * From lesson progress and final quiz results only; every state waits for
 * stored progress.
 */
export function FinalQuizzesGroup({ tracks }: { tracks: FinalTrackInfo[] }) {
  if (tracks.length === 0) return null;
  return (
    <section id="quiz-finals" aria-labelledby="quiz-finals-title" className="ruled relative isolate mt-8 scroll-mt-6 rounded-card bg-sunken px-5 pt-5 pb-2 shadow-card sm:px-7">
      <h2 id="quiz-finals-title" className="font-display text-2xl leading-none font-normal">
        Final quizzes
      </h2>
      <p className="mt-2 max-w-prose text-base leading-snug text-ink-muted">
        One per level. It opens once every lesson in the level is done and passes at {Math.round(FINAL_QUIZ.passShare * 100)}%.
      </p>
      <ul className="m-0 mt-3 list-none divide-y divide-line p-0">
        {tracks.map((t) => (
          <FinalRow key={t.id} track={t} />
        ))}
      </ul>
    </section>
  );
}

/** One level's final quiz as a row. */
function FinalRow({ track }: { track: FinalTrackInfo }) {
  const { status, ready } = useFinalStatus(track.id, track.lessonIds);
  const look = lookOf(TRACK_IDS.indexOf(track.id));
  const passed = ready && status.state === "passed";
  const open = ready && status.state !== "locked";
  const total = FINAL_QUIZ.questions[track.id];
  const { best, last } = status;
  const results = best && last ? `best ${best.right} of ${best.total}${last !== best ? ` · last ${last.right} of ${last.total}` : ""}` : null;
  const line = !ready
    ? ""
    : status.state === "locked"
      ? `Locked · ${lessonsLeft(status.remaining.length)} to go`
      : passed
        ? `Passed · ${results}`
        : results
          ? `Not passed yet · ${results} · pass mark ${passMark(total)} of ${total}`
          : `Open · ${total} questions, pass mark ${passMark(total)}`;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <span
        aria-hidden="true"
        className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${
          passed ? "bg-correct text-on-accent" : open ? `${look.bg} text-on-accent` : "bg-surface text-ink-muted ring-1 ring-line-strong"
        }`}
      >
        {passed ? <StarIcon size={22} /> : <LessonIcon name="flag" size={20} />}
      </span>
      <span className="min-w-0 flex-1 basis-48">
        <span className="block text-lg leading-tight font-extrabold">
          <span className={look.text}>{track.level}</span> final quiz
        </span>
        <span className={`mt-0.5 flex min-h-6 items-center gap-1.5 text-base leading-snug tabular ${passed ? "font-bold text-correct" : "text-ink-muted"}`}>
          {passed && <CheckIcon size={14} />}
          {line}
        </span>
      </span>
      {ready &&
        (status.state === "locked" ? (
          <Link
            href={`/lessons/${track.id}`}
            className="inline-flex min-h-11 items-center gap-1.5 text-base font-bold text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
          >
            Go to the lessons<span className="sr-only">: {track.level}</span>
            <ArrowRightIcon size={16} />
          </Link>
        ) : (
          <Button href={finalQuizHref(track.id)} variant={passed ? "secondary" : "advance"} className="w-full sm:w-auto">
            {best ? "Take it again" : "Start the final quiz"}
            <span className="sr-only">: {track.level}</span>
          </Button>
        ))}
    </li>
  );
}

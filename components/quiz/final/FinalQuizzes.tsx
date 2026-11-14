"use client";

import Link from "next/link";
import { lookOf } from "@/components/hub/looks";
import { CheckIcon } from "@/components/lesson/icons";
import type { TrackId } from "@/lib/lessons/types";
import { FinalQuizTile } from "./FinalQuizTile";
import { finalQuizHref, finalStatusLine, useFinalStatus } from "./status";

/** A track as the quizzes hub lists its final quiz. */
export type FinalTrackInfo = { id: TrackId; level: string; lessonIds: string[] };

/** The quizzes hub's "Final quizzes" group: one tile per lesson level, in course order. */
export function FinalQuizzesGroup({ tracks }: { tracks: FinalTrackInfo[] }) {
  if (tracks.length === 0) return null;
  return (
    <section id="quiz-finals" aria-labelledby="quiz-finals-title" className="mt-14 scroll-mt-6 sm:mt-16">
      <h2 id="quiz-finals-title" className="text-2xl leading-tight font-extrabold">
        Final quizzes
      </h2>
      <p className="mt-2 max-w-prose text-base leading-relaxed text-ink-muted">
        One for each lesson level. It opens once you have done every lesson in that level and covers them all.
      </p>
      <ul className="m-0 mt-5 grid list-none gap-3 p-0 md:grid-cols-3">
        {tracks.map((t) => (
          <li key={t.id}>
            <FinalQuizTile trackId={t.id} lessonIds={t.lessonIds} level={t.level} className="h-full" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One track's row on the gradebook sheet: the level, Passed with a check or the status line, linked to the quiz. */
function GradebookRow({ track, t }: { track: FinalTrackInfo; t: number }) {
  const { status, ready } = useFinalStatus(track.id, track.lessonIds);
  if (!ready) return null;
  const passed = status.state === "passed";
  return (
    <li className="flex items-center gap-3">
      <span className={`w-28 shrink-0 text-base font-extrabold ${lookOf(t).text}`}>{track.level}</span>
      <Link href={finalQuizHref(track.id)} className={`flex min-h-12 min-w-0 flex-1 items-center gap-1 py-1 text-base leading-snug underline-offset-4 hover:underline ${passed ? "font-bold text-correct" : "text-ink-muted"}`}>
        {passed && <CheckIcon size={14} className="shrink-0" />}
        {finalStatusLine(status)}
        <span className="sr-only">, {track.level} final quiz</span>
      </Link>
    </li>
  );
}

/** The gradebook sheet's "Final quizzes" part: each level's best result and whether it is passed (separate from the subject letters). */
export function FinalGradebookRows({ tracks }: { tracks: FinalTrackInfo[] }) {
  if (tracks.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="text-base font-bold text-ink">Final quizzes</h3>
      <ul className="m-0 mt-1 list-none divide-y divide-line p-0">
        {tracks.map((track, t) => (
          <GradebookRow key={track.id} track={track} t={t} />
        ))}
      </ul>
    </div>
  );
}

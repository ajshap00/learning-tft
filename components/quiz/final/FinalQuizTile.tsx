"use client";

import Link from "next/link";
import { CheckIcon } from "@/components/lesson/icons";
import { LessonIcon } from "@/components/lesson/LessonIcon";
import { lookOf } from "@/components/hub/looks";
import { TRACK_IDS, type TrackId } from "@/lib/lessons/types";
import { finalQuizHref, finalStatusLine, useFinalStatus } from "./status";

/**
 * A track's final quiz as one small linked row: a flag tile, "Final quiz"
 * (with the level when `level` is given), then one status line: locked
 * "3 lessons to go", "All lessons done · ready", or "Passed · best 11 of 12"
 * with a green check. Waits for stored progress (an empty line keeps its
 * height until then). Used at the end of each lessons hub lane, on the
 * quizzes hub's "Final quizzes" group and wherever a track's final quiz is named.
 */
export function FinalQuizTile({
  trackId,
  lessonIds,
  level,
  compact = false,
  className = "",
}: {
  trackId: TrackId;
  /** The track's lesson ids (unlock needs every one done). */
  lessonIds: readonly string[];
  /** The track's level ("Fundamentals"), shown before "final quiz" where tiles of several tracks sit together. */
  level?: string;
  /** Tighter padding for a lane's end. */
  compact?: boolean;
  className?: string;
}) {
  const { status, ready } = useFinalStatus(trackId, lessonIds);
  const passed = ready && status.state === "passed";
  const open = ready && status.state !== "locked";
  const look = lookOf(TRACK_IDS.indexOf(trackId));
  return (
    <Link
      href={finalQuizHref(trackId)}
      className={`group grid min-h-14 grid-cols-[3rem_minmax(0,1fr)] items-center gap-x-3.5 rounded-control text-ink no-underline transition-[background-color,translate] duration-150 ease-snap hover:translate-x-0.5 hover:bg-raised ${
        compact ? "p-1.5 pr-3" : "bg-surface p-2 pr-4 shadow-card"
      } ${className}`}
    >
      <span className="relative">
        <span
          aria-hidden="true"
          className={`inline-flex size-12 items-center justify-center rounded-control transition-colors duration-300 ${
            passed ? "bg-correct-tint text-correct" : open ? `${look.bg} text-on-accent` : "bg-sunken text-ink-muted ring-1 ring-line"
          }`}
        >
          <LessonIcon name="flag" size={24} />
        </span>
        {passed && (
          <span aria-hidden="true" className="absolute -right-1.5 -bottom-1.5 inline-flex size-5.5 items-center justify-center rounded-full bg-correct text-on-accent ring-2 ring-paper">
            <CheckIcon size={12} />
          </span>
        )}
      </span>
      <span className="min-w-0 py-1">
        <span className="block text-lg leading-tight font-extrabold">{level ? `${level} final quiz` : "Final quiz"}</span>
        <span className={`mt-0.5 block min-h-6 text-base leading-snug ${passed ? "font-bold text-correct" : open ? "font-bold text-ink" : "text-ink-muted"}`}>
          {ready ? finalStatusLine(status) : ""}
        </span>
      </span>
    </Link>
  );
}

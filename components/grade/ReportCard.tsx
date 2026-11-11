"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { MarkerGrade, reviseLinkClass } from "@/components/paper/MarkerGrade";
import { Sheet } from "@/components/paper/Sheet";
import { Squiggle } from "@/components/paper/Squiggle";
import { AREA_INFO, LETTER_LABELS, REPORT_COMMENTS } from "@/content/grading";
import { getLesson } from "@/lib/lessons";
import type { PlayerProfile } from "@/lib/matches/profile";
import { AREA_KEYS, type AreaKey, type GradeLetter } from "@/lib/rating/types";

/** Which teacher's comment a letter earns. */
function band(letter: GradeLetter): "strong" | "steady" | "practice" {
  if (letter === "S" || letter === "A") return "strong";
  if (letter === "B") return "steady";
  return "practice";
}

/**
 * The player's report card: a small handwritten sheet sliding out of its
 * envelope. Folded, it is just the six subjects (each matching a lesson) with
 * a red-marker grade, the teacher's note and a signature line. "Read the full
 * report" unfolds each subject's comment, score and lesson, plus attendance.
 * Averages of the last graded games. Private to the player; it never compares
 * them with anyone else.
 */
export function ReportCard({ profile, student }: { profile: PlayerProfile; student: string }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  /** Folding or unfolding changes the sheet's height, so bring its top back into view and put focus there. */
  function toggle() {
    setOpen((v) => !v);
    requestAnimationFrame(() => {
      headingRef.current?.scrollIntoView({ block: "start" });
      headingRef.current?.focus({ preventScroll: true });
    });
  }
  const graded = AREA_KEYS.filter((key) => profile.areas[key].average !== null);
  const byScore = [...graded].sort((a, b) => (profile.areas[b].average ?? 0) - (profile.areas[a].average ?? 0));
  const best: AreaKey | undefined = byScore[0];
  const focus: AreaKey | undefined = byScore.length > 1 ? byScore[byScore.length - 1] : undefined;
  const focusLesson = focus && AREA_INFO[focus].lessonId ? getLesson("quick-start", AREA_INFO[focus].lessonId!) : undefined;
  const topFours = Math.round((profile.top4Rate / 100) * profile.games);

  return (
    <Sheet envelope aria-labelledby="report-heading" className="mx-auto max-w-3xl">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 px-5 pt-5 pb-3 sm:px-8 sm:pt-6">
        <div>
          <h2 id="report-heading" ref={headingRef} tabIndex={-1} className="scroll-mt-24 outline-none font-hand text-4xl font-normal tracking-wide text-card-ink uppercase sm:text-5xl">
            Report card
          </h2>
          <Squiggle className="w-44 text-card-ink sm:w-56" />
        </div>
        <p className="font-hand text-lg leading-snug text-card-muted">
          <span className="break-all text-card-ink">{student}</span> · last {profile.games} games
        </p>
      </header>

      <ul
        id={listId}
        className={`m-0 grid list-none px-5 sm:px-8 ${open ? "" : "grid-cols-3 gap-x-1 sm:grid-cols-2 sm:gap-x-10"}`}
      >
        {AREA_KEYS.map((key, i) => {
          const area = profile.areas[key];
          const info = AREA_INFO[key];
          const lesson = info.lessonId ? getLesson("quick-start", info.lessonId) : undefined;
          return (
            <li
              key={key}
              className={`flex border-t-2 border-dashed border-card-rule py-2 ${
                open
                  ? "items-center justify-between gap-4"
                  : "flex-col-reverse items-center gap-1 text-center sm:flex-row sm:justify-between sm:gap-4 sm:text-left"
              }`}
            >
              <div className="min-w-0">
                <h3
                  className={`font-hand leading-tight font-normal text-card-ink uppercase ${
                    open ? "text-2xl tracking-wide" : "text-base sm:text-2xl sm:tracking-wide"
                  }`}
                >
                  {info.name}
                </h3>
                <p aria-hidden={area.letter ? true : undefined} className={`font-hand leading-tight text-pen ${open ? "text-lg" : "text-base sm:text-lg"}`}>
                  {area.letter ? LETTER_LABELS[area.letter] : <span className="text-card-muted">Not enough data yet</span>}
                  {open && area.average !== null && (
                    <span className="text-card-muted tabular"> · {Math.floor(area.average)}/100</span>
                  )}
                </p>
                {open && (
                  <div className="animate-rise">
                    {area.letter && (
                      <p className="mt-1 max-w-prose font-hand text-xl leading-snug text-card-ink">
                        {REPORT_COMMENTS[key][band(area.letter)]}
                        {area.average !== null && <span className="sr-only"> {Math.floor(area.average)} out of 100.</span>}
                      </p>
                    )}
                    {lesson && (
                      <Link href={`/lessons/quick-start/${lesson.id}`} className={reviseLinkClass(area.letter, key === focus)}>
                        Revise: {lesson.title}
                      </Link>
                    )}
                  </div>
                )}
              </div>
              <MarkerGrade letter={area.letter} size="sm" index={i} />
            </li>
          );
        })}
      </ul>

      <footer className="border-t-[2.5px] border-card-ink px-5 pt-3 pb-4 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
          <div className="min-w-0 flex-1 basis-72">
            <h3 className="sr-only">Teacher&apos;s note</h3>
            <p className="-rotate-[0.6deg] font-hand text-xl leading-snug text-pen sm:text-2xl">
              {best ? `Best subject: ${AREA_INFO[best].name}! ` : ""}
              {focus ? `This term, work on ${AREA_INFO[focus].name.toLowerCase()}.` : "Keep playing to fill in your report."}
            </p>
            {focusLesson && (
              <Link
                href={`/lessons/quick-start/${focusLesson.id}`}
                className="inline-flex min-h-12 items-center font-hand text-xl text-pen underline decoration-2 hover:text-card-ink"
              >
                Open the lesson: {focusLesson.title}
              </Link>
            )}
          </div>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={toggle}
            className="inline-flex min-h-12 cursor-pointer items-center rounded-control border-2 border-card-ink bg-transparent px-4 font-hand text-xl text-card-ink transition-colors hover:bg-card-rule/60"
          >
            {open ? "Fold the report" : "Read the full report"}
          </button>
        </div>

        <p className="mt-2 font-hand text-lg leading-snug text-card-muted">
          <span className="sr-only">Attendance: </span>
          {profile.games} games · average place {profile.averagePlacement} · top 4 in {topFours} of {profile.games}
          {open && profile.variety.games > 0 && ` · built around ${profile.variety.mainUnits} different units`}
        </p>
        <p aria-hidden="true" className="mt-3 flex items-end gap-3 font-hand text-base text-card-muted uppercase">
          Parent&apos;s signature:
          <span className="mb-1.5 h-0.5 flex-1 bg-card-muted/60" />
        </p>
      </footer>
    </Sheet>
  );
}

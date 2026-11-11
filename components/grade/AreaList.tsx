import Link from "next/link";
import { AREA_INFO, LETTER_LABELS } from "@/content/grading";
import { getLesson } from "@/lib/lessons";
import { areaFactLine, notEnoughDataLine } from "@/lib/rating/describe";
import type { AreaResult } from "@/lib/rating/types";
import { GradeTile } from "./GradeTile";

/**
 * The six skill areas of a coaching grade, one row each: letter, name, what
 * it measures, the number behind it, and the lesson that teaches it.
 */
export function AreaList({ areas }: { areas: AreaResult[] }) {
  return (
    <ul className="list-none divide-y divide-line overflow-hidden rounded-card border border-line bg-surface p-0 shadow-card">
      {areas.map((area) => (
        <li key={area.area}>
          <AreaRow area={area} />
        </li>
      ))}
    </ul>
  );
}

function AreaRow({ area }: { area: AreaResult }) {
  const info = AREA_INFO[area.area];
  const lesson = info.lessonId ? getLesson("quick-start", info.lessonId) : undefined;
  const graded = area.status === "graded";

  return (
    <div className="flex gap-4 px-4 py-5 sm:gap-5 sm:px-6">
      <GradeTile letter={graded ? area.letter : null} decorative />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 className="text-xl">{info.name}</h3>
          {graded ? (
            <p className="text-base">
              <span className="font-bold">
                {area.letter}, {LETTER_LABELS[area.letter]}
              </span>
              <span className="text-ink-muted">
                {" · "}
                <span className="font-display text-lg font-semibold text-ink">{area.score}</span> of
                100
              </span>
            </p>
          ) : (
            <p className="text-base font-bold text-ink-muted">Not enough data</p>
          )}
        </div>
        <p className="mt-1 text-base text-ink-muted">{info.measures}</p>
        <p className="mt-2 text-base">{graded ? areaFactLine(area) : notEnoughDataLine(area.reason)}</p>
        {lesson && area.area !== "result" && (
          <p className="mt-2 text-sm">
            <Link
              href={`/lessons/quick-start/${lesson.id}`}
              className="rounded-sm font-bold text-primary underline underline-offset-4 hover:text-primary-strong"
            >
              Lesson: {lesson.title}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

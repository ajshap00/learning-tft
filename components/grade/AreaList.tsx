import Link from "next/link";
import { AREA_INFO, LETTER_LABELS } from "@/content/grading";
import { getLesson } from "@/lib/lessons";
import { areaFactLine, notEnoughDataLine } from "@/lib/rating/describe";
import type { AreaKey, AreaResult, GradedArea, UngradedArea } from "@/lib/rating/types";
import { GradeTile } from "./GradeTile";

/**
 * The skill areas behind a coaching grade. Order: the area to work on first,
 * then the other graded areas, then Result (placement is already the page
 * heading), then any areas without enough data, grouped under one shared
 * reason. Each row shows its letter, a plain fact with the number behind it,
 * and folds "how this is measured" and its lesson link away.
 */
export function AreaList({ areas, focusArea }: { areas: AreaResult[]; focusArea: AreaKey | null }) {
  const graded = areas.filter((a): a is GradedArea => a.status === "graded");
  const ungraded = areas.filter((a): a is UngradedArea => a.status !== "graded");
  const rank = (a: GradedArea) => (a.area === focusArea ? 0 : a.area === "result" ? 2 : 1);
  const ordered = [...graded].sort((a, b) => rank(a) - rank(b));

  return (
    <ul className="list-none divide-y divide-line overflow-hidden rounded-card border border-line bg-surface p-0 shadow-card">
      {ordered.map((area) => (
        <li key={area.area}>
          <GradedRow area={area} focus={area.area === focusArea} />
        </li>
      ))}
      {ungraded.length > 0 && (
        <li>
          <UngradedRows areas={ungraded} focus={ungraded.some((a) => a.area === focusArea)} />
        </li>
      )}
    </ul>
  );
}

/** Scores shown as whole numbers, rounded down so they never look higher than the letter. */
function wholeScore(score: number): number {
  return Math.floor(score);
}

function GradedRow({ area, focus }: { area: GradedArea; focus: boolean }) {
  const info = AREA_INFO[area.area];
  return (
    <div className="flex gap-4 px-4 pt-5 pb-2 sm:gap-5 sm:px-6">
      <GradeTile letter={area.letter} decorative />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 className="flex flex-wrap items-center gap-2 text-xl">
            {info.name}
            {focus && <TryNextTag />}
          </h3>
          <p className="text-base">
            <span className="font-bold">
              {area.letter}, {LETTER_LABELS[area.letter]}
            </span>
            <span className="text-ink-muted"> · {wholeScore(area.score)} of 100</span>
          </p>
        </div>
        <p className="mt-1 text-base">{areaFactLine(area)}</p>
        <HowMeasured area={area.area} />
      </div>
    </div>
  );
}

function UngradedRows({ areas, focus }: { areas: UngradedArea[]; focus: boolean }) {
  const names = areas.map((a) => AREA_INFO[a.area].name);
  const reasons = [...new Set(areas.map((a) => a.reason))];
  return (
    <div className="flex gap-4 px-4 py-5 sm:gap-5 sm:px-6">
      <GradeTile letter={null} decorative />
      <div className="min-w-0 flex-1">
        <h3 className="flex flex-wrap items-center gap-2 text-xl">
          {joinNames(names)}
          {focus && <TryNextTag />}
        </h3>
        <p className="text-base font-bold text-ink-muted">Not enough data</p>
        {reasons.map((reason) => (
          <p key={reason} className="mt-1 text-base">
            {notEnoughDataLine(reason, areas.length)}
          </p>
        ))}
      </div>
    </div>
  );
}

function TryNextTag() {
  return (
    <span className="rounded-full bg-primary-tint px-2 py-0.5 font-sans text-xs font-bold text-primary-strong">
      Try this next
    </span>
  );
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function HowMeasured({ area }: { area: AreaKey }) {
  const info = AREA_INFO[area];
  const lesson = info.lessonId && area !== "result" ? getLesson("quick-start", info.lessonId) : undefined;
  return (
    <details className="group mt-1">
      <summary className="inline-flex min-h-12 cursor-pointer list-none items-center gap-1.5 rounded-control text-sm font-bold text-primary hover:text-primary-strong [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">
          ›
        </span>
        How this is measured
      </summary>
      <div className="mb-1 text-base text-ink-muted">
        <p>{info.measures}</p>
        {lesson && (
          <p className="mt-2">
            <Link
              href={`/lessons/quick-start/${lesson.id}`}
              className="inline-flex min-h-12 items-center rounded-control font-bold text-primary underline underline-offset-4 hover:text-primary-strong"
            >
              Lesson: {lesson.title}
            </Link>
          </p>
        )}
      </div>
    </details>
  );
}

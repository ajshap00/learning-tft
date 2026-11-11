import Link from "next/link";
import { MarkedScore, MarkerGrade, reviseLinkClass } from "@/components/paper/MarkerGrade";
import { Sheet } from "@/components/paper/Sheet";
import { Squiggle } from "@/components/paper/Squiggle";
import { StarIcon } from "@/components/lesson/icons";
import { LOBBY_SIZE } from "@/config/rating";
import { LETTER_LABELS } from "@/content/grading";
import { ordinal } from "@/lib/format";
import { getLesson } from "@/lib/lessons";
import type { AreaTileData } from "@/lib/matches/area-tiles";
import type { GameDetail } from "@/lib/matches/detail-view";
import { isLetterCapped, missingAreaCount } from "@/lib/rating/grade";

type Grade = NonNullable<GameDetail["grade"]>;

/**
 * One game's coaching grade as a marked test paper: the overall grade circled
 * in red at the top, one numbered question per subject with what the game
 * showed and a red-marker grade, and the teacher's comments in the margin
 * (what went well, one thing to try, the lesson). Private to the player.
 */
export function TestPaper({
  grade,
  tiles,
  student,
  queueLabel,
  placement,
}: {
  grade: Grade;
  tiles: AreaTileData[];
  student: string;
  queueLabel: string;
  /** Where the player finished, 1 to 8. Shown beside the grade, never inside it. */
  placement: number;
}) {
  const { summary } = grade;
  const missing = missingAreaCount(grade.areas);
  const capped = isLetterCapped(grade);
  const lesson = summary.lessonId ? getLesson("quick-start", summary.lessonId) : undefined;

  return (
    <Sheet tilt="right" aria-labelledby="grade-heading">
      <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4 px-5 pt-7 sm:px-10 sm:pt-9">
        <div className="min-w-0">
          <p className="font-hand text-xl text-card-muted">{queueLabel} game</p>
          <h2 id="grade-heading" className="font-hand text-5xl font-normal tracking-wide text-card-ink uppercase sm:text-6xl">
            Test results
            <span className="sr-only">
              : coaching grade {grade.letter}, {LETTER_LABELS[grade.letter]}, {Math.floor(grade.overall)} of 100
            </span>
          </h2>
          <Squiggle className="mt-1 w-56 text-card-ink sm:w-72" />
          <p className="mt-3 font-hand text-xl">
            <span className="text-card-muted">Name: </span>
            <span className="break-all">{student}</span>
          </p>
          <p className="mt-1 max-w-md font-hand text-xl leading-snug">
            <span className="text-card-muted">Place: </span>
            {ordinal(placement)} of {LOBBY_SIZE}.{" "}
            <span className="text-card-muted">
              A low place doesn&apos;t lower this grade on its own. It marks how you played with the team you had.
            </span>
          </p>
        </div>
        <div aria-hidden="true" className="flex items-center gap-3 sm:flex-col sm:gap-0">
          <MarkerGrade letter={grade.letter} size="xl" label={false} />
          <p className="-rotate-3 font-marker text-2xl leading-tight text-pen sm:mt-1">
            {Math.floor(grade.overall)}/100
          </p>
          <p className="font-hand text-xl text-pen sm:-rotate-3">{LETTER_LABELS[grade.letter]}</p>
        </div>
      </header>

      {missing > 0 && (
        <p className="mx-5 mt-4 rounded-control border-2 border-dashed border-card-rule px-4 py-2 font-hand text-xl sm:mx-10">
          Marked on {grade.areas.length - missing} of {grade.areas.length} subjects.{" "}
          {capped
            ? `Some couldn't be judged from this game, so the grade stops at ${grade.letter}.`
            : "Some couldn't be judged from this game."}
        </p>
      )}

      <div className="mt-4 grid border-t-[2.5px] border-card-ink lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="questions-heading" className="px-5 sm:px-10">
          <h3 id="questions-heading" className="sr-only">
            The six subjects behind the grade
          </h3>
          <ol className="m-0 list-none p-0">
            {tiles.map((tile, i) => (
              <li
                key={tile.area}
                className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-2 sm:grid-cols-[2rem_minmax(0,1fr)_auto] sm:gap-x-3 border-b-2 border-dashed border-card-rule py-4 last:border-b-0"
              >
                <span aria-hidden="true" className="self-start pt-1 font-hand text-2xl text-card-muted">
                  {i + 1}.
                </span>
                <div className="min-w-0">
                  <h4 className="flex flex-wrap items-baseline gap-x-3 font-hand text-3xl font-normal tracking-wide text-card-ink uppercase">
                    {tile.name}
                    {tile.focus && (
                      <span className="-rotate-2 font-marker text-lg tracking-normal text-pen normal-case">
                        <span className="sr-only">(</span>try this next!<span className="sr-only">)</span>
                      </span>
                    )}
                  </h4>
                  <p className="mt-0.5 font-hand text-xl leading-snug">{tile.fact}</p>
                  {tile.lesson && (
                    <Link
                      href={tile.lesson.href}
                      className={reviseLinkClass(tile.letter, tile.focus)}
                    >
                      Revise: {tile.lesson.title}
                    </Link>
                  )}
                </div>
                <MarkedScore letter={tile.letter} score={tile.score} index={i} />
              </li>
            ))}
          </ol>
        </section>

        <aside
          aria-labelledby="comments-heading"
          className="order-first border-b-2 border-dashed border-card-rule px-5 py-6 sm:px-10 lg:order-none lg:border-b-0 lg:border-l-2 lg:px-7"
        >
          <h3 id="comments-heading" className="font-hand text-2xl font-normal tracking-wide text-card-ink uppercase">
            Teacher&apos;s comments
          </h3>
          <div className="mt-2 space-y-4 font-hand text-2xl leading-snug">
            <p className="-rotate-1 text-card-ink">
              <span aria-hidden="true" className="mr-1 inline-block translate-y-0.5 text-accent drop-shadow-[0_1px_0_rgb(36_26_58/0.7)]">
                <StarIcon size={22} />
              </span>
              <span className="font-marker text-xl">Well done: </span>
              {summary.praise.text}
            </p>
            {summary.nextTime && (
              <p className="rotate-[0.6deg] text-pen">{summary.nextTime.text}</p>
            )}
          </div>
          {lesson && (
            <div className="mt-6">
              <Link
                href={`/lessons/quick-start/${lesson.id}`}
                className="flex min-h-14 items-center justify-center rounded-control bg-card-ink px-5 py-3 text-center text-lg leading-tight font-bold text-card no-underline transition-colors hover:bg-pen"
              >
                Open the lesson: {lesson.title}
              </Link>
            </div>
          )}
          <p className="mt-5 font-hand text-lg text-card-muted">Private to you. It looks only at how the game ended.</p>
        </aside>
      </div>
    </Sheet>
  );
}

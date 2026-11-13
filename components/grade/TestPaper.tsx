import Link from "next/link";
import { StarIcon } from "@/components/lesson/icons";
import { paperLinkClass, TEACHER_HAND } from "@/components/paper/links";
import { SubjectSheet, type SheetSubject } from "@/components/paper/SubjectSheet";
import { LOBBY_SIZE } from "@/config/rating";
import { ordinal } from "@/lib/format";
import { getLesson } from "@/lib/lessons";
import type { AreaTileData } from "@/lib/matches/area-tiles";
import type { GameDetail } from "@/lib/matches/detail-view";
import { isLetterCapped, missingAreaCount } from "@/lib/rating/grade";

type Grade = NonNullable<GameDetail["grade"]>;

/**
 * One game's coaching grade as a marked test: the same paper sheet as the
 * report card, for a single game. The overall grade is circled in the corner,
 * the six subjects each carry their grade, and the teacher's note says what
 * went well and one thing to try. Unfolded, each subject shows what the game
 * showed, what the subject measures and its lesson. Private to the player.
 */
export function TestPaper({
  grade,
  tiles,
  student,
  queueLabel,
  placement,
  className = "mx-auto max-w-3xl",
}: {
  grade: Grade;
  tiles: AreaTileData[];
  student: string;
  queueLabel: string;
  /** Where the player finished, 1 to 8. Shown beside the grade. */
  placement: number;
  className?: string;
}) {
  const { summary } = grade;
  const missing = missingAreaCount(grade.areas);
  const capped = isLetterCapped(grade);
  const lesson = summary.lessonId ? getLesson("quick-start", summary.lessonId) : undefined;

  const subjects: SheetSubject[] = tiles.map((tile) => ({
    key: tile.area,
    name: tile.name,
    letter: tile.letter,
    score: tile.score,
    focus: tile.focus,
    action: tile.lesson ? { label: "Lesson", srLabel: `Revise ${tile.name}: ${tile.lesson.title}`, href: tile.lesson.href } : undefined,
    detail: (
      <>
        <p className="font-bold">{tile.fact}</p>
        <p className="mt-1 text-ink-muted">{tile.measures}</p>
        {tile.lesson && (
          <Link
            href={tile.lesson.href}
            className={paperLinkClass(tile.focus || tile.letter === null || tile.letter === "B" || tile.letter === "C" || tile.letter === "D")}
          >
            Revise: {tile.lesson.title}
          </Link>
        )}
      </>
    ),
  }));

  return (
    <SubjectSheet
      className={className}
      headingId="grade-heading"
      title="Test results"
      kicker={`${queueLabel} game · private to you`}
      meta={<span className="font-bold break-all text-ink">{student}</span>}
      overall={{ letter: grade.letter, score: grade.overall }}
      notice={
        missing > 0 ? (
          <>
            <strong className="font-bold">
              Marked on {grade.areas.length - missing} of {grade.areas.length} subjects.
            </strong>{" "}
            {capped
              ? `Some couldn't be judged from this game, so the grade stops at ${grade.letter}.`
              : "Some couldn't be judged from this game."}
          </>
        ) : undefined
      }
      subjects={subjects}
      openLabel="See how it was marked"
      closeLabel="Fold the test"
      teacher={
        <>
          <p className={`${TEACHER_HAND} mt-1 text-ink`}>
            <span aria-hidden="true" className="mr-1.5 inline-grid translate-y-0.5 place-items-center">
              <StarIcon size={25} className="col-start-1 row-start-1 text-sunken" />
              <StarIcon size={20} className="col-start-1 row-start-1 text-accent" />
            </span>
            {summary.praise.text}
          </p>
          {summary.nextTime && <p className={`${TEACHER_HAND} mt-1 text-marker`}>{summary.nextTime.text}</p>}
          {lesson && (
            <Link href={`/lessons/quick-start/${lesson.id}`} className={paperLinkClass(true)}>
              Open the lesson: {lesson.title}
            </Link>
          )}
        </>
      }
      footLine={
        <>
          Place: {ordinal(placement)} of {LOBBY_SIZE}. A low place doesn&apos;t lower this grade on its own. It marks how
          you played with the team you had, from how the game ended.
        </>
      }
    />
  );
}

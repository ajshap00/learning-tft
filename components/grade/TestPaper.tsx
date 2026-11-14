import Link from "next/link";
import { StarIcon } from "@/components/lesson/icons";
import { paperLinkClass, SHEET_LABEL, TEACHER_HAND } from "@/components/paper/links";
import { SubjectSheet, type SheetSubject } from "@/components/paper/SubjectSheet";
import { LOBBY_SIZE } from "@/config/rating";
import { ordinal } from "@/lib/format";
import { lessonLink } from "@/lib/lessons";
import type { AreaTileData } from "@/lib/matches/area-tiles";
import type { GameDetail } from "@/lib/matches/detail-view";
import { isLetterCapped, missingAreaCount } from "@/lib/rating/grade";

type Grade = NonNullable<GameDetail["grade"]>;

/**
 * One game's coaching grade as a marked test: the same paper sheet as the
 * report card, for a single game. The overall grade is circled in the corner,
 * the six subjects each carry their grade and one line from this game's
 * numbers, team notes and the lobby line sit under them (display only), and
 * the teacher's note says what went well and one thing to try. Unfolded, each
 * subject adds what it measures and its lesson. Private to the player.
 */
export function TestPaper({
  grade,
  tiles,
  student,
  queueLabel,
  placement,
  reportHref,
  className = "mx-auto max-w-3xl",
}: {
  grade: Grade;
  tiles: AreaTileData[];
  student: string;
  queueLabel: string;
  /** Where the player finished, 1 to 8. Shown beside the grade. */
  placement: number;
  /** Where the player's report card is, when they have one (it needs a few graded games); otherwise the link goes to their profile. */
  reportHref?: string;
  className?: string;
}) {
  const { summary } = grade;
  const missing = missingAreaCount(grade.areas);
  const capped = isLetterCapped(grade);
  const lesson = summary.lessonId ? lessonLink(summary.lessonId) : undefined;
  const graded = tiles.filter((t) => t.letter !== null);
  // "Strongest" only when there is a real comparison: two or more graded subjects and one clearly on top.
  const top = graded.length > 1 ? [...graded].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)) : [];
  const strongest = top.length > 1 && (top[0].score ?? 0) > (top[1].score ?? 0) && !top[0].focus ? top[0].area : null;

  const subjects: SheetSubject[] = tiles.map((tile) => ({
    key: tile.area,
    name: tile.name,
    letter: tile.letter,
    score: tile.score,
    focus: tile.focus,
    strongest: tile.area === strongest,
    action: tile.lesson ? { label: "Lesson", srLabel: `Revise ${tile.name}: ${tile.lesson.title}`, href: tile.lesson.href } : undefined,
    line: tile.fact,
    detail: (
      <>
        <p className="text-ink-muted">{tile.measures}</p>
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
      extra={
        (summary.teamNotes?.length ?? 0) > 0 || summary.lobby ? (
          <GameNotes notes={summary.teamNotes ?? []} lobby={summary.lobby ?? null} />
        ) : undefined
      }
      subjectsLabel="Subjects · from this game"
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
          {/* The fix is a few sentences with a number: printed for reading, in the marker's colour. The hand stays for the short praise. */}
          {summary.nextTime && <p className="mt-2 text-base leading-snug font-semibold text-marker">{summary.nextTime.text}</p>}
          {lesson && (
            <Link href={lesson.href} className={paperLinkClass(true)}>
              Open the lesson: {lesson.title}
            </Link>
          )}
        </>
      }
      nav={
        <Link href={reportHref ?? "/matches"} className={paperLinkClass(false)}>
          {reportHref ? "Your report card" : "Your profile"}
        </Link>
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

/** Team notes and the lobby line: display only, never part of the grade. */
function GameNotes({ notes, lobby }: { notes: string[]; lobby: string | null }) {
  return (
    <div className="text-sm leading-snug">
      {notes.length > 0 && (
        <>
          <h3 className={SHEET_LABEL}>Team notes</h3>
          <ul className="mt-1.5 mb-0 list-disc space-y-1 pl-5 marker:text-ink-muted">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </>
      )}
      {lobby && (
        <>
          <h3 className={`${SHEET_LABEL} ${notes.length > 0 ? "mt-3" : ""}`}>This lobby</h3>
          <p className="mt-1.5 text-ink">{lobby}</p>
        </>
      )}
      <p className="mt-2 text-xs text-ink-muted">Notes only: they don&apos;t change the grade.</p>
    </div>
  );
}

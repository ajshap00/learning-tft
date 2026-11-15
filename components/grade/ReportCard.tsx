import Link from "next/link";
import { paperLinkClass, TEACHER_HAND } from "@/components/paper/links";
import { Button } from "@/components/ui/Button";
import { SubjectSheet, type SheetSubject } from "@/components/paper/SubjectSheet";
import { AREA_INFO, REPORT_COMMENTS, REPORT_TIPS } from "@/content/grading";
import { lessonLink } from "@/lib/lessons";
import { LESSONS_HREF } from "@/lib/lessons/types";
import type { PlayerProfile } from "@/lib/matches/profile";
import type { SubjectDetail } from "@/lib/matches/subject-report";
import { AREA_KEYS, type AreaKey, type GradeLetter } from "@/lib/rating/types";

const LETTER_ORDER: GradeLetter[] = ["S", "A", "B", "C", "D"];

/** Which teacher's comment a letter earns. */
function band(letter: GradeLetter): "strong" | "steady" | "practice" {
  if (letter === "S" || letter === "A") return "strong";
  if (letter === "B") return "steady";
  return "practice";
}

/** "S in 6 games, A in 8, D in 1": only the letters that happened. */
function tally(letters: SubjectDetail["letters"]): string {
  const parts = LETTER_ORDER.filter((l) => letters[l] > 0).map((l, i) =>
    i === 0 ? `${l} in ${letters[l]} ${letters[l] === 1 ? "game" : "games"}` : `${l} in ${letters[l]}`,
  );
  return parts.join(", ");
}

function trendLine(trend: NonNullable<SubjectDetail["trend"]>): string {
  const numbers = `${Math.floor(trend.recent)} in your last ${trend.recentGames} games, ${Math.floor(trend.earlier)} before that`;
  if (trend.direction === "up") return `Getting better: ${numbers}.`;
  if (trend.direction === "down") return `Lower lately: ${numbers}.`;
  return `Steady: ${numbers}.`;
}

/**
 * The player's report card: the shared school sheet, with the six subjects (each matching a lesson) averaged over the
 * last graded games. Unfolded, each subject gets a full write-up: the
 * teacher's comment, sentences from the real numbers in those games, how the
 * grades were spread, whether it is getting better, one thing to practise and
 * the lesson. Private to the player; it never compares them with anyone else.
 */
export function ReportCard({ profile, student }: { profile: PlayerProfile; student: string }) {
  const graded = AREA_KEYS.filter((key) => profile.areas[key].average !== null);
  const byScore = [...graded].sort((a, b) => (profile.areas[b].average ?? 0) - (profile.areas[a].average ?? 0));
  const best: AreaKey | undefined = byScore[0];
  const focus: AreaKey | undefined = byScore.length > 1 ? byScore[byScore.length - 1] : undefined;
  const apart = best !== undefined && focus !== undefined && (profile.areas[best].average ?? 0) > (profile.areas[focus].average ?? 0);
  const focusLesson = focus && AREA_INFO[focus].lessonId ? lessonLink(AREA_INFO[focus].lessonId!) : undefined;

  const subjects: SheetSubject[] = AREA_KEYS.map((key) => {
    const area = profile.areas[key];
    const info = AREA_INFO[key];
    const lesson = info.lessonId ? lessonLink(info.lessonId) : undefined;
    const detail = area.detail;
    return {
      key,
      name: info.name,
      letter: area.letter,
      score: area.average,
      focus: key === focus,
      // Only with a real gap: two equal averages are neither strongest nor weakest.
      strongest: apart && key === best,
      action: lesson
        ? { label: "Lesson", srLabel: `Revise ${info.name}: ${lesson.title}`, href: lesson.href }
        : undefined,
      detail: (
        <>
          {area.letter ? (
            <p className="font-bold">{REPORT_COMMENTS[key][band(area.letter)]}</p>
          ) : (
            <p className="text-ink-muted">No game has had enough data to grade this yet. {info.measures}</p>
          )}
          {detail && (
            <>
              <ul className="mt-2 list-disc space-y-1 pl-5 marker:text-ink-muted">
                {detail.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
              <p className="mt-2 text-ink-muted">
                {detail.trend ? `${trendLine(detail.trend)} ` : ""}
                Grades: {tally(detail.letters)}. Best game {Math.floor(detail.best)}, lowest {Math.floor(detail.lowest)}.
              </p>
            </>
          )}
          <p className="mt-2">
            <strong className="font-bold">To practice: </strong>
            {REPORT_TIPS[key]}
          </p>
          {lesson && (
            <Link href={lesson.href} className={paperLinkClass(key === focus || band(area.letter ?? "D") !== "strong")}>
              Revise: {lesson.title}
            </Link>
          )}
        </>
      ),
    };
  });

  return (
    <SubjectSheet
      headingId="report-heading"
      signature={false}
      title="Coaching report card"
      kicker={`Your last ${profile.games} games · private to you`}
      meta={<span className="font-bold break-all text-ink">{student}</span>}
      subjects={subjects}
      subjectsLabel={`Subjects · averaged over ${profile.games} games`}
      openLabel="Read the full report"
      closeLabel="Fold the report"
      teacher={
        <>
          {apart && best && <p className={`${TEACHER_HAND} mt-1 text-ink`}>Best subject: {AREA_INFO[best].name}.</p>}
          <p className={`${TEACHER_HAND} mt-1 text-marker`}>
            {focus ? `This term, work on ${AREA_INFO[focus].name.toLowerCase()}.` : "Keep playing to fill in your report."}
          </p>
          {focusLesson && (
            // The Your games tab's one main button: the lesson for the subject to work on.
            <div className="mt-3">
              <Button href={focusLesson.href} variant="advance" fullWidth className="sm:w-auto">
                Open the lesson: {focusLesson.title}
              </Button>
            </div>
          )}
        </>
      }
      nav={
        <>
          <Link href={LESSONS_HREF} className={paperLinkClass(false)}>
            All lessons
          </Link>
          <Link href="#games-heading" className={paperLinkClass(false)}>
            Open a game&apos;s test results
          </Link>
        </>
      }
      footLine={
        <>
          <span className="sr-only">Attendance: </span>
          {profile.games} games marked
          {profile.variety.games > 0 && ` · built around ${profile.variety.mainUnits} different units`}
        </>
      }
    />
  );
}

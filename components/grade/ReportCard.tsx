import Link from "next/link";
import { MarkedScore, reviseLinkClass } from "@/components/paper/MarkerGrade";
import { Sheet } from "@/components/paper/Sheet";
import { Squiggle } from "@/components/paper/Squiggle";
import { AREA_INFO, REPORT_COMMENTS } from "@/content/grading";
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
 * The player's report card: a handwritten sheet sliding out of its envelope.
 * One line per subject (each matching a lesson) with a red-marker grade, the
 * teacher's comment and a lesson to revise, then attendance, a teacher's note
 * and a signature line. Averages of the last graded games. Private to the
 * player; it never compares them with anyone else.
 */
export function ReportCard({ profile, student }: { profile: PlayerProfile; student: string }) {
  const graded = AREA_KEYS.filter((key) => profile.areas[key].average !== null);
  const byScore = [...graded].sort((a, b) => (profile.areas[b].average ?? 0) - (profile.areas[a].average ?? 0));
  const best: AreaKey | undefined = byScore[0];
  const focus: AreaKey | undefined = byScore.length > 1 ? byScore[byScore.length - 1] : undefined;
  const focusLesson = focus && AREA_INFO[focus].lessonId ? getLesson("quick-start", AREA_INFO[focus].lessonId!) : undefined;
  const topFours = Math.round((profile.top4Rate / 100) * profile.games);

  return (
    <Sheet envelope aria-labelledby="report-heading" className="mx-auto max-w-4xl">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 px-5 pt-7 sm:px-10 sm:pt-9">
        <div>
          <h2 id="report-heading" className="font-hand text-5xl font-normal tracking-wide text-card-ink uppercase sm:text-6xl">
            Report card
          </h2>
          <Squiggle className="mt-1 w-56 text-card-ink sm:w-72" />
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 font-hand text-xl leading-snug">
          <dt className="text-card-muted">Student:</dt>
          <dd className="break-all">{student}</dd>
          <dt className="text-card-muted">Term:</dt>
          <dd>last {profile.games} games</dd>
        </dl>
      </header>

      <ul className="m-0 mt-4 list-none px-5 sm:px-10">
        {AREA_KEYS.map((key, i) => {
          const area = profile.areas[key];
          const info = AREA_INFO[key];
          const lesson = info.lessonId ? getLesson("quick-start", info.lessonId) : undefined;
          return (
            <li
              key={key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b-2 border-dashed border-card-rule py-4 last:border-b-0"
            >
              <div className="min-w-0">
                <h3 className="font-hand text-3xl font-normal tracking-wide text-card-ink uppercase">{info.name}</h3>
                <p className="mt-0.5 font-hand text-xl leading-snug text-card-muted">
                  {area.letter ? REPORT_COMMENTS[key][band(area.letter)] : "Not enough data yet."}
                </p>
                {lesson && (
                  <Link
                    href={`/lessons/quick-start/${lesson.id}`}
                    className={reviseLinkClass(area.letter, key === focus)}
                  >
                    Revise: {lesson.title}
                  </Link>
                )}
              </div>
              <MarkedScore letter={area.letter} score={area.average} index={i} />
            </li>
          );
        })}
      </ul>

      <footer className="mt-2 grid gap-6 border-t-[2.5px] border-card-ink px-5 py-6 sm:px-10 md:grid-cols-2">
        <div>
          <h3 className="font-hand text-2xl font-normal tracking-wide text-card-ink uppercase">Attendance</h3>
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 font-hand text-xl leading-snug">
            <dt className="text-card-muted">Games played</dt>
            <dd className="tabular">{profile.games}</dd>
            <dt className="text-card-muted">Average place</dt>
            <dd className="tabular">{profile.averagePlacement}</dd>
            <dt className="text-card-muted">Top-4 finishes</dt>
            <dd className="tabular">
              {topFours} of {profile.games}
            </dd>
            {profile.variety.games > 0 && (
              <>
                <dt className="text-card-muted">Different main units</dt>
                <dd className="tabular">{profile.variety.mainUnits}</dd>
              </>
            )}
          </dl>
        </div>
        <div>
          <h3 className="font-hand text-2xl font-normal tracking-wide text-card-ink uppercase">Teacher&apos;s note</h3>
          <p className="mt-1 -rotate-1 font-hand text-2xl leading-snug text-pen">
            {best ? `Best subject: ${AREA_INFO[best].name}! ` : ""}
            {focus ? `This term, work on ${AREA_INFO[focus].name.toLowerCase()}.` : "Keep playing to fill in your report."}
          </p>
          {focusLesson && (
            <Link
              href={`/lessons/quick-start/${focusLesson.id}`}
              className="mt-1 inline-flex min-h-12 items-center font-hand text-xl text-pen underline decoration-2 hover:text-card-ink"
            >
              Open the lesson: {focusLesson.title}
            </Link>
          )}
        </div>
        <p aria-hidden="true" className="flex items-end gap-3 font-hand text-lg text-card-muted uppercase md:col-span-2">
          Parent&apos;s signature:
          <span className="mb-1.5 h-0.5 flex-1 bg-card-muted/60" />
        </p>
      </footer>
    </Sheet>
  );
}

import Link from "next/link";
import { StarIcon } from "@/components/lesson/icons";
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

/** A grade written in red pen and circled, as a teacher would. S also gets a gold star. */
function PenGrade({ letter }: { letter: GradeLetter | null }) {
  if (!letter) {
    return <span className="font-display text-2xl text-card-muted">–</span>;
  }
  return (
    <span className="relative inline-flex">
      <span
        aria-hidden="true"
        className="flex size-12 -rotate-6 items-center justify-center rounded-full border-[2.5px] border-pen font-display text-2xl text-pen"
      >
        {letter}
      </span>
      {letter === "S" && (
        <span aria-hidden="true" className="absolute -top-2 -right-3 rotate-12 text-accent drop-shadow-[0_1px_0_rgb(36_26_58/0.6)]">
          <StarIcon size={24} />
        </span>
      )}
      <span className="sr-only">
        {letter}, {LETTER_LABELS[letter]}
      </span>
    </span>
  );
}

/**
 * The player's report card: one row per subject (each matching a lesson),
 * graded in red pen with a teacher's comment and a lesson to revise, then
 * attendance and a teacher's note. Averages of the last graded games.
 * Private to the player; it never compares them with anyone else.
 */
export function ReportCard({ profile, student }: { profile: PlayerProfile; student: string }) {
  const graded = AREA_KEYS.filter((key) => profile.areas[key].average !== null);
  const byScore = [...graded].sort((a, b) => (profile.areas[b].average ?? 0) - (profile.areas[a].average ?? 0));
  const best: AreaKey | undefined = byScore[0];
  const focus: AreaKey | undefined = byScore.length > 1 ? byScore[byScore.length - 1] : undefined;
  const focusLesson = focus && AREA_INFO[focus].lessonId ? getLesson("quick-start", AREA_INFO[focus].lessonId!) : undefined;
  const topFours = Math.round((profile.top4Rate / 100) * profile.games);

  return (
    <section
      aria-labelledby="report-heading"
      className="overflow-hidden rounded-card bg-card text-card-ink shadow-lift [&_a]:text-pen"
    >
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b-2 border-card-ink px-5 pt-6 pb-4 sm:px-8">
        <div>
          <h2 id="report-heading" className="font-display text-3xl font-normal tracking-wide text-card-ink sm:text-4xl">
            Report card
          </h2>
          <p className="mt-1 text-sm text-card-muted">Learning TFT · private to you</p>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
          <dt className="text-card-muted">Student</dt>
          <dd className="font-bold">{student}</dd>
          <dt className="text-card-muted">Term</dt>
          <dd className="font-bold">Your last {profile.games} graded games</dd>
        </dl>
      </header>

      <div className="px-5 sm:px-8">
        <div
          aria-hidden="true"
          className="hidden grid-cols-[minmax(0,11rem)_4.5rem_3.5rem_minmax(0,1fr)] gap-4 border-b border-card-rule py-2 text-xs font-bold text-card-muted md:grid"
        >
          <span>Subject</span>
          <span>Grade</span>
          <span>Score</span>
          <span>Teacher&apos;s comment</span>
        </div>
        <ul className="m-0 list-none p-0">
          {AREA_KEYS.map((key) => {
            const area = profile.areas[key];
            const info = AREA_INFO[key];
            const lesson = info.lessonId ? getLesson("quick-start", info.lessonId) : undefined;
            return (
              <li
                key={key}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-card-rule py-4 last:border-b-0 md:grid-cols-[minmax(0,11rem)_4.5rem_3.5rem_minmax(0,1fr)]"
              >
                <div className="min-w-0">
                  <p className="text-lg font-extrabold">{info.name}</p>
                  {lesson && (
                    <Link href={`/lessons/quick-start/${lesson.id}`} className="text-sm font-bold underline hover:text-card-ink">
                      Revise: {lesson.title}
                    </Link>
                  )}
                </div>
                <div className="justify-self-end md:justify-self-start">
                  <PenGrade letter={area.letter} />
                </div>
                <p className="hidden font-display text-lg tabular md:block">
                  {area.average === null ? "–" : Math.floor(area.average)}
                  <span className="sr-only"> of 100</span>
                </p>
                <p className="col-span-2 text-base text-card-ink md:col-span-1">
                  {area.letter ? REPORT_COMMENTS[key][band(area.letter)] : "Not enough data yet."}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      <footer className="grid gap-6 border-t-2 border-card-ink bg-card-rule/40 px-5 py-5 sm:px-8 md:grid-cols-2">
        <div>
          <h3 className="text-base font-extrabold text-card-ink">Attendance</h3>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-base">
            <dt className="text-card-muted">Games played</dt>
            <dd className="font-bold tabular">{profile.games}</dd>
            <dt className="text-card-muted">Average place</dt>
            <dd className="font-bold tabular">{profile.averagePlacement}</dd>
            <dt className="text-card-muted">Top-4 finishes</dt>
            <dd className="font-bold tabular">
              {topFours} of {profile.games}
            </dd>
            {profile.variety.games > 0 && (
              <>
                <dt className="text-card-muted">Main units tried</dt>
                <dd className="font-bold tabular">{profile.variety.mainUnits}</dd>
              </>
            )}
          </dl>
        </div>
        <div>
          <h3 className="text-base font-extrabold text-card-ink">Teacher&apos;s note</h3>
          <p className="mt-2 text-base italic">
            {best ? `Strongest subject: ${AREA_INFO[best].name}. ` : ""}
            {focus ? `This term, work on ${AREA_INFO[focus].name.toLowerCase()}.` : "Keep playing to fill in your report."}
          </p>
          {focusLesson && (
            <p className="mt-2">
              <Link href={`/lessons/quick-start/${focusLesson.id}`} className="font-bold underline hover:text-card-ink">
                Open the lesson: {focusLesson.title}
              </Link>
            </p>
          )}
        </div>
      </footer>
    </section>
  );
}

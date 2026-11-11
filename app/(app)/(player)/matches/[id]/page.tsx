import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaBoard } from "@/components/grade/AreaBoard";
import { GradeTile } from "@/components/grade/GradeTile";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, PlusIcon } from "@/components/lesson/icons";
import { FinalBoard } from "@/components/matches/FinalBoard";
import { LocalTime } from "@/components/matches/LocalTime";
import { Marquee } from "@/components/stage/Marquee";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { StatusNotice } from "@/components/ui/StatusNotice";
import { LOBBY_SIZE } from "@/config/rating";
import { GRADE_LIMITS, LETTER_LABELS } from "@/content/grading";
import { getPrisma } from "@/lib/db/prisma";
import { ordinal } from "@/lib/format";
import { getLesson } from "@/lib/lessons";
import { toAreaTiles } from "@/lib/matches/area-tiles";
import { getPlayerGameDetail } from "@/lib/matches/detail";
import type { GameDetail } from "@/lib/matches/detail-view";
import { getCurrentPlayer } from "@/lib/player/session";
import { isLetterCapped, missingAreaCount } from "@/lib/rating/grade";

export const metadata: Metadata = { title: "Game details · Learning TFT" };

/**
 * Match detail: one of the player's games. Scoreboard strip, then the grade
 * sign and summary beside the game's board of six subject tiles, then the final
 * team as a lineup of cards. Reads the guest cookie, the database and the
 * route's ID, so the content streams in inside Suspense (Cache Components rule).
 */
export default function MatchDetailPage({ params }: PageProps<"/matches/[id]">) {
  return (
    <Container className="pt-4 pb-14 sm:pt-6 sm:pb-20">
      <Link
        href="/matches"
        className="inline-flex min-h-12 items-center gap-2 rounded-control px-1 font-bold text-ink-muted no-underline hover:text-ink"
      >
        <ArrowLeftIcon size={20} />
        Your games
      </Link>
      <Suspense fallback={<DetailSkeleton />}>
        <DetailContent params={params} />
      </Suspense>
    </Container>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden="true" className="mt-3">
      <div className="h-24 rounded-card bg-surface/60" />
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="h-96 rounded-card bg-surface/60" />
        <div className="h-96 rounded-card bg-surface/60" />
      </div>
      <p className="sr-only">Loading this game…</p>
    </div>
  );
}

async function DetailContent({ params }: { params: PageProps<"/matches/[id]">["params"] }) {
  const { id } = await params;
  const player = await getCurrentPlayer();
  if (!player?.riotAccount) {
    return (
      <Card padding="lg" className="mx-auto mt-6 max-w-2xl text-center">
        <h1 className="text-3xl">Link your Riot ID first</h1>
        <p className="mx-auto mt-3 max-w-md text-base text-ink-muted">
          Your games and their coaching grades show up once your Riot ID is linked.
        </p>
        <div className="mt-6">
          <Button href="/link" size="lg" fullWidth className="sm:w-auto">
            Link your Riot ID
          </Button>
        </div>
      </Card>
    );
  }

  const game = await getPlayerGameDetail(getPrisma(), player.userId, decodeURIComponent(id));
  if (!game) notFound();

  return (
    <article aria-labelledby="game-title">
      <Scoreboard game={game} />

      {game.grade ? (
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
          <GradePanel grade={game.grade} />
          <section aria-labelledby="board-heading">
            <h2 id="board-heading" className="sr-only">
              The six subjects behind the grade
            </h2>
            <AreaBoard tiles={toAreaTiles(game.grade.areas, game.grade.summary.nextTime?.area ?? null)} />
          </section>
        </div>
      ) : (
        <StatusNotice tone="info" className="mt-6">
          This game has no coaching grade, because the game data for its set isn&apos;t
          downloaded. Its final team is below, and your other games are on the games list.
        </StatusNotice>
      )}

      <section aria-labelledby="team-heading" className="mt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 id="team-heading" className="text-3xl sm:text-4xl">
            Your final team
          </h2>
          <p className="text-base text-ink-muted">
            {game.units.length === 1
              ? `1 unit at level ${game.level}`
              : `${game.units.length} units at level ${game.level}, strongest first`}
          </p>
        </div>
        {game.activeTraits.length > 0 && (
          <ul aria-label="Traits switched on" className="mt-4 flex list-none flex-wrap gap-2 p-0">
            {game.activeTraits.map((t) => (
              <li key={t.id} className="rounded-full bg-surface px-3 py-1 text-sm font-bold">
                {t.name}{" "}
                <span className="font-normal text-ink-muted">
                  {t.numUnits} {t.numUnits === 1 ? "unit" : "units"}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5">
          {game.units.length > 0 ? (
            <FinalBoard units={game.units} />
          ) : (
            <p className="text-base">No units were on the board at the end.</p>
          )}
        </div>
      </section>

      <details className="group mt-10 rounded-card bg-sunken">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-5 py-3 text-lg font-extrabold sm:px-7 [&::-webkit-details-marker]:hidden">
          What this grade can&apos;t see
          <span aria-hidden="true" className="text-accent transition-transform group-open:rotate-45">
            <PlusIcon size={20} />
          </span>
        </summary>
        <ul className="m-0 max-w-prose list-disc space-y-2 px-5 pb-6 pl-10 text-base marker:text-ink-muted sm:px-7 sm:pl-12">
          {GRADE_LIMITS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
        <Button href="/matches" variant="secondary" size="lg" fullWidth className="sm:w-auto">
          Back to your games
        </Button>
        <p className="text-base text-ink-muted">
          Every game you finish is practice. Play another, then check for new games.
        </p>
      </div>
    </article>
  );
}

/** Placement as the big number, then the game's facts. */
function Scoreboard({ game }: { game: GameDetail }) {
  const topFour = game.placement <= 4;
  return (
    <header className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-card bg-surface px-5 py-4 shadow-card sm:px-7">
      <h1 id="game-title" className="flex items-baseline gap-3">
        <span className={`font-display text-5xl leading-none sm:text-6xl ${topFour ? "text-accent" : "text-ink"}`}>
          {ordinal(game.placement)}
        </span>
        <span className="text-xl font-extrabold text-ink-muted">place of {LOBBY_SIZE}</span>
      </h1>
      {topFour && (
        <span className="rounded-full bg-correct-tint px-3 py-1 text-sm font-bold text-correct">Top 4</span>
      )}
      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-base lg:ml-auto">
        <div className="flex gap-1.5">
          <dt className="text-ink-muted">Mode</dt>
          <dd className="font-bold">{game.queueLabel}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-ink-muted">Played</dt>
          <dd className="font-bold">
            <LocalTime iso={game.playedAt} />
          </dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-ink-muted">Level</dt>
          <dd className="font-bold tabular">{game.level}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-ink-muted">Ended</dt>
          <dd className="font-bold tabular">{game.lastStage}</dd>
        </div>
      </dl>
    </header>
  );
}

/** The grade sign, then what went well, one thing to try, and the lesson. */
function GradePanel({ grade }: { grade: NonNullable<GameDetail["grade"]> }) {
  const { summary } = grade;
  const missing = missingAreaCount(grade.areas);
  const capped = isLetterCapped(grade);
  const lesson = summary.lessonId ? getLesson("quick-start", summary.lessonId) : undefined;

  return (
    <section aria-labelledby="grade-heading">
      <Marquee>
        <div className="flex items-center gap-5">
          <GradeTile letter={grade.letter} size="lg" decorative className="animate-pop [animation-delay:250ms]" />
          <div>
            <h2 id="grade-heading" className="text-3xl sm:text-4xl">
              {grade.letter}, {LETTER_LABELS[grade.letter]}
            </h2>
            <p className="mt-1 text-lg text-ink-muted">
              Coaching grade · <span className="font-display text-ink tabular">{grade.overall}</span> of 100
            </p>
          </div>
        </div>
        {missing > 0 && (
          <p className="mt-4 rounded-control bg-sunken px-4 py-3 text-base">
            <strong className="font-bold">
              Based on {grade.areas.length - missing} of {grade.areas.length} subjects.
            </strong>{" "}
            {capped
              ? `Some couldn't be judged from this game, so the grade stops at ${grade.letter}.`
              : "Some couldn't be judged from this game."}
          </p>
        )}
        <p className="mt-4 text-sm text-ink-muted">Private to you. It looks only at how the game ended.</p>
      </Marquee>

      <div className="mt-4 space-y-4 rounded-card bg-surface p-5 shadow-card sm:p-6">
        <div className="flex gap-3">
          <span aria-hidden="true" className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-correct-tint text-correct">
            <CheckIcon size={18} />
          </span>
          <div>
            <h3 className="text-lg">What went well</h3>
            <p className="mt-1 text-base">{summary.praise.text}</p>
          </div>
        </div>
        {summary.nextTime && (
          <div className="flex gap-3">
            <span aria-hidden="true" className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-tint text-primary">
              <ArrowRightIcon size={18} />
            </span>
            <div>
              <h3 className="text-lg">One thing to try</h3>
              <p className="mt-1 text-base">{summary.nextTime.text}</p>
            </div>
          </div>
        )}
        {lesson && (
          <Button href={`/lessons/quick-start/${lesson.id}`} size="lg" fullWidth>
            Open the lesson: {lesson.title}
          </Button>
        )}
      </div>
    </section>
  );
}

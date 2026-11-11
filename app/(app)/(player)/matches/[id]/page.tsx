import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaList } from "@/components/grade/AreaList";
import { GradeTile } from "@/components/grade/GradeTile";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "@/components/lesson/icons";
import { FinalBoard } from "@/components/matches/FinalBoard";
import { LocalTime } from "@/components/matches/LocalTime";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { StatusNotice } from "@/components/ui/StatusNotice";
import { AREA_WEIGHTS } from "@/config/rating";
import { GRADE_LIMITS, LETTER_LABELS } from "@/content/grading";
import { getPrisma } from "@/lib/db/prisma";
import { ordinal } from "@/lib/format";
import { getLesson } from "@/lib/lessons";
import { getPlayerGameDetail } from "@/lib/matches/detail";
import { isLetterCapped, missingAreaCount } from "@/lib/rating/grade";
import type { GameDetail } from "@/lib/matches/detail-view";
import { getCurrentPlayer } from "@/lib/player/session";

export const metadata: Metadata = { title: "Game details · Learning TFT" };

/**
 * Match detail: one of the player's games with its private coaching grade,
 * the six areas behind it, a short summary with a lesson link, and the final
 * team. Reads the guest cookie, the database and the route's ID, so the
 * content streams in inside Suspense (Cache Components rule).
 */
export default function MatchDetailPage({ params }: PageProps<"/matches/[id]">) {
  return (
    <Container width="narrow" className="pt-6 pb-14 sm:pt-10 sm:pb-20">
      <Link
        href="/matches"
        className="inline-flex min-h-12 items-center gap-2 rounded-control font-bold text-primary no-underline hover:text-primary-strong hover:underline hover:underline-offset-4"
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
    <div aria-hidden="true" className="mt-4">
      <div className="h-12 w-56 rounded-control bg-sunken" />
      <div className="mt-3 h-5 w-72 rounded-full bg-sunken" />
      <div className="mt-8 h-72 rounded-card bg-sunken" />
      <div className="mt-10 h-96 rounded-card bg-sunken" />
      <p className="sr-only">Loading this game…</p>
    </div>
  );
}

async function DetailContent({ params }: { params: PageProps<"/matches/[id]">["params"] }) {
  const { id } = await params;
  const player = await getCurrentPlayer();
  if (!player?.riotAccount) {
    return (
      <Card padding="lg" className="mt-6 text-center">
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
      <GameHeading game={game} />
      {game.grade ? (
        <GradeCard grade={game.grade} />
      ) : (
        <StatusNotice tone="info" className="mt-8">
          This game has no coaching grade, because the game data for its set isn&apos;t
          downloaded. Its final team is below, and your other games are on the games list.
        </StatusNotice>
      )}

      {game.grade && (
        <section aria-labelledby="areas-heading" className="mt-12">
          <h2 id="areas-heading" className="text-3xl">
            Where the grade comes from
          </h2>
          <p className="mt-2 mb-5 max-w-prose text-base text-ink-muted">
            Each area is scored out of 100. Where you finished counts most: {AREA_WEIGHTS.result}{" "}
            of every 100 points.
          </p>
          <AreaList areas={game.grade.areas} focusArea={game.grade.summary.nextTime?.area ?? null} />
        </section>
      )}

      <section aria-labelledby="board-heading" className="mt-12">
        <h2 id="board-heading" className="text-3xl">
          Your final team
        </h2>
        <p className="mt-2 mb-5 max-w-prose text-base text-ink-muted">
          {game.units.length === 1
            ? `1 unit on the board at level ${game.level}.`
            : `${game.units.length} units on the board at level ${game.level}, strongest first.`}
          {game.activeTraits.length > 0 && (
            <>
              {" "}
              Traits switched on:{" "}
              <span className="text-ink">
                {game.activeTraits
                  .map((t) => `${t.name} (${t.numUnits} ${t.numUnits === 1 ? "unit" : "units"})`)
                  .join(", ")}
              </span>
              .
            </>
          )}
        </p>
        {game.units.length > 0 ? (
          <FinalBoard units={game.units} />
        ) : (
          <p className="text-base">No units were on the board at the end.</p>
        )}
      </section>

      <section aria-labelledby="limits-heading" className="mt-12 rounded-card bg-sunken px-5 py-6 sm:px-7">
        <h2 id="limits-heading" className="text-2xl">
          What this grade can&apos;t see
        </h2>
        <ul className="mt-3 max-w-prose list-disc space-y-2 pl-5 text-base marker:text-ink-muted">
          {GRADE_LIMITS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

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

function GameHeading({ game }: { game: GameDetail }) {
  const topFour = game.placement <= 4;
  return (
    <header className="mt-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 id="game-title" className="text-4xl sm:text-5xl">
          {ordinal(game.placement)} place
        </h1>
        {topFour && (
          <span className="rounded-full bg-primary-tint px-3 py-1 text-sm font-bold text-primary-strong">
            Top 4
          </span>
        )}
      </div>
      <p className="mt-3 text-base text-ink-muted">
        {game.queueLabel} · <LocalTime iso={game.playedAt} /> · level {game.level} · ended at{" "}
        {game.lastStage}
      </p>
    </header>
  );
}

function GradeCard({ grade }: { grade: NonNullable<GameDetail["grade"]> }) {
  const { summary } = grade;
  const missing = missingAreaCount(grade.areas);
  const capped = isLetterCapped(grade);
  const lesson = summary.lessonId ? getLesson("quick-start", summary.lessonId) : undefined;
  return (
    <Card as="section" aria-labelledby="grade-heading" padding="lg" elevation="lift" className="mt-8 animate-rise">
      <div className="flex items-center gap-4 sm:gap-7">
        <GradeTile letter={grade.letter} size="lg" decorative />
        <div>
          <h2 id="grade-heading" className="font-sans text-sm font-bold tracking-[0.14em] text-ink-muted uppercase">
            Coaching grade
          </h2>
          <p className="mt-1 font-display text-2xl leading-tight font-semibold whitespace-nowrap sm:text-4xl">
            {grade.letter}, {LETTER_LABELS[grade.letter]}
          </p>
          <p className="mt-1 text-lg">
            <span className="font-display font-semibold">{grade.overall}</span> out of 100
          </p>
        </div>
      </div>
      {missing > 0 && (
        <p className="mt-5 rounded-control bg-sunken px-4 py-3 text-base">
          <strong className="font-bold">
            Based on {grade.areas.length - missing} of {grade.areas.length} areas.
          </strong>{" "}
          {capped
            ? `Some couldn't be judged from this game, so the grade stops at ${grade.letter}.`
            : "Some couldn't be judged from this game."}
        </p>
      )}
      <p className="mt-5 text-base text-ink-muted">
        Private to you. It looks only at how the game ended, to show where to practise next.
      </p>

      <div className="mt-6 space-y-5 border-t border-line pt-6">
        <div className="flex gap-3">
          <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-correct-tint text-correct">
            <CheckIcon size={18} />
          </span>
          <div>
            <h3 className="font-sans text-base font-bold">What went well</h3>
            <p className="mt-1 text-base">{summary.praise.text}</p>
          </div>
        </div>
        {summary.nextTime && (
          <div className="flex gap-3">
            <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-tint text-primary-strong">
              <ArrowRightIcon size={18} />
            </span>
            <div>
              <h3 className="font-sans text-base font-bold">One thing to try</h3>
              <p className="mt-1 text-base">{summary.nextTime.text}</p>
            </div>
          </div>
        )}
        {lesson && (
          <div className="pt-1">
            <Button href={`/lessons/quick-start/${lesson.id}`} size="lg" fullWidth className="sm:w-auto">
              Open the lesson: {lesson.title}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

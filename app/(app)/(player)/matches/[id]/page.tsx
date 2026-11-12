import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TestPaper } from "@/components/grade/TestPaper";
import { ArrowLeftIcon, PlusIcon } from "@/components/lesson/icons";
import { Lobby } from "@/components/matches/Lobby";
import { LocalTime } from "@/components/matches/LocalTime";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { StatusNotice } from "@/components/ui/StatusNotice";
import { LOBBY_SIZE } from "@/config/rating";
import { GRADE_LIMITS } from "@/content/grading";
import { getPrisma } from "@/lib/db/prisma";
import { ordinal } from "@/lib/format";
import { toAreaTiles } from "@/lib/matches/area-tiles";
import { getPlayerGameDetail } from "@/lib/matches/detail";
import type { GameDetail } from "@/lib/matches/detail-view";
import type { LobbyNames, LobbyView } from "@/lib/matches/lobby";
import { getCurrentPlayer } from "@/lib/player/session";
import { SectionHeading } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Game details · Learning TFT" };

/**
 * Match detail: one of the player's games. Scoreboard strip, then the coaching
 * grade as a marked test paper (six subjects, teacher's comments), then the
 * whole lobby (all eight players in finishing order with their final units,
 * from the stored match record; the player's own team is their row there). Reads the guest cookie, the database and the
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
      <div className="mt-6 h-[36rem] rounded-card bg-surface/60" />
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

  const game = await getPlayerGameDetail(
    getPrisma(),
    player.userId,
    decodeURIComponent(id),
    player.riotAccount.puuid,
  );
  if (!game) notFound();

  return (
    <article aria-labelledby="game-title">
      <Scoreboard game={game} />

      {game.grade ? (
        <div className="mt-6">
          <TestPaper
            grade={game.grade}
            tiles={toAreaTiles(game.grade.areas, game.grade.summary.nextTime?.area ?? null)}
            student={`${player.riotAccount.gameName}#${player.riotAccount.tagLine}`}
            queueLabel={game.queueLabel}
            placement={game.placement}
          />
        </div>
      ) : (
        <StatusNotice tone="info" className="mt-6">
          This game has no coaching grade, because the game data for its set isn&apos;t
          downloaded. Your team is in your row of the lobby below, and your other games are on the games list.
        </StatusNotice>
      )}

      <details className="group mt-6 rounded-card bg-sunken">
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

      {game.lobby && <LobbySection lobby={game.lobby} names={game.lobbyNames} />}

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

/** Every player's result in this one game, in finishing order. Holds the player's own final team too. */
function LobbySection({ lobby, names }: { lobby: LobbyView; names?: Promise<LobbyNames> }) {
  return (
    <section id="lobby" aria-labelledby="lobby-heading" className="mt-16 scroll-mt-6">
      <SectionHeading
        id="lobby-heading"
        title="The whole lobby"
        aside="Result of this one game"
        intro="Everyone in this game in the order they finished, with the team they ended on. We look up players' names from Riot when you open a game and don't keep them. If a name can't be found, that player is shown by place."
      />
      <p className="mt-1 text-sm text-ink-muted">
        Riot&apos;s match record lists each player&apos;s units and items, not where they stood.
      </p>
      {!lobby.setKnown && (
        <StatusNotice tone="info" className="mt-4">
          This game is from set {lobby.setNumber}. We don&apos;t have that set&apos;s pictures, so units, items
          and traits are named from Riot&apos;s record.
        </StatusNotice>
      )}
      <Lobby lobby={lobby} names={names} />
    </section>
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

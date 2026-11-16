import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TestPaper } from "@/components/grade/TestPaper";
import { ArrowLeftIcon, PlusIcon } from "@/components/lesson/icons";
import { Lobby } from "@/components/matches/Lobby";
import { LocalTime } from "@/components/matches/LocalTime";
import { MatchDetailSkeleton } from "@/components/matches/MatchDetailSkeleton";
import { RiotPrivateTestNotice } from "@/components/riot/RiotPrivateTestNotice";
import { StickySide } from "@/components/matches/StickySide";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { StatusNotice } from "@/components/ui/StatusNotice";
import { LOBBY_SIZE } from "@/config/rating";
import { getRiotTester } from "@/lib/access/riot-gate";
import { getPrisma } from "@/lib/db/prisma";
import { ordinal } from "@/lib/format";
import { toAreaTiles } from "@/lib/matches/area-tiles";
import { getPlayerGameDetail } from "@/lib/matches/detail";
import type { GameDetail } from "@/lib/matches/detail-view";
import type { LobbyNames, LobbyRanks, LobbyView } from "@/lib/matches/lobby";
import { PROFILE_MIN_GAMES } from "@/lib/matches/profile";
import { countGradedGames } from "@/lib/player/card";
import { getCurrentPlayer } from "@/lib/player/session";
import { selfChecks } from "@/lib/rating/describe";
import { SectionHeading } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Game details · Learning TFT" };

/**
 * Match detail: one of the player's games. Scoreboard strip, then the coaching
 * grade as a marked test paper (six subjects, teacher's comments) beside the
 * whole lobby on wide screens, above it on narrow ones (all eight players in
 * finishing order with their final units and current ranks, from the stored
 * match record; the player's own team is their row there). Reads the guest cookie, the database and the
 * route's ID, so the content streams in inside Suspense (Cache Components rule).
 */
export default function MatchDetailPage({ params }: PageProps<"/matches/[id]">) {
  return (
    <Container className="pt-4 pb-14 sm:pt-6 sm:pb-20">
      <Link
        href="/matches#games"
        className="inline-flex min-h-12 items-center gap-2 rounded-control px-1 font-bold text-ink-muted no-underline hover:text-ink"
      >
        <ArrowLeftIcon size={20} />
        Profile
      </Link>
      <Suspense fallback={<MatchDetailSkeleton />}>
        <DetailContent params={params} />
      </Suspense>
    </Container>
  );
}

/**
 * A Riot match ID: a platform code, an underscore and digits ("NA1_5676114372"). Checked on the raw route value
 * before decoding (a stray "%" would make decoding throw), with no lookup, so it tells nobody whether a game exists.
 */
const MATCH_ID = /^[A-Z0-9]{2,6}_\d{1,20}$/;

async function DetailContent({ params }: { params: PageProps<"/matches/[id]">["params"] }) {
  const { id } = await params;
  // Not a match ID at all: not found for everyone, tester or not.
  if (!MATCH_ID.test(id)) notFound();
  // Private testers only (lib/access/riot-gate.ts), checked before the game is looked up, so anyone else sees the
  // same notice for a game that exists and one that doesn't.
  if (!(await getRiotTester())) return <RiotPrivateTestNotice headingLevel={1} />;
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

  const [game, graded] = await Promise.all([
    getPlayerGameDetail(getPrisma(), player.userId, id, player.riotAccount.puuid),
    countGradedGames(getPrisma(), player.userId),
  ]);
  if (!game) notFound();

  return (
    <article aria-labelledby="game-title">
      <Scoreboard game={game} />

      {/* Test paper and lobby side by side on wide screens (the lobby's rows switch to their narrow layout in that column), stacked below. */}
      <div className="mt-6 grid items-start gap-x-8 gap-y-10 xl:grid-cols-[27rem_minmax(0,1fr)]">
        <StickySide className="min-w-0">
          {game.grade ? (
            <TestPaper
              grade={game.grade}
              tiles={toAreaTiles(game.grade.areas, game.grade.summary.nextTime?.area ?? null)}
              student={`${player.riotAccount.gameName}#${player.riotAccount.tagLine}`}
              queueLabel={game.queueLabel}
              placement={game.placement}
              reportHref={graded >= PROFILE_MIN_GAMES ? "/matches#report-heading" : undefined}
              className="mx-auto max-w-3xl xl:max-w-none"
            />
          ) : (
            <StatusNotice tone="info">
              This game has no coaching grade, because the game data for its set isn&apos;t
              downloaded. Your team is in your row of the lobby, and your other games are on your profile.
            </StatusNotice>
          )}

          <details className="motion-details group mx-auto mt-4 max-w-3xl rounded-card bg-sunken xl:max-w-none">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-5 py-3 text-lg font-extrabold sm:px-7 [&::-webkit-details-marker]:hidden">
              What this grade can&apos;t see
              <span aria-hidden="true" className="text-accent transition-transform group-open:rotate-45">
                <PlusIcon size={20} />
              </span>
            </summary>
            <ul className="m-0 max-w-prose list-disc space-y-2 px-5 pb-6 pl-10 text-base marker:text-ink-muted sm:px-7 sm:pl-12">
              {selfChecks(game.grade?.areas ?? []).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>
        </StickySide>

        {game.lobby && <LobbySection lobby={game.lobby} names={game.lobbyNames} ranks={game.lobbyRanks} />}
      </div>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
        <Button href="/matches#games" variant="secondary" size="lg" fullWidth className="sm:w-auto">
          Back to your profile
        </Button>
        <p className="text-base text-ink-muted">
          Every game you finish is practice. Play another, then check for new games.
        </p>
      </div>
    </article>
  );
}

/** Every player's result in this one game, in finishing order. Holds the player's own final team too. */
function LobbySection({
  lobby,
  names,
  ranks,
}: {
  lobby: LobbyView;
  names?: Promise<LobbyNames>;
  ranks?: Promise<LobbyRanks>;
}) {
  return (
    <section id="lobby" aria-labelledby="lobby-heading" className="min-w-0 scroll-mt-6">
      <SectionHeading
        id="lobby-heading"
        title="The whole lobby"
        aside="Result of this one game"
        intro="Everyone in this game in the order they finished, with the team they ended on. We look up players' names from Riot when you open a game and don't keep them. If a name can't be found, that player is shown by place."
      />
      <p className="mt-1 text-sm text-ink-muted">
        Ranks are each player&apos;s rank now, not when this game was played. Riot&apos;s match record lists each
        player&apos;s units and items, not where they stood.
      </p>
      {!lobby.setKnown && (
        <StatusNotice tone="info" className="mt-4">
          This game is from set {lobby.setNumber}. We don&apos;t have that set&apos;s pictures, so units, items
          and traits are named from Riot&apos;s record.
        </StatusNotice>
      )}
      <Lobby lobby={lobby} names={names} ranks={ranks} />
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

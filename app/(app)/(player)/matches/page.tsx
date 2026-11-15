import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ClaimNote } from "@/components/account/ClaimNote";
import { LearningReport } from "@/components/grade/LearningReport";
import { getReportQuizzes } from "@/lib/quizzes/load";
import { PlayerCard } from "@/components/grade/PlayerCard";
import { ReportCard } from "@/components/grade/ReportCard";
import { MatchList } from "@/components/matches/MatchList";
import { ProfileStats } from "@/components/matches/ProfileStats";
import { SyncButton } from "@/components/matches/SyncButton";
import { RiotPrivateTestNotice } from "@/components/riot/RiotPrivateTestNotice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { PageHeader, SectionHeading } from "@/components/ui/PageHeader";
import { getRiotTester } from "@/lib/access/riot-gate";
import { getPrisma } from "@/lib/db/prisma";
import { timeAgo } from "@/lib/format";
import { TRACK_IDS, getLessons, getTrack } from "@/lib/lessons";
import { listPlayerGames } from "@/lib/matches/list";
import { lookupStandings } from "@/lib/matches/ranks";
import { getPlayerCard } from "@/lib/player/card";
import { claimNoteText } from "@/lib/player/claim-note";
import { readClaimNote } from "@/lib/player/cookies";
import type { ReportTrack } from "@/lib/player/learning-report";
import { getCurrentPlayer, type SessionUser } from "@/lib/player/session";

export const metadata: Metadata = { title: "Profile · Learning TFT" };

/** The course for the learning report card: each level's name and its lessons' ids, titles and goals (server side, from the lesson registry). */
function reportTracks(): ReportTrack[] {
  return TRACK_IDS.map((id) => {
    const { level, title } = getTrack(id);
    return { id, level, title, lessons: getLessons(id).map(({ id: lessonId, title, goal }) => ({ id: lessonId, title, goal })) };
  });
}

/**
 * Profile (route /matches, kept so every link still works). First, for
 * everyone (guests too), the learning report card: lessons, practice quizzes
 * and final quizzes from this browser (and the account's synced copy). Then
 * Riot-powered coaching, for invited testers only (everyone else sees the
 * notice): the linked player's current ranked standing from Riot and plain
 * results from their stored games, the student card and coaching report card,
 * then their finished normal and ranked games with the sync button. The
 * coaching part reads the session cookies and the database, so it streams in
 * inside Suspense (Cache Components rule); the learning report reads no
 * cookies and renders with the page.
 */
export default function MatchesPage() {
  const quizzes = getReportQuizzes();
  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Profile" intro="Your progress through the lessons and quizzes, all in one place." />
      <div className="mt-8 max-w-4xl">
        <LearningReport tracks={reportTracks()} subjects={quizzes.subjects} reviewLessons={quizzes.lessons} />
      </div>
      <Suspense fallback={<ListSkeleton />}>
        <MatchesContent />
      </Suspense>
    </Container>
  );
}

function ListSkeleton() {
  return (
    <div aria-hidden="true" className="mt-16">
      <div className="h-5 w-56 rounded-full bg-sunken" />
      <div className="mt-6 h-14 w-60 rounded-control bg-sunken" />
      <div className="mt-8 h-32 rounded-card bg-sunken" />
      <div className="mt-8 h-80 rounded-card bg-sunken" />
      <p className="sr-only">Loading your profile…</p>
    </div>
  );
}

/**
 * Who is looking: "Signed in as …" with the one-time note about what moved
 * into the account. Only testers reach this page's content, and a tester is
 * always signed in (lib/access/riot-gate.ts), so there is no guest line.
 */
async function AccountLine({ user, riotId }: { user: SessionUser; riotId: string | null }) {
  const note = await readClaimNote();
  return (
    <>
      <p className="mt-3 text-base text-ink-muted">
        Signed in as <strong className="font-bold break-all text-ink">{user.email ?? "your account"}</strong>
        {" · "}
        <Link
          href="/settings"
          className="-my-3 inline-block rounded-sm py-3 font-bold text-primary underline underline-offset-4 hover:text-ink"
        >
          Settings
        </Link>
      </p>
      {note && <ClaimNote text={claimNoteText(note, riotId)} tone={note.outcome === "kept-account" ? "info" : "success"} />}
    </>
  );
}

async function MatchesContent() {
  // Private testers only (lib/access/riot-gate.ts): no Riot ID, games, grades or ranks for anyone else.
  const tester = await getRiotTester();
  if (!tester) return <RiotPrivateTestNotice className="mt-16" actions={false} />;
  const player = await getCurrentPlayer();
  const account = player?.riotAccount;
  const accountLine = (
    <>
      <SectionHeading
        id="coaching-heading"
        title="Coaching from your games"
        aside="For invited testers"
        className="mt-16 scroll-mt-6"
      />
      <AccountLine user={tester} riotId={account ? `${account.gameName}#${account.tagLine}` : null} />
    </>
  );

  if (!player || !account) {
    return (
      <>
      {accountLine}
      <Card padding="lg" className="mt-8 text-center">
        <h2 className="text-2xl">Link your Riot ID first</h2>
        <p className="mx-auto mt-3 max-w-md text-base text-ink-muted">
          Once your Riot ID is linked, the games you finish show up here so we can look at them
          together.
        </p>
        <div className="mt-6">
          <Button href="/link" size="lg" fullWidth className="sm:w-auto">
            Link your Riot ID
          </Button>
        </div>
      </Card>
      </>
    );
  }

  // Started before the database reads, streamed into the ranked tile.
  const standing = lookupStandings([account.puuid], account.region).then((found) => found.get(account.puuid) ?? null);
  const { games, otherModeCount, profile, stats } = await listPlayerGames(getPrisma(), player.userId);
  const card = games.length > 0 ? await getPlayerCard(getPrisma(), player.userId, account.puuid) : null;
  const now = new Date();

  return (
    <>
      {accountLine}
      <p className="mt-3 text-base text-ink-muted">
        Playing as{" "}
        <strong className="font-bold text-ink">
          {account.gameName}#{account.tagLine}
        </strong>
        .{" "}
        <Link
          href="/link"
          className="-my-3 inline-block rounded-sm py-3 font-bold text-primary underline underline-offset-4 hover:text-ink"
        >
          Change<span className="sr-only"> Riot ID</span>
        </Link>
      </p>

      <div className="mt-6">
        <SyncButton label={games.length === 0 ? "Load my games" : "Check for new games"} />
        <p className="mt-3 text-sm text-ink-muted">
          {account.lastSyncAt
            ? `Last checked ${timeAgo(account.lastSyncAt, now)}.`
            : "Not checked yet."}{" "}
          You can check once every 2 minutes.
        </p>
      </div>

      <ProfileStats standing={standing} stats={stats} />

      {games.length === 0 ? (
        <Card padding="lg" className="mt-8 text-center">
          <h2 className="text-2xl">No games here yet</h2>
          <p className="mx-auto mt-3 max-w-md text-base text-ink-muted">
            {account.lastSyncAt
              ? "We didn't find any recent normal or ranked games. Finish a game, then check again."
              : "Press the button above to load the games you have finished recently."}
          </p>
        </Card>
      ) : (
        <>
        {/* Student card left of the report card on wide screens, above it on narrow ones. */}
        <div className={`mt-10 grid items-start gap-6 ${profile ? "lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8" : "max-w-md"}`}>
          {card && <PlayerCard gameName={account.gameName} tagLine={account.tagLine} card={card} />}
          {profile && (
            <div className="min-w-0">
              <ReportCard profile={profile} student={`${account.gameName}#${account.tagLine}`} />
            </div>
          )}
        </div>
        <section aria-labelledby="games-heading" className="mt-14">
          <h2 id="games-heading" className="text-2xl sm:text-3xl">
            Recent games
          </h2>
          <p className="mt-2 mb-5 max-w-prose text-base text-ink-muted">
            The marker letter on each game is its private{" "}
            <strong className="text-ink">coaching grade</strong>, from S (best) down to D. It marks
            how you played with the team you had, so a low place can still earn a good grade.
            Open a game to see its marked test paper.{" "}
            <strong className="text-ink">Level</strong> is how big your team could be;{" "}
            <strong className="text-ink">ended</strong> <span className="whitespace-nowrap">5-3</span> means stage 5, round 3.
          </p>
          <MatchList games={games} />
        </section>
        </>
      )}

      {otherModeCount > 0 && (
        <p className="mt-6 text-sm text-ink-muted">
          {otherModeCount === 1
            ? "1 game from another mode is saved but not shown."
            : `${otherModeCount} games from other modes are saved but not shown.`}{" "}
          This list shows normal and ranked games only.
        </p>
      )}
    </>
  );
}

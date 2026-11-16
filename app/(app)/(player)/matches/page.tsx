import type { Metadata } from "next";
import Link from "next/link";
import { cache, Suspense } from "react";
import { ClaimNote } from "@/components/account/ClaimNote";
import { GuestPrompt } from "@/components/account/GuestPrompt";
import { LearningReport } from "@/components/grade/LearningReport";
import { ReportCard } from "@/components/grade/ReportCard";
import { MaskedEmail } from "@/components/matches/MaskedEmail";
import { MatchList } from "@/components/matches/MatchList";
import { ProfileHeader } from "@/components/matches/ProfileHeader";
import { ProfileStats } from "@/components/matches/ProfileStats";
import { ProfileTabBar, ProfileTabPanel, ProfileTabs, TabsOff } from "@/components/matches/ProfileTabs";
import { SyncButton } from "@/components/matches/SyncButton";
import { RiotPrivateTestNotice } from "@/components/riot/RiotPrivateTestNotice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { getRiotTester } from "@/lib/access/riot-gate";
import { getPrisma } from "@/lib/db/prisma";
import { timeAgo } from "@/lib/format";
import { TRACK_IDS, getLessons, getTrack } from "@/lib/lessons";
import { listPlayerGames } from "@/lib/matches/list";
import { lookupStandings } from "@/lib/matches/ranks";
import { getReportQuizzes } from "@/lib/quizzes/load";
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
 * Profile (route /matches, kept so every link still works), in one column so
 * every part lines up: a compact strip (tactician, name and Riot ID, ranked
 * standing, games graded, last game), then two tabs kept in the URL hash
 * (components/matches/ProfileTabs): Learning, the learning report card for
 * everyone (guests too), from this browser's lessons and quizzes; and Your
 * games, Riot-powered coaching for invited testers only: the account line,
 * the sync button, a folded results summary, the coaching report card and
 * the recent game cards. Anyone who is not a tester sees no tabs: Learning
 * and the private-test notice. The strip and the games tab read the session
 * cookies and the database, so they stream in inside Suspense (Cache
 * Components rule); the learning report reads no cookies and renders with
 * the page.
 */
export default function MatchesPage() {
  const quizzes = getReportQuizzes();
  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      {/* Left-aligned in the shared container, so the page starts at the logo's edge like every other page. */}
      <div className="max-w-5xl">
        <ProfileTabs>
          <Suspense fallback={<HeaderSkeleton />}>
            <ProfileTop />
          </Suspense>
          <div className="mt-8">
            <ProfileTabPanel tab="learning">
              <GuestPrompt text="Your lessons and quiz grades are saved in this browser only." className="mb-6 sm:justify-start" />
              <LearningReport tracks={reportTracks()} subjects={quizzes.subjects} reviewLessons={quizzes.lessons} />
            </ProfileTabPanel>
            <Suspense fallback={null}>
              <GamesTab />
            </Suspense>
          </div>
        </ProfileTabs>
      </div>
    </Container>
  );
}

function HeaderSkeleton() {
  return (
    <div aria-hidden="true" className="flex items-center gap-4 sm:gap-5">
      <div className="size-16 shrink-0 rounded-card bg-sunken sm:size-20" />
      <div className="flex-1">
        <div className="h-3 w-32 rounded-full bg-sunken" />
        <div className="mt-2.5 h-8 w-56 max-w-full rounded-control bg-sunken" />
        <div className="mt-2.5 h-3 w-72 max-w-full rounded-full bg-sunken" />
      </div>
    </div>
  );
}

/**
 * Everything the strip and the games tab need, read once per request (React
 * `cache`), so the two streamed parts share one session check and one set of
 * database reads. Private testers only (lib/access/riot-gate.ts): no Riot ID,
 * games, grades or ranks for anyone else.
 */
const loadProfile = cache(async () => {
  const tester = await getRiotTester();
  if (!tester) return null;
  const player = await getCurrentPlayer();
  const account = player?.riotAccount;
  if (!player || !account) return { tester, account: null } as const;
  // Started before the database reads, streamed into the strip.
  const standing = lookupStandings([account.puuid], account.region).then((found) => found.get(account.puuid) ?? null);
  const list = await listPlayerGames(getPrisma(), player.userId);
  const card = list.games.length > 0 ? await getPlayerCard(getPrisma(), player.userId, account.puuid) : null;
  return { tester, account, standing, card, ...list } as const;
});

/** The strip, with the tab switch under it for testers (TabsOff tells the tabs there is none for anyone else). */
async function ProfileTop() {
  const data = await loadProfile();
  if (!data) {
    return (
      <>
        <ProfileHeader identity={null} />
        <TabsOff />
      </>
    );
  }
  const { account } = data;
  const identity = account
    ? { gameName: account.gameName, tagLine: account.tagLine, card: data.card, standing: data.standing }
    : null;
  return (
    <ProfileHeader identity={identity}>
      <ProfileTabBar />
    </ProfileHeader>
  );
}

/**
 * Who is looking: "Signed in as …" (the email partly hidden on screen, with
 * Show) with the one-time note about what moved into the account. Only
 * testers reach this, and a tester is always signed in, so there is no guest
 * line.
 */
async function AccountLine({ user, riotId }: { user: SessionUser; riotId: string | null }) {
  const note = await readClaimNote();
  return (
    <>
      <p className="mt-2 text-sm text-ink-muted">
        Signed in as {user.email ? <MaskedEmail email={user.email} /> : <strong className="font-bold text-ink">your account</strong>}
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

/** The Your games tab (testers), or the private-test notice under Learning for everyone else. */
async function GamesTab() {
  const data = await loadProfile();
  if (!data) return <RiotPrivateTestNotice className="mt-12" actions={false} />;
  const { tester, account } = data;
  const heading = (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id="coaching-heading" className="scroll-mt-6 text-2xl sm:text-3xl">
          Coaching from your games
        </h2>
        <span className="rounded-full bg-sunken px-2.5 py-1 text-xs leading-none font-bold text-ink-muted ring-1 ring-line">
          For invited testers
        </span>
      </div>
      <AccountLine user={tester} riotId={account ? `${account.gameName}#${account.tagLine}` : null} />
    </>
  );

  if (!account) {
    return (
      <ProfileTabPanel tab="games">
        {heading}
        <Card padding="lg" className="mt-8 text-center">
          <h2 className="text-2xl">Link your Riot ID first</h2>
          <p className="mx-auto mt-3 max-w-md text-base text-ink-muted">
            Once your Riot ID is linked, the games you finish show up here so we can look at them together.
          </p>
          <div className="mt-6">
            <Button href="/link" size="lg" fullWidth className="sm:w-auto">
              Link your Riot ID
            </Button>
          </div>
        </Card>
      </ProfileTabPanel>
    );
  }

  const { games, otherModeCount, profile, stats } = data;
  const now = new Date();
  return (
    <ProfileTabPanel tab="games">
      {heading}

      <div className="mt-5">
        <SyncButton label={games.length === 0 ? "Load my games" : "Check for new games"} variant="secondary" />
        <p className="mt-2 text-sm text-ink-muted">
          {account.lastSyncAt ? `Last checked ${timeAgo(account.lastSyncAt, now)}.` : "Not checked yet."} You can check once
          every 2 minutes.
        </p>
      </div>

      {stats && <ProfileStats stats={stats} />}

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
          {profile && (
            <div className="mt-8">
              <ReportCard profile={profile} student={`${account.gameName}#${account.tagLine}`} />
            </div>
          )}
          <section aria-labelledby="games-heading" className="mt-12">
            <h2 id="games-heading" className="scroll-mt-6 text-2xl sm:text-3xl">
              Recent games
            </h2>
            <p className="mt-2 mb-5 max-w-prose text-base text-ink-muted">
              Each game gets a private coaching grade from S to D, based on how you played the team you had.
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
    </ProfileTabPanel>
  );
}

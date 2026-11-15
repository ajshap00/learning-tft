import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { TacticianPicture } from "@/components/game/TacticianPicture";
import { SHEET_LABEL } from "@/components/paper/links";
import { longDate } from "@/lib/format";
import type { PlayerCardData } from "@/lib/player/card";
import { tierName, type RankedStanding } from "@/lib/riot/league";

/** What the strip knows about an invited tester's linked Riot ID. */
export type ProfileIdentity = {
  gameName: string;
  tagLine: string;
  /** The tactician picture, games graded and last game (null before any game is stored). */
  card: PlayerCardData | null;
  /** Riot's ranked standing, streamed in so the page never waits on Riot. */
  standing: Promise<RankedStanding | null>;
};

/**
 * The compact strip at the top of Profile, one row: the player's tactician
 * from their latest game (or a plain mark), their name with the Riot ID, and
 * one quiet line of facts (ranked standing with LP from Riot, games graded,
 * last game). Testers without a linked Riot ID, other signed-in players and
 * guests see the same strip with just "Your profile". The ranked standing is
 * Riot's own; no coaching grade is shown here. `children` sits under the
 * strip (the tab switch).
 */
export function ProfileHeader({ identity, children }: { identity: ProfileIdentity | null; children?: ReactNode }) {
  const card = identity?.card ?? null;
  return (
    <header>
      <div className="flex items-center gap-4 sm:gap-5">
        <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-card bg-sunken ring-1 ring-line-strong sm:size-20">
          {/* Decoration: the name is in the heading. A picture that fails to load shows the tactician glyph. */}
          <TacticianPicture src={card?.companion?.imageUrl ?? null} sizes="80px" />
        </div>
        <div className="min-w-0 flex-1">
          <p className={SHEET_LABEL}>Profile · private to you</p>
          <h1 className="mt-1 text-3xl leading-tight break-words sm:text-4xl">
            {identity ? (
              <>
                <span className="sr-only">Profile: </span>
                {identity.gameName}
                <span className="ml-1.5 align-baseline text-lg font-bold text-ink-muted sm:text-xl">#{identity.tagLine}</span>
              </>
            ) : (
              "Your profile"
            )}
          </h1>
          {identity ? (
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
              <Suspense fallback={<span>Looking up your rank…</span>}>
                <Ranked standing={identity.standing} />
              </Suspense>
              {card && (
                <>
                  <Dot />
                  <span className="tabular">
                    <strong className="font-bold text-ink">{card.gamesGraded}</strong> {card.gamesGraded === 1 ? "game" : "games"} graded
                  </span>
                  {card.lastPlayedAt && (
                    <>
                      <Dot />
                      <span>Last game {longDate(card.lastPlayedAt)}</span>
                    </>
                  )}
                </>
              )}
              <Dot />
              <Link
                href="/link"
                className="-my-3 inline-block rounded-sm py-3 font-bold text-ink-muted underline decoration-ink-muted/50 underline-offset-4 hover:text-ink"
              >
                Change<span className="sr-only"> Riot ID</span>
              </Link>
            </p>
          ) : (
            <p className="mt-1.5 text-sm text-ink-muted">Your progress through the lessons and quizzes, all in one place.</p>
          )}
        </div>
      </div>
      {children}
    </header>
  );
}

function Dot() {
  return (
    <span aria-hidden="true" className="text-line-strong">
      ·
    </span>
  );
}

/** Tier, division and LP as Riot gives them now, Unranked, or a plain note when Riot couldn't be reached. Never a coaching grade. */
async function Ranked({ standing: pending }: { standing: Promise<RankedStanding | null> }) {
  const standing = await pending;
  if (!standing) return <span>Ranked data unavailable right now</span>;
  if (standing.kind === "unranked") return <span>Unranked this set</span>;
  return (
    <span className="tabular">
      <strong className="font-bold text-ink">
        {tierName(standing.tier)}
        {standing.division && ` ${standing.division}`}
      </strong>{" "}
      · {standing.leaguePoints} LP
    </span>
  );
}

import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { TacticianPicture } from "@/components/game/TacticianPicture";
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
 * The compact strip on My progress, under the page's PageHeader (2026-11-16:
 * the page title moved up to the standard header, so the name is no longer
 * the h1), one row: the player's tactician from their latest game (or a
 * plain mark), their name with the Riot ID, and one quiet line of facts
 * (ranked standing with LP from Riot, games graded, last game). Only an
 * invited tester with a linked Riot ID has one; for anyone else only
 * `children` (the tab switch, or nothing) renders. The ranked standing is
 * Riot's own; no coaching grade is shown here.
 */
export function ProfileHeader({ identity, children }: { identity: ProfileIdentity | null; children?: ReactNode }) {
  if (!identity) return <>{children}</>;
  const card = identity.card;
  return (
    <div className="mt-6">
      <div className="flex items-center gap-4 sm:gap-5">
        <div className="relative isolate shrink-0">
          {/* A soft light behind the tactician (atmosphere), on the page ground and fading out before the name. */}
          <span aria-hidden="true" className="pointer-events-none absolute -inset-5 -z-10 rounded-full bg-radial from-glow-yellow to-transparent to-70%" />
          <div className="relative flex size-16 items-center justify-center overflow-hidden rounded-card bg-sunken shadow-highlight ring-1 ring-line-strong">
            {/* Decoration: the name is beside it. A picture that fails to load shows the tactician glyph. */}
            <TacticianPicture src={card?.companion?.imageUrl ?? null} sizes="64px" />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-h3 break-words">
            <span className="sr-only">Riot ID: </span>
            {identity.gameName}
            <span className="ml-1.5 align-baseline text-body font-bold text-ink-muted">#{identity.tagLine}</span>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-small text-ink-muted">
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
        </div>
      </div>
      {children}
    </div>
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

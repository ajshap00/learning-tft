import { Suspense, type ReactNode } from "react";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { APEX_TIERS } from "@/config/riot";
import type { PlayStats } from "@/lib/matches/profile";
import { tierName, type RankedStanding } from "@/lib/riot/league";

const LABEL = "text-xs font-bold tracking-[0.12em] text-ink-muted uppercase";
const TILE = "rounded-card bg-surface px-5 py-4 shadow-card sm:px-6 sm:py-5";

/**
 * The top of the Profile page: the player's standard ranked standing as Riot
 * gives it now (streamed in, so the page never waits on Riot), beside plain
 * results from the games stored here. Each tile says where its numbers come
 * from. No coaching grade here: that stays on the report card and test papers.
 */
export function ProfileStats({ standing, stats }: { standing: Promise<RankedStanding | null>; stats: PlayStats | null }) {
  return (
    <section aria-labelledby="stats-heading" className="mt-8">
      <h2 id="stats-heading" className="sr-only">
        Ranked and results
      </h2>
      <div className="grid items-stretch gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className={TILE}>
          <p className={LABEL}>Ranked now · from Riot</p>
          <Suspense fallback={<p className="mt-3 text-base text-ink-muted">Looking up your rank…</p>}>
            <RankedNow standing={standing} />
          </Suspense>
        </div>
        {stats ? (
          <div className={TILE}>
            <p className={LABEL}>
              Your last {stats.games} {stats.games === 1 ? "game" : "games"} here · normal and ranked
            </p>
            <dl className="m-0 mt-3 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
              <Stat label="Top 4" value={`${stats.top4Rate}%`} tone="text-correct" note={`${stats.topFours} of ${stats.games}`} />
              <Stat label="1st place" value={`${stats.winRate}%`} tone="text-accent" note={`${stats.wins} of ${stats.games}`} />
              <Stat label="Average place" value={String(stats.averagePlacement)} tone="text-ink" note="1 is best, 8 is last" />
              {stats.mostPlayed ? (
                <div className="min-w-0">
                  <dt className="text-sm font-bold text-ink-muted">Most played carry</dt>
                  <dd className="m-0 mt-1 flex min-w-0 items-center gap-2.5">
                    <UnitPortrait unit={stats.mostPlayed.unit} sizes="40px" quality={75} edge className="size-10 shrink-0 rounded-md" />
                    <span className="min-w-0">
                      <span className="block truncate text-base leading-tight font-extrabold">{stats.mostPlayed.unit.name}</span>
                      <span className="block text-sm text-ink-muted tabular">in {stats.mostPlayed.games} games</span>
                    </span>
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Stat({ label, value, tone, note }: { label: string; value: string; tone: string; note: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm font-bold text-ink-muted">{label}</dt>
      <dd className="m-0 mt-1">
        <span className={`font-display text-3xl leading-none tabular sm:text-4xl ${tone}`}>{value}</span>
        <span className="mt-1 block text-sm text-ink-muted tabular">{note}</span>
      </dd>
    </div>
  );
}

/** Tier, division and LP, or Unranked, or a plain note when Riot couldn't be reached. */
async function RankedNow({ standing: pending }: { standing: Promise<RankedStanding | null> }) {
  const standing = await pending;
  if (!standing) {
    return (
      <div className="mt-2">
        <p className="text-2xl font-extrabold text-ink-muted">Ranked data unavailable</p>
        <p className="mt-1 text-sm text-ink-muted">We couldn&apos;t reach Riot just now. Your games below still work.</p>
      </div>
    );
  }
  if (standing.kind === "unranked") {
    return (
      <div className="mt-2">
        <p className="font-display text-4xl leading-none text-ink-muted">Unranked</p>
        <p className="mt-2 text-sm text-ink-muted">No standard ranked games yet this set.</p>
      </div>
    );
  }
  const apex = APEX_TIERS.includes(standing.tier);
  return (
    <div className="mt-2">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className={`font-display text-4xl leading-none ${apex ? "text-accent" : "text-ink"}`}>
          {tierName(standing.tier)}
          {standing.division && ` ${standing.division}`}
        </span>
        <span className="text-xl font-extrabold tabular">{standing.leaguePoints} LP</span>
      </p>
      {standing.games !== null && (
        <p className="mt-2 text-sm text-ink-muted tabular">
          {standing.games} ranked {standing.games === 1 ? "game" : "games"} this set
        </p>
      )}
    </div>
  );
}

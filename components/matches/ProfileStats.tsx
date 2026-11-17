import { UnitPortrait } from "@/components/game/UnitPortrait";
import { Disclosure } from "@/components/ui/Disclosure";
import type { PlayStats } from "@/lib/matches/profile";

/**
 * "Results summary" on the Your games tab: plain results from the games
 * stored here (Top 4 share, 1st place share, average place, most played
 * carry), folded away by default and kept quiet when opened (small neutral
 * numbers, nothing highlighted), because the page coaches how you played,
 * not where you placed. No coaching grade here.
 */
export function ProfileStats({ stats }: { stats: PlayStats }) {
  return (
    <Disclosure
      className="mt-6"
      summaryClassName="text-small font-bold text-ink-muted hover:text-ink"
      summary={
        <span>
          Results summary
          <span className="font-normal">
            {" "}
            · your last {stats.games} {stats.games === 1 ? "game" : "games"} here, normal and ranked
          </span>
        </span>
      }
    >
      <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-4 sm:grid-cols-4">
        <Stat label="Top 4" value={`${stats.top4Rate}%`} note={`${stats.topFours} of ${stats.games}`} />
        <Stat label="1st place" value={`${stats.winRate}%`} note={`${stats.wins} of ${stats.games}`} />
        <Stat label="Average place" value={String(stats.averagePlacement)} note="1 is best, 8 is last" />
        {stats.mostPlayed && (
          <div className="min-w-0">
            <dt className="text-small font-bold text-ink-muted">Most played carry</dt>
            <dd className="m-0 mt-1 flex min-w-0 items-center gap-2">
              <UnitPortrait unit={stats.mostPlayed.unit} sizes="32px" quality={75} edge className="size-8 shrink-0 rounded-md" />
              <span className="min-w-0">
                <span className="block truncate text-small leading-tight font-bold text-ink">{stats.mostPlayed.unit.name}</span>
                <span className="block text-small text-ink-muted tabular">in {stats.mostPlayed.games} games</span>
              </span>
            </dd>
          </div>
        )}
      </dl>
    </Disclosure>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-small font-bold text-ink-muted">{label}</dt>
      <dd className="m-0 mt-1">
        <span className="text-body leading-none font-bold text-ink tabular">{value}</span>
        <span className="mt-0.5 block text-small text-ink-muted tabular">{note}</span>
      </dd>
    </div>
  );
}

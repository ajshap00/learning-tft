import { shortGames } from "@/lib/boards/consensus";
import type { MasterRecord } from "@/lib/boards/filters";

const LABEL = "text-sm font-bold tracking-wide text-ink-muted uppercase";
export const place = (n: number | null) => (n === null ? "–" : n.toFixed(2));
export const rate = (x: number | null) => (x === null ? "–" : `${(x * 100).toFixed(1)}%`);

/**
 * A board's numbers in its details panel: the short assessment in our own
 * words, then our consensus average place, top-4 and 1st-place rates and
 * the games behind them. Which sites they come from stays in the data
 * (owner, 2026-11-13).
 */
export function CompNumbers({ record, headingId }: { record: MasterRecord; headingId: string }) {
  const { numbers } = record;
  return (
    // One short band: the heading and assessment beside one row of the four numbers once there is room (wide
    // panel), stacked on narrow screens.
    <section aria-labelledby={headingId} className="flex flex-col gap-3 rounded-card bg-sunken/60 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:gap-6">
      <div className="min-w-0 lg:flex-1">
        <h3 id={headingId} className={`m-0 ${LABEL}`}>
          How it&apos;s doing
        </h3>
        <p className="m-0 mt-1 max-w-prose text-base">{record.assessment}</p>
      </div>
      {numbers.avgPlace !== null && (
        <dl className="m-0 grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat term="Average place" value={place(numbers.avgPlace)} />
          <Stat term="Top 4" value={rate(numbers.top4Rate)} />
          <Stat term="1st place" value={rate(numbers.winRate)} />
          <Stat term="Games" value={shortGames(numbers.games)} />
        </dl>
      )}
    </section>
  );
}

function Stat({ term, value }: { term: string; value: string }) {
  return (
    <div className="rounded-control bg-surface px-3 py-1.5 lg:min-w-28">
      <dt className="text-xs font-bold text-ink-muted">{term}</dt>
      <dd className="m-0 font-display text-lg leading-tight text-ink">{value}</dd>
    </div>
  );
}

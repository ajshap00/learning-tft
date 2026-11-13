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
    <section aria-labelledby={headingId} className="rounded-card bg-sunken/60 p-4 sm:p-5">
      <h3 id={headingId} className={`m-0 ${LABEL}`}>
        How it&rsquo;s doing
      </h3>
      <p className="m-0 mt-2 max-w-prose text-base">{record.assessment}</p>
      {numbers.avgPlace !== null && (
        <dl className="m-0 mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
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
    <div className="rounded-control bg-surface px-3 py-2">
      <dt className="text-xs font-bold text-ink-muted">{term}</dt>
      <dd className="m-0 font-display text-xl text-ink">{value}</dd>
    </div>
  );
}

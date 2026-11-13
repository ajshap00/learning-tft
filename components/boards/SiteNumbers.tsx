import { shortGames } from "@/lib/boards/consensus";
import { AGREEMENT_WORD, EMBLEM_WORD, type MasterRecord } from "@/lib/boards/filters";
import { AgreementMark } from "./CompCard";

const LABEL = "text-sm font-bold tracking-wide text-ink-muted uppercase";
export const place = (n: number | null) => (n === null ? "–" : n.toFixed(2));
export const rate = (x: number | null) => (x === null ? "–" : `${(x * 100).toFixed(1)}%`);

/** Why a site's numbers are shown but not ranked on (consensus.ts: only a complete list is normalised). */
export const NOT_COMPARABLE = "Shows only part of its list and another rank range, so its numbers are compared side by side but not ranked on.";

/**
 * A board's numbers in its details panel: the short assessment, the
 * combined average place, top-4 and 1st-place rates with the games behind
 * them, each stats site's own numbers, and how many sites list it. Sites
 * carry the page's labels (config/boards.ts `SITE_LABELS`).
 */
export function SiteNumbers({ record, headingId }: { record: MasterRecord; headingId: string }) {
  const { numbers } = record;
  const flagged = record.sites.some((s) => !s.comparable);
  return (
    <section aria-labelledby={headingId} className="rounded-card bg-sunken/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className={`m-0 ${LABEL}`}>
          How it&rsquo;s doing
        </h3>
        <AgreementMark record={record} />
      </div>
      <p className="m-0 mt-2 max-w-prose text-base">{record.assessment}</p>
      {numbers.avgPlace !== null && (
        <dl className="m-0 mt-4 grid grid-cols-3 gap-2">
          <Stat term="Average place" value={place(numbers.avgPlace)} />
          <Stat term="Top 4" value={rate(numbers.top4Rate)} />
          <Stat term="1st place" value={rate(numbers.winRate)} />
        </dl>
      )}
      {record.sites.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="tabular w-full min-w-[22rem] border-collapse text-left text-sm">
            <caption className="sr-only">Each stats site&rsquo;s numbers for this board</caption>
            <thead>
              <tr className="text-ink-muted">
                <th scope="col" className="py-1.5 pr-3 font-bold">Site</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-bold">Games</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-bold">Avg place</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-bold">Top 4</th>
                <th scope="col" className="py-1.5 text-right font-bold">1st</th>
              </tr>
            </thead>
            <tbody>
              {record.sites.map((s) => (
                <tr key={s.site} className="border-t border-line">
                  <th scope="row" className="py-1.5 pr-3 font-bold text-ink">
                    {s.label}
                    {!s.comparable && <span aria-label=" (not ranked on, see the note)"> *</span>}
                  </th>
                  <td className="py-1.5 pr-3 text-right">{shortGames(s.games)}</td>
                  <td className="py-1.5 pr-3 text-right">{place(s.avgPlace)}</td>
                  <td className="py-1.5 pr-3 text-right">{rate(s.top4Rate)}</td>
                  <td className="py-1.5 text-right">{rate(s.winRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {flagged && <p className="m-0 mt-2 text-sm text-ink-muted">* {NOT_COMPARABLE}</p>}
        </div>
      )}
      <p className="m-0 mt-3 text-sm text-ink-muted">
        {AGREEMENT_WORD[record.agreement]}: listed on {record.coverage.labels.join(", ") || "no site's list"}.
        {record.emblem.need !== "none" && ` ${EMBLEM_WORD[record.emblem.need]}${record.emblem.items.length ? ` (${record.emblem.items.join(" or ")})` : ""}.`}
      </p>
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

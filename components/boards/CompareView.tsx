"use client";

import type { MouseEvent } from "react";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { shortGames } from "@/lib/boards/consensus";
import { AGREEMENT_WORD, DIFFICULTY_WORD, EMBLEM_WORD, type MasterRecord } from "@/lib/boards/filters";
import { AgreementMark } from "./CompCard";
import { NOT_COMPARABLE, place, rate } from "./SiteNumbers";
import { StrengthChip } from "./StrengthChip";

export type SiteColumn = { label: string; kind: "stats" | "guide"; site: string };

const TH = "py-2 pr-4 text-left text-xs font-bold tracking-wide whitespace-nowrap text-ink-muted uppercase";
const TD = "py-2.5 pr-4 align-middle whitespace-nowrap";

/**
 * The Boards page's Compare view: every comp in the meta database, not just
 * the boards with a full card. First the master table (consensus rank, our
 * name, strength, combined numbers, how many sites list it, emblem need and
 * difficulty), then the same comps site by site (each stats site's numbers,
 * each guide site's listing) with the agreement label. A comp with a full
 * card opens it. Both tables scroll sideways on phones, the name column
 * staying put.
 */
export function CompareView({
  records,
  sites,
  hrefFor,
  onOpen,
}: {
  records: MasterRecord[];
  sites: SiteColumn[];
  hrefFor: (cardId: string) => string;
  onOpen: (cardId: string) => (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const name = (r: MasterRecord) => (
    <span className="flex min-w-0 items-center gap-2.5">
      <UnitPortrait unit={r.carry} card={false} sizes="32px" quality={75} edge className="size-8 shrink-0 rounded-md" />
      <span className="flex min-w-0 flex-col leading-tight">
        {r.cardId ? (
          <a href={hrefFor(r.cardId)} onClick={onOpen(r.cardId)} className="font-bold text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
            {r.name}
          </a>
        ) : (
          <span className="font-bold text-ink">{r.name}</span>
        )}
        <span className="text-xs text-ink-muted">{r.style.label}</span>
      </span>
    </span>
  );
  // The name column stays put while a table scrolls sideways (phones and tablets); on laptops the tables fit.
  const stickyName = "max-lg:sticky max-lg:left-0 max-lg:z-10 max-lg:bg-paper pr-4";
  const flagged = sites.some((s) => s.kind === "stats") && records.some((r) => r.sites.some((s) => !s.comparable));

  if (records.length === 0) return <p className="mt-8 text-base text-ink-muted">No comps match. Clear a filter or the search to see more.</p>;

  return (
    <div className="mt-6 flex flex-col gap-12">
      <section aria-labelledby="master-heading">
        <h2 id="master-heading" className="m-0 text-xl">
          Every comp, ranked
        </h2>
        <p className="m-0 mt-1 max-w-prose text-base text-ink-muted">
          Ranked by how many sites back a comp, then how high it places, how often it wins, how big its sample is and whether it needs an emblem. Boards with a full plan open when you pick their name.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="tabular w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className={`${TH} w-10`}>#</th>
                <th scope="col" className={`${TH} ${stickyName}`}>Comp</th>
                <th scope="col" className={TH}>Strength</th>
                <th scope="col" className={`${TH} text-right`}>Avg place</th>
                <th scope="col" className={`${TH} text-right`}>Top 4</th>
                <th scope="col" className={`${TH} text-right`}>1st</th>
                <th scope="col" className={`${TH} text-right`}>Games</th>
                <th scope="col" className={TH}>Sites</th>
                <th scope="col" className={TH}>Emblem</th>
                <th scope="col" className={TH}>Difficulty</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id} className="border-b border-line/60">
                  <td className={`${TD} text-ink-muted`}>{r.rank}</td>
                  <th scope="row" className={`py-2.5 align-middle ${stickyName} min-w-52 text-left font-normal`}>
                    {name(r)}
                  </th>
                  <td className={TD}>
                    <StrengthChip strength={r.strength} size="sm" />
                  </td>
                  <td className={`${TD} text-right font-bold`}>{place(r.numbers.avgPlace)}</td>
                  <td className={`${TD} text-right`}>{rate(r.numbers.top4Rate)}</td>
                  <td className={`${TD} text-right`}>{rate(r.numbers.winRate)}</td>
                  <td className={`${TD} text-right text-ink-muted`}>{r.numbers.games ? shortGames(r.numbers.games) : "–"}</td>
                  <td className={TD}>
                    <AgreementMark record={r} />
                  </td>
                  <td className={`${TD} text-ink-muted`}>{r.emblem.need === "none" ? "–" : EMBLEM_WORD[r.emblem.need]}</td>
                  <td className={`${TD} text-ink-muted`}>{r.difficulty ? DIFFICULTY_WORD[r.difficulty] : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="sites-heading">
        <h2 id="sites-heading" className="m-0 text-xl">
          Site by site
        </h2>
        <p className="m-0 mt-1 max-w-prose text-base text-ink-muted">
          Each stats site&rsquo;s average place and 1st-place rate for the comp, and whether each guide site lists it. The label says how far the sites agree.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="tabular w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className={`${TH} ${stickyName}`}>Comp</th>
                {sites.map((s) => (
                  <th key={s.site} scope="col" className={TH}>
                    {s.label}
                    {s.kind === "stats" && <span className="block text-xs font-bold tracking-normal normal-case">avg · 1st · games</span>}
                  </th>
                ))}
                <th scope="col" className={TH}>Agreement</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id} className="border-b border-line/60">
                  <th scope="row" className={`py-2.5 align-middle ${stickyName} min-w-52 text-left font-normal`}>
                    {name(r)}
                  </th>
                  {sites.map((s) => {
                    const row = r.sites.find((x) => x.site === s.site);
                    if (s.kind === "stats") {
                      return (
                        <td key={s.site} className={TD}>
                          {row ? (
                            <>
                              <span className="font-bold text-ink">{place(row.avgPlace)}</span>
                              <span className="text-ink-muted"> · {rate(row.winRate)} · {shortGames(row.games)}</span>
                              {!row.comparable && <span aria-label=" (not ranked on, see the note)"> *</span>}
                            </>
                          ) : (
                            <span className="text-ink-muted">–</span>
                          )}
                        </td>
                      );
                    }
                    const listed = r.coverage.labels.includes(s.label);
                    return (
                      <td key={s.site} className={`${TD} ${listed ? "text-ink" : "text-ink-muted"}`}>
                        {listed ? "Listed" : "–"}
                      </td>
                    );
                  })}
                  <td className={TD}>{AGREEMENT_WORD[r.agreement]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {flagged && <p className="m-0 mt-3 max-w-prose text-sm text-ink-muted">* {NOT_COMPARABLE}</p>}
      </section>
    </div>
  );
}

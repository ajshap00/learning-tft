"use client";

import type { MouseEvent } from "react";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { FEW_GAMES, shortGames } from "@/lib/boards/consensus";
import { DIFFICULTY_WORD, EMBLEM_WORD, SORT_WORDS, type MasterRecord, type Sort } from "@/lib/boards/filters";
import { place, rate } from "./CompNumbers";
import { StrengthChip } from "./StrengthChip";

const TH = "py-2 pr-4 text-left text-xs font-bold tracking-wide whitespace-nowrap text-ink-muted uppercase";
const TD = "py-2.5 pr-4 align-middle whitespace-nowrap";

/**
 * The Boards page's Compare view: every comp in the meta database, not just
 * the boards with a full card, as one table of our consensus numbers (rank,
 * name, strength, average place, top 4, 1st, games behind them, style,
 * difficulty, emblem need). Games show how much play backs the numbers; they
 * are not a sort. The sortable columns' headings are buttons that set the page's sort
 * (the same one as the sort menu). A comp with a full card opens it. The
 * table scrolls sideways on phones, the name column staying put. Which sites
 * the numbers come from stays in the data (owner, 2026-11-13).
 */
export function CompareView({
  records,
  sort,
  onSort,
  hrefFor,
  onOpen,
}: {
  records: MasterRecord[];
  sort: Sort;
  onSort: (sort: Sort) => void;
  hrefFor: (cardId: string) => string;
  onOpen: (cardId: string) => (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  // The name column stays put while the table scrolls sideways (phones and tablets); on laptops it fits.
  const stickyName = "max-lg:sticky max-lg:left-0 max-lg:z-10 max-lg:bg-paper pr-4";
  const head = (label: string, by: Sort | null, align = "") => (
    <th scope="col" className={`${TH} ${align}`} aria-sort={by && sort === by ? (by === "rank" || by === "avgPlace" || by === "easiest" ? "ascending" : "descending") : undefined}>
      {by ? (
        <button
          type="button"
          onClick={() => onSort(by)}
          title={`Sort by ${SORT_WORDS[by].toLowerCase()}`}
          className={`inline-flex cursor-pointer items-center gap-1 uppercase hover:text-ink ${sort === by ? "text-ink" : ""}`}
        >
          {label}
          <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" className={sort === by ? "opacity-100" : "opacity-30"}>
            <path d="M2 4h6L5 8z" fill="currentColor" />
          </svg>
        </button>
      ) : (
        label
      )}
    </th>
  );

  if (records.length === 0) return <p className="mt-8 text-base text-ink-muted">No comps match. Clear a filter or the search to see more.</p>;

  return (
    <section aria-labelledby="master-heading" className="mt-6">
      <h2 id="master-heading" className="m-0 text-xl">
        Every comp, ranked
      </h2>
      <p className="m-0 mt-1 max-w-prose text-base text-ink-muted">
        Our ranking puts first the comps that place high (average place and top 4) and take 1st often, weighed with how widely each is recommended, how many games back the numbers and whether it needs an emblem. Boards with a full plan open when you pick their name.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="tabular w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line">
              {head("#", "rank", "w-10")}
              <th scope="col" className={`${TH} ${stickyName}`}>
                Comp
              </th>
              {head("Strength", null)}
              {head("Avg place", "avgPlace", "text-right")}
              {head("Top 4", "top4Rate", "text-right")}
              {head("1st", "winRate", "text-right")}
              {head("Games", null, "text-right")}
              {head("Style", null)}
              {head("Difficulty", "easiest")}
              {head("Emblem", null)}
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id} className="border-b border-line/60">
                <td className={`${TD} text-ink-muted`}>{r.rank}</td>
                <th scope="row" className={`py-2.5 align-middle ${stickyName} min-w-52 text-left font-normal`}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <UnitPortrait unit={r.carry} card={false} sizes="32px" quality={75} edge className="size-8 shrink-0 rounded-md" />
                    {r.cardId ? (
                      <a href={hrefFor(r.cardId)} onClick={onOpen(r.cardId)} className="font-bold text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
                        {r.name}
                      </a>
                    ) : (
                      <span className="font-bold text-ink">{r.name}</span>
                    )}
                  </span>
                </th>
                <td className={TD}>
                  <StrengthChip strength={r.strength} size="sm" />
                </td>
                <td className={`${TD} text-right font-bold`}>{place(r.numbers.avgPlace)}</td>
                <td className={`${TD} text-right`}>{rate(r.numbers.top4Rate)}</td>
                <td className={`${TD} text-right`}>{rate(r.numbers.winRate)}</td>
                <td className={`${TD} text-right ${r.numbers.games < FEW_GAMES ? "text-ink-muted" : ""}`}>
                  {r.numbers.games > 0 ? shortGames(r.numbers.games) : "–"}
                  {r.numbers.games > 0 && r.numbers.games < FEW_GAMES && <span className="ml-1 text-xs">(few)</span>}
                </td>
                <td className={`${TD} text-ink-muted`}>{r.style.label}</td>
                <td className={`${TD} text-ink-muted`}>{r.difficulty ? DIFFICULTY_WORD[r.difficulty] : "–"}</td>
                <td className={`${TD} text-ink-muted`}>{r.emblem.need === "none" ? "–" : EMBLEM_WORD[r.emblem.need]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

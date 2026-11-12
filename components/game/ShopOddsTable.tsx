import { COST_FILL } from "./UnitPortrait";

/**
 * The shop's odds per level as the game's files give them: one row per
 * level, one column per unit cost, each cell the share of shop slots (each
 * row adds up to 100%). Cost columns carry the game's cost colours as a dot
 * plus the number, so colour is never the only cue. `cost` highlights a
 * column and rings the level where that cost is most common.
 */
export function ShopOddsTable({ levels, cost }: { levels: number[][]; cost: number | null }) {
  const costs = [1, 2, 3, 4, 5];
  const best = cost === null ? -1 : bestLevelIndex(levels, cost);
  return (
    <div className="overflow-x-auto arena rounded-control p-2 sm:p-3">
      <table className="w-full border-collapse text-center text-sm tabular sm:text-base">
        <caption className="sr-only">Chance of each unit cost in the shop, by level</caption>
        <thead>
          <tr>
            <th scope="col" className="px-1 py-2 text-left font-bold text-ink-muted">
              Level
            </th>
            {costs.map((c) => (
              <th
                key={c}
                scope="col"
                className={`px-1 py-2 font-bold ${cost === c ? "text-ink" : "text-ink-muted"}`}
              >
                <span className="inline-flex items-center gap-1">
                  <span aria-hidden="true" className={`size-2.5 rounded-full ${COST_FILL[c]}`} />
                  {c}
                  <span className="sr-only"> gold units</span>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {levels.map((row, i) => (
            <tr key={i} className="border-t border-ink/10">
              <th scope="row" className="px-1 py-1.5 text-left font-bold">
                {i + 1}
              </th>
              {row.map((share, c) => {
                const percent = Math.round(share * 100);
                const lit = cost === c + 1;
                const top = lit && i === best;
                return (
                  <td
                    key={c}
                    className={`px-1 py-1.5 ${lit ? "bg-ink/10" : ""} ${percent === 0 ? "text-ink-muted/60" : ""} ${top ? "font-extrabold text-accent ring-2 ring-accent ring-inset" : ""}`}
                  >
                    {percent}%{top && <span className="sr-only"> (most common here)</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Index of the level (0 = level 1) where a cost is most common; the lower level on a tie. */
export function bestLevelIndex(levels: number[][], cost: number): number {
  let best = 0;
  levels.forEach((row, i) => {
    if ((row[cost - 1] ?? 0) > (levels[best][cost - 1] ?? 0)) best = i;
  });
  return best;
}

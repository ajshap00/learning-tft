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
    <div className="overflow-x-auto arena rounded-control p-1.5 sm:p-3">
      <table className="w-full border-collapse text-center text-small tabular sm:text-body">
        <caption className="sr-only">Chance of each unit cost in the shop, by level</caption>
        <thead>
          <tr>
            <th scope="col" className="py-2 pr-1 pl-1.5 text-left text-small font-bold whitespace-nowrap text-ink-muted sm:px-1 sm:text-body">
              Level
            </th>
            {costs.map((c) => (
              <th
                key={c}
                scope="col"
                className={`px-0.5 py-2 text-small font-bold whitespace-nowrap sm:px-1 sm:text-body ${cost === c ? "text-ink" : "text-ink-muted"}`}
              >
                {/* On phones the dot sits above the label, so five columns fit a 320px frame. */}
                <span className="flex flex-col items-center gap-1 sm:inline-flex sm:flex-row">
                  <span aria-hidden="true" className={`size-2 shrink-0 rounded-full sm:size-2.5 ${COST_FILL[c]}`} />
                  {c}-cost
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {levels.map((row, i) => (
            <tr key={i} className="border-t border-ink/10">
              <th scope="row" className="py-2 pr-1 pl-1.5 text-left font-bold sm:px-1">
                {i + 1}
              </th>
              {row.map((share, c) => {
                const percent = Math.round(share * 100);
                const lit = cost === c + 1;
                const top = lit && i === best;
                return (
                  <td
                    key={c}
                    className={`px-0.5 py-2 whitespace-nowrap sm:px-1 ${lit ? "bg-ink/10" : ""} ${percent === 0 ? "text-ink-muted" : ""} ${top ? "font-extrabold text-accent ring-2 ring-accent ring-inset" : ""}`}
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

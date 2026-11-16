import { COST_FILL } from "@/components/game/UnitPortrait";
import { CoinIcon } from "@/components/lesson/icons";
import rules from "@/data/rules.json";
import { sellValue, type Piece, type SandboxRules } from "@/lib/game/sandbox";

const COSTS = [1, 2, 3, 4, 5];
const STARS = [1, 2, 3];

/**
 * The cheat sheet's "What a unit sells for": one row per unit cost, one
 * column per star level. Every number comes from the practice round's own
 * sell rule (`sellValue`, reading data/rules.json), so the table and the
 * practice round always agree.
 */
export function SellTable() {
  const sellRules = { copiesToUpgrade: rules.copiesToUpgrade } as SandboxRules;
  const value = (cost: number, stars: number) =>
    sellValue({ uid: 0, unit: { cost }, stars, items: [] } as unknown as Piece, sellRules);

  return (
    <div>
      <h3 className="text-xl">What a unit sells for</h3>
      <div className="mt-3 overflow-x-auto arena rounded-control p-1.5 sm:p-3">
        <table className="w-full border-collapse text-center text-sm tabular sm:text-base">
          <caption className="sr-only">Gold you get back for selling a unit, by its cost and star level</caption>
          <thead>
            <tr>
              <th scope="col" className="py-2 pr-1 pl-1.5 text-left text-[0.8125rem] font-bold whitespace-nowrap text-ink-muted sm:px-2 sm:text-base">
                Unit
              </th>
              {STARS.map((s) => (
                <th key={s} scope="col" className="px-1 py-2 text-[0.8125rem] font-bold whitespace-nowrap text-ink-muted sm:text-base">
                  {s}-star
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COSTS.map((cost) => (
              <tr key={cost} className="border-t border-ink/10">
                <th scope="row" className="py-1.5 pr-1 pl-1.5 text-left font-bold whitespace-nowrap sm:px-2">
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className={`size-2 shrink-0 rounded-full sm:size-2.5 ${COST_FILL[cost]}`} />
                    {cost}-cost
                  </span>
                </th>
                {STARS.map((stars) => (
                  <td key={stars} className="px-1 py-1.5 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <CoinIcon size={12} />
                      <span className="min-w-[2ch] text-left">{value(cost, stars)}</span>
                      <span className="sr-only"> gold</span>
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 max-w-prose text-sm text-ink-muted">
        A 1-star unit sells for what you paid. An upgraded unit gives back 1 gold less than its copies cost, except
        1-cost units, which always give everything back.
      </p>
    </div>
  );
}

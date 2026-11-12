import rules from "@/data/rules.json";
import { lossDamage, stageBaseDamage } from "@/lib/game/player-damage";

/** Enemy units left standing in the table's worked example. */
const EXAMPLE_UNITS = 4;

/**
 * The cheat sheet's "What a lost fight costs": one row per stage with its
 * base damage and a worked example, both from lib/game/player-damage
 * (data/rules.json), laid out like the sell table beside it.
 */
export function LossTable() {
  const stages = rules.playerDamageBaseByStage.map((_, i) => i + 1);
  return (
    <div>
      <h3 className="text-xl">What a lost fight costs</h3>
      <div className="mt-3 overflow-x-auto arena rounded-control p-1.5 sm:p-3">
        <table className="w-full border-collapse text-center text-sm tabular sm:text-base">
          <caption className="sr-only">Health you lose for a lost fight, by stage</caption>
          <thead>
            <tr>
              <th scope="col" className="py-2 pr-1 pl-1.5 text-left text-xs font-bold whitespace-nowrap text-ink-muted sm:px-2 sm:text-base">
                Stage
              </th>
              <th scope="col" className="px-1 py-2 text-xs font-bold whitespace-nowrap text-ink-muted sm:text-base">
                Base
              </th>
              <th scope="col" className="px-1 py-2 text-xs font-bold whitespace-nowrap text-ink-muted sm:text-base">
                With {EXAMPLE_UNITS} units left
              </th>
            </tr>
          </thead>
          <tbody>
            {stages.map((stage) => (
              <tr key={stage} className="border-t border-ink/10">
                <th scope="row" className="py-1.5 pr-1 pl-1.5 text-left font-bold whitespace-nowrap sm:px-2">
                  {stage === stages.length ? `${stage}+` : stage}
                </th>
                <td className="px-1 py-1.5">{stageBaseDamage(stage)}</td>
                <td className="px-1 py-1.5">{lossDamage(stage, EXAMPLE_UNITS)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 max-w-prose text-sm text-ink-muted">
        A loss costs the stage&apos;s base damage plus {rules.playerDamagePerUnit} for each enemy unit still standing,
        whatever its cost or stars. A fight that runs out of time is a loss for both players.
      </p>
    </div>
  );
}

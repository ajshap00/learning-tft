import { StarIcon } from "@/components/lesson/icons";

/**
 * The small bar over a unit on the game board: star pips at the left end,
 * then a green health bar with a thin blue mana bar under it. Before a fight
 * health is full; `mana` is the share of the mana bar filled.
 */
export function UnitBars({ stars, mana }: { stars: number; mana: number }) {
  return (
    <span aria-hidden="true" className="flex w-full items-center gap-px">
      <span className="flex shrink-0 text-accent">
        {Array.from({ length: Math.max(1, stars) }, (_, i) => (
          <StarIcon key={i} size={8} className="stroke-game-deep" />
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-px rounded-[2px] bg-game-deep p-px">
        <span className="block h-1 rounded-[1px] bg-correct" />
        <span className="block h-0.5 bg-game-slate">
          <span className="block h-full bg-sky" style={{ width: `${Math.round(Math.min(1, Math.max(0, mana)) * 100)}%` }} />
        </span>
      </span>
    </span>
  );
}

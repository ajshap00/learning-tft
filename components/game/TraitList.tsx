import type { DemoTrait } from "@/lib/sets/trait-rows";
import { HoverCard } from "./HoverCard";
import { TraitInfo } from "./InfoCards";
import { TraitBadge } from "./TraitBadge";

/**
 * The trait list down the left of the game screen, in the game's order
 * (brightest tier first, then count). One row per trait on a dark bar with
 * rounded ends: the trait's badge in its tier colour (bronze, silver, gold,
 * prismatic, or unique; dark while off), the unit count, the name, and under
 * it the ladder of breakpoints ("3 › 5 › 7", the reached step bright).
 * Active traits' bars are wider and brighter. Pointing at a row shows the
 * trait's card.
 */
export function TraitList({ traits, spoken = false, emptyText }: { traits: DemoTrait[]; spoken?: boolean; emptyText?: string }) {
  return (
    <ul className="m-0 list-none space-y-1 p-0" aria-label={spoken ? "Your traits" : undefined}>
      {traits.length === 0 && emptyText && <li className="text-xs text-ink-muted">{emptyText}</li>}
      {traits.map((trait) => (
        <li key={trait.id}>
          <HoverCard
            card={<TraitInfo trait={trait} members={trait.members} count={trait.count} nextAt={trait.nextAt} onBoard={trait.onBoard} />}
            className={`flex items-center rounded-l-game rounded-r-full bg-gradient-to-r py-1 pr-2 pl-1 transition-colors duration-150 hover:from-game-slate ${
              trait.active ? "w-full from-game-navy-hi to-game-navy/70 shadow-game-panel" : "w-[94%] from-game-navy/80 to-game-navy/40"
            }`}
          >
            <TraitBadge
              name={trait.name}
              iconUrl={trait.iconUrl}
              tier={trait.tier}
              count={trait.count}
              breakpoints={trait.breakpoints}
              tiers={trait.tiers}
              steps
              layout="stack"
              size={24}
            />
          </HoverCard>
        </li>
      ))}
    </ul>
  );
}

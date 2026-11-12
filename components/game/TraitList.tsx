import Image from "next/image";
import { Fragment } from "react";
import { reachedStep, type DemoTrait } from "@/lib/sets/trait-rows";
import { HoverCard } from "./HoverCard";
import { TraitInfo } from "./InfoCards";

/** A six-sided badge, point up. */
const HEX = "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)";

/**
 * The trait list down the left of the game screen. One row per trait on a
 * dark bar with rounded ends: a hexagon badge with the trait's glyph (bronze
 * with a dark glyph once the trait is on, grey when not), a small box with
 * the unit count, the name, and under it either the ladder of breakpoints
 * ("3 › 5 › 7", the reached step bright) or "1 / 2" (have / need) while the
 * trait is still off. Switched-on traits come first and their bars are wider
 * and brighter. Pointing at a row shows the trait's card.
 */
export function TraitList({ traits, spoken = false, emptyText }: { traits: DemoTrait[]; spoken?: boolean; emptyText?: string }) {
  return (
    <ul className="m-0 list-none space-y-1 p-0" aria-label={spoken ? "Your traits" : undefined}>
      {traits.length === 0 && emptyText && <li className="text-xs text-ink-muted">{emptyText}</li>}
      {traits.map((trait) => {
        const reached = reachedStep(trait.breakpoints, trait.count);
        return (
          <li key={trait.id}>
            <HoverCard
              card={<TraitInfo trait={trait} members={trait.members} count={trait.count} nextAt={trait.nextAt} onBoard={trait.onBoard} />}
              className={`flex items-center gap-1.5 rounded-r-full rounded-l-md py-1 pr-3 pl-1 hover:bg-game-slate ${
                trait.active ? "w-full bg-game-navy/90" : "w-11/12 bg-game-navy/60"
              }`}
            >
              <span
                style={{ clipPath: HEX }}
                className={`flex size-8 shrink-0 items-center justify-center ${trait.active ? "bg-game-bronze" : "bg-game-slate"}`}
              >
                {trait.iconUrl && (
                  <Image src={trait.iconUrl} alt="" width={18} height={18} className={trait.active ? "brightness-0" : "opacity-50"} />
                )}
              </span>
              <span className="flex size-5 shrink-0 items-center justify-center rounded-sm bg-game-deep text-xs font-bold tabular ring-1 ring-ink/15">
                {trait.count}
              </span>
              <span className="min-w-0 leading-tight">
                <span className={`block truncate text-sm font-bold ${trait.active ? "text-ink" : "text-ink-muted"}`}>{trait.name}</span>
                <span className="block text-xs tabular text-ink-muted">
                  {trait.active ? (
                    trait.breakpoints.map((n, i) => (
                      <Fragment key={n}>
                        {i > 0 && <span className="px-0.5 opacity-60">›</span>}
                        <span className={i === reached ? "font-bold text-ink" : ""}>{n}</span>
                      </Fragment>
                    ))
                  ) : (
                    <>
                      {trait.count} / {trait.nextAt ?? trait.breakpoints[0] ?? "?"}
                    </>
                  )}
                  {spoken && <span className="sr-only">{trait.active ? ", switched on" : ", not on yet"}</span>}
                </span>
              </span>
            </HoverCard>
          </li>
        );
      })}
    </ul>
  );
}

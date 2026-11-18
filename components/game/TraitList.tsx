"use client";

import { useLayoutEffect, useRef } from "react";
import type { DemoTrait } from "@/lib/sets/trait-rows";
import { HoverCard } from "./HoverCard";
import { TraitInfo } from "./InfoCards";
import { FRAMES, play } from "./motion";
import { TraitBadge } from "./TraitBadge";

/**
 * The trait list down the left of the game screen, in the game's order
 * (brightest tier first, then count). One row per trait on a dark bar with
 * rounded ends: the trait's badge in its tier colour (bronze, silver, gold,
 * prismatic, or unique; dark while off), the unit count, the name, and under
 * it the ladder of breakpoints ("3 › 5 › 7", the reached step bright).
 * Active traits' bars are wider and brighter. Pointing at a row shows the
 * trait's card. In the game screen picture's one-column layout (narrower
 * than 64rem) the rows fill a grid: on a tablet two columns of one-line rows
 * (the ladder beside the name), on a phone (under 32rem) two tight columns of
 * rows with the ladder under the name, as on a computer.
 *
 * When the units change (the practice round, a lesson's trait tracker), a
 * count that changes ticks, a trait that switches on pulses once, rows that
 * change place slide to their new place and a new row fades in (Web
 * Animations, none under reduced motion and none on the first drawing).
 */
export function TraitList({ traits, spoken = false, emptyText }: { traits: DemoTrait[]; spoken?: boolean; emptyText?: string }) {
  const list = useRef<HTMLUListElement | null>(null);
  const seen = useRef<Map<string, { top: number; count: number; active: boolean }> | null>(null);
  const signature = traits.map((t) => `${t.id}:${t.count}:${t.active ? 1 : 0}`).join("|");

  useLayoutEffect(() => {
    const root = list.current;
    if (!root) return;
    const before = seen.current;
    const now = new Map<string, { top: number; count: number; active: boolean }>();
    const rows = [...root.querySelectorAll<HTMLElement>(":scope > li[data-trait]")];
    for (const row of rows) {
      now.set(row.dataset.trait!, { top: row.offsetTop, count: Number(row.dataset.count), active: row.dataset.active === "1" });
    }
    seen.current = now;
    if (!before) return;
    for (const row of rows) {
      const id = row.dataset.trait!;
      const was = before.get(id);
      const is = now.get(id)!;
      if (!was) {
        play(row, [{ opacity: 0, transform: "translateX(-10px)" }, { opacity: 1, transform: "none" }], { speed: "base", id: "trait-in" });
        continue;
      }
      if (was.top !== is.top) {
        play(row, [{ transform: `translateY(${was.top - is.top}px)` }, { transform: "none" }], { speed: "move", id: "trait-move" });
      }
      if (was.count !== is.count) play(row.querySelector("[data-count]"), FRAMES.tick, { speed: "move", id: "trait-count" });
      if (!was.active && is.active) {
        play(
          row.querySelector("[data-glow]"),
          [
            { opacity: 0, transform: "scaleX(0.92)" },
            { opacity: 1, transform: "none", offset: 0.25 },
            { opacity: 0, transform: "none" },
          ],
          { speed: "move", id: "trait-on" },
        );
      }
    }
  }, [signature]);

  return (
    <ul
      ref={list}
      className="relative m-0 list-none space-y-1 p-0 @max-5xl/screen:grid @max-5xl/screen:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] @max-lg/screen:grid-cols-2 @max-5xl/screen:gap-1 @max-5xl/screen:space-y-0" aria-label={spoken ? "Your traits" : undefined}>
      {traits.length === 0 && emptyText && <li className="text-xs text-ink-muted">{emptyText}</li>}
      {traits.map((trait) => (
        <li key={trait.id} data-trait={trait.id} data-count={trait.count} data-active={trait.active ? "1" : "0"} className="relative">
          <HoverCard
            card={<TraitInfo trait={trait} members={trait.members} count={trait.count} nextAt={trait.nextAt} onBoard={trait.onBoard} />}
            className={`relative flex items-center rounded-l-game rounded-r-full bg-gradient-to-r py-1 pr-1.5 pl-1 @max-lg/screen:pr-1 @max-lg/screen:pl-0.5 transition-colors duration-fast hover:from-game-slate ${
              trait.active
                ? "w-full from-game-navy-hi via-game-navy/90 to-game-navy/50 shadow-game-panel ring-1 ring-ink/[0.07]"
                : "w-[96%] from-game-navy/70 to-game-navy/20 @max-lg/screen:w-full"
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
          {/* A light that sweeps the row once when the trait switches on (invisible otherwise). */}
          <span
            aria-hidden="true"
            data-glow
            className="pointer-events-none absolute inset-0 rounded-l-game rounded-r-full bg-gradient-to-r from-game-tier-gold/45 via-game-tier-gold/15 to-transparent opacity-0 ring-1 ring-game-tier-gold/60"
          />
        </li>
      ))}
    </ul>
  );
}

"use client";

import { useId, useState } from "react";
import { TraitBadge } from "@/components/game/TraitBadge";
import type { LobbyTrait } from "@/lib/matches/lobby";

/** Switched-on traits shown before "+N more". */
const TRAIT_CAP = 4;

/**
 * A player's traits in a lobby row: the first few switched-on ones as chips
 * (in the game's order), then a "+N more" button that opens every trait the
 * record lists in place: the rest of the active ones, then the inactive ones
 * on dark plates with "have/need" ("1/2"). "Show fewer" folds them again.
 * The traits wrap inside their own area, so the units below keep their
 * place across rows. Every chip opens the trait's card.
 */
export function LobbyTraits({ traits, placement }: { traits: LobbyTrait[]; placement: number }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const active = traits.filter((t) => t.active);
  const first = active.slice(0, TRAIT_CAP);
  const shown = open ? traits : first;
  const more = traits.length - first.length;
  return (
    <ul id={listId} aria-label={`Traits of the player in place ${placement}`} className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0">
      {shown.map((trait) => (
        <li
          key={trait.id}
          className={`inline-flex min-w-0 items-center rounded-full py-0.5 pr-2.5 pl-1 text-sm sm:py-1 sm:pr-3 sm:pl-1.5 ${
            trait.active ? "bg-sunken ring-1 ring-line-strong" : "bg-sunken/60"
          } ${open && !first.includes(trait) ? "animate-rise motion-reduce:animate-none" : ""}`}
        >
          <TraitBadge
            id={trait.id}
            name={trait.name}
            iconUrl={trait.iconUrl}
            tier={trait.tier}
            count={trait.numUnits}
            nextAt={trait.active ? undefined : trait.nextAt}
            size={20}
          />
        </li>
      ))}
      {more > 0 && (
        <li className="flex">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((o) => !o)}
            className="-my-1 inline-flex min-h-11 cursor-pointer items-center rounded-full px-2.5 text-sm font-bold text-ink-muted underline decoration-dotted underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {open ? "Show fewer" : `+${more} more`}
            <span className="sr-only">{open ? " traits" : ` traits (${traits.length - active.length} not switched on)`}</span>
          </button>
        </li>
      )}
    </ul>
  );
}

"use client";

import { useState } from "react";
import { HoverCard } from "@/components/game/HoverCard";
import { UnitInfo } from "@/components/game/InfoCards";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { CoinIcon } from "@/components/lesson/icons";
import { Button } from "@/components/ui/Button";
import type { TraitView, UnitView } from "@/lib/sets/catalog";

/**
 * The cheat sheet's Traits and Units sections. Each trait tile is a toggle:
 * while one is picked, units without that trait are greyed out below (still
 * readable and reachable) and a line says which trait is shown, with a
 * button to show all again. Picking the same trait again clears it. Trait
 * tiles show their units as portraits; unit tiles show one sharp portrait
 * per unit with its name and traits, and its card on hover or focus. The
 * data is built on the server from the set's catalogue.
 */
export function TraitsAndUnits({ traits, units }: { traits: TraitView[]; units: UnitView[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const byId = new Map(units.map((u) => [u.id, u]));
  const pickedTrait = traits.find((t) => t.id === picked) ?? null;
  const members = new Set(pickedTrait?.unitIds ?? []);
  const costs = [...new Set(units.map((u) => u.cost))].sort((a, b) => a - b);
  const toggle = (id: string) => setPicked((current) => (current === id ? null : id));

  return (
    <>
      <section id="traits" aria-labelledby="traits-heading" className="mt-14 scroll-mt-6">
        <h2 id="traits-heading" className="text-3xl">
          Traits
        </h2>
        <p className="mt-2 max-w-prose text-base text-ink-muted">
          A trait switches on when enough different units that share it are on your board. The numbers are how many
          units it takes: the first switches it on, later ones make it stronger. Two copies of the same unit count
          once. Pick a trait to pick out its units in the list below.
        </p>
        <ul className="mt-5 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {traits.map((trait) => {
            const on = trait.id === picked;
            const traitUnits = trait.unitIds.map((id) => byId.get(id)).filter((u): u is UnitView => Boolean(u));
            return (
              <li
                key={trait.id}
                className={`relative rounded-card p-4 shadow-card transition-colors duration-150 ${
                  on ? "bg-raised ring-2 ring-accent" : "bg-surface hover:bg-raised"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                  <h3 className="text-xl">
                    {/* The whole tile is this button's click area (the ::after layer). */}
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(trait.id)}
                      className="min-h-12 cursor-pointer text-left after:absolute after:inset-0 after:rounded-card after:content-['']"
                    >
                      {trait.name}
                    </button>
                  </h3>
                  <p className="flex items-center gap-1 font-display text-base text-accent">
                    {on && <span className="mr-1.5 font-sans text-xs font-bold text-ink">Picked</span>}
                    <span className="sr-only">Switches on at </span>
                    {trait.breakpoints.map((n, i) => (
                      <span key={n} className="flex items-center gap-1">
                        {i > 0 && (
                          <span aria-hidden="true" className="text-ink-muted">
                            ·
                          </span>
                        )}
                        {n}
                      </span>
                    ))}
                    <span className="sr-only"> units</span>
                  </p>
                </div>
                {trait.summary && <p className="mt-1 text-sm leading-snug text-ink-muted">{trait.summary}</p>}
                {trait.steps.length > 0 && (
                  <ul className="m-0 mt-2 list-none space-y-1 p-0 text-sm leading-snug">
                    {trait.steps.map((step, i) => (
                      <li key={`${step.units}-${i}`} className="flex gap-2">
                        <span className="font-display text-accent">{step.units}</span>
                        <span className="text-ink-muted">{step.text}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <ul
                  aria-label={`Units with ${trait.name}`}
                  onClick={() => toggle(trait.id)}
                  className="relative z-10 m-0 mt-3 flex cursor-pointer list-none flex-wrap gap-2 border-t border-line p-0 pt-3"
                >
                  {traitUnits.map((unit) => (
                    <li key={unit.id} title={unit.name}>
                      <UnitPortrait unit={unit} sizes="64px" edge className="size-8 rounded-full" />
                      <span className="sr-only">{unit.name}</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </section>

      <section id="units" aria-labelledby="units-heading" className="mt-14 scroll-mt-6">
        <h2 id="units-heading" className="text-3xl">
          Units
        </h2>
        <p className="mt-2 max-w-prose text-base text-ink-muted">
          Every unit by what it costs in the shop, with its traits. Point at a unit (or tab to it) to read its ability.
          Cheap units show up early and often; costly ones appear as your level goes up.
        </p>
        <div aria-live="polite">
          {pickedTrait && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface py-2 pr-2 pl-4 shadow-card">
              <p className="text-base">
                Showing units with <strong className="font-bold text-accent">{pickedTrait.name}</strong>
                <span className="text-ink-muted"> ({members.size}); the rest are greyed out.</span>
              </p>
              <Button variant="secondary" onClick={() => setPicked(null)}>
                Show all units
              </Button>
            </div>
          )}
        </div>
        {costs.map((cost) => {
          const group = units.filter((u) => u.cost === cost);
          return (
            <div key={cost} className="mt-7">
              <h3 className="flex items-center gap-2 text-xl">
                <span className="flex items-center gap-1 font-display text-accent">
                  <CoinIcon size={20} />
                  {cost}
                </span>
                gold units
                <span className="text-base font-normal text-ink-muted">({group.length})</span>
              </h3>
              <ul className="mt-3 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5">
                {group.map((unit) => {
                  const dim = pickedTrait !== null && !members.has(unit.id);
                  const hit = pickedTrait !== null && members.has(unit.id);
                  return (
                    <li key={unit.id}>
                      <HoverCard
                        focusable
                        label={pickedTrait ? `${unit.name}, ${hit ? "has" : "does not have"} ${pickedTrait.name}` : unit.name}
                        card={<UnitInfo unit={unit} />}
                        className={`flex h-full flex-col items-center gap-2 rounded-card bg-surface p-3 text-center shadow-card transition-[opacity,background-color] duration-200 hover:bg-raised ${
                          dim ? "opacity-70" : ""
                        } ${hit ? "ring-2 ring-accent" : ""}`}
                      >
                        <UnitPortrait
                          unit={unit}
                          sizes="256px"
                          edge
                          dim={dim}
                          className="aspect-square w-full max-w-32 rounded-lg"
                        />
                        <p className="text-base leading-tight font-bold">{unit.name}</p>
                        <p className="text-sm leading-snug text-ink-muted">{unit.traits.map((t) => t.name).join(" · ")}</p>
                      </HoverCard>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>
    </>
  );
}

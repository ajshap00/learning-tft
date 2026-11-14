"use client";

import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { HoverCard } from "@/components/game/HoverCard";
import { UnitInfo } from "@/components/game/InfoCards";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { ChevronDownIcon, CoinIcon } from "@/components/lesson/icons";
import { Button } from "@/components/ui/Button";
import { Collapse } from "@/components/ui/Collapse";
import { DotList } from "@/components/ui/DotList";
import { SectionHeading } from "@/components/ui/PageHeader";
import { StepHex, TraitHex } from "@/components/game/TraitBadge";
import type { TraitView, UnitView } from "@/lib/sets/catalog";
import { stepTiers, TIER_WORD } from "@/lib/sets/tiers";
import { traitAnchor, unitAnchor } from "@/lib/search/match";
import { bringIntoView, useOpenEntry } from "./open-entry";

/**
 * The cheat sheet's Traits and Units sections. Each trait tile is a toggle:
 * while one is picked, units without that trait are greyed out below (still
 * readable and reachable) and a line says which trait is shown, with a
 * button to show all again. Picking the same trait again clears it. Trait
 * tiles show their units as portraits; unit tiles show one sharp portrait
 * per unit with its name and traits, and its card on hover or focus. The
 * data is built on the server from the set's catalogue. On phones the page
 * would be very long, so the traits after the first few wait behind "Show all"
 * and each cost group after the first folds behind its heading's button
 * (CSS hides them below `sm`, so the server and browser agree); picking a
 * trait opens every group so its units show. A search result (or an address
 * like `#unit-…` or `#trait-…`) opens the group or list that holds its entry,
 * marks it and focuses it, which opens a unit's card.
 */

/** Trait tiles a phone shows before "Show all". */
const PHONE_TRAITS = 6;
export function TraitsAndUnits({
  traits,
  units,
  aside,
  learn,
}: {
  traits: TraitView[];
  units: UnitView[];
  /** Set to the right of each heading (which set the lists are from). */
  aside?: ReactNode;
  /** "Learn it" links under each heading's intro. */
  learn?: { traits?: ReactNode; units?: ReactNode };
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const byId = new Map(units.map((u) => [u.id, u]));
  const pickedTrait = traits.find((t) => t.id === picked) ?? null;
  const members = new Set(pickedTrait?.unitIds ?? []);
  const costs = [...new Set(units.map((u) => u.cost))].sort((a, b) => a - b);
  const toggle = (id: string) => setPicked((current) => (current === id ? null : id));
  const [allTraits, setAllTraits] = useState(false);
  // How the last press on a trait's member row was made: a tap on a portrait opens its card instead of picking the trait.
  const memberPointer = useRef("mouse");
  const [openCosts, setOpenCosts] = useState<Set<number>>(() => new Set(costs.slice(0, 1)));
  // The cost group a search result opened (then scrolled to): it opens at once, so the scroll lands right.
  const [jumped, setJumped] = useState<number | null>(null);
  const flipCost = (cost: number) => {
    setJumped(null);
    setOpenCosts((open) => {
      const next = new Set(open);
      if (!next.delete(cost)) next.add(cost);
      return next;
    });
  };
  // The entry a search result opened, marked until another is opened.
  const [lit, setLit] = useState<string | null>(null);

  useOpenEntry((anchor) => {
    const trait = traits.find((t) => traitAnchor(t.id) === anchor);
    const unit = trait ? undefined : units.find((u) => unitAnchor(u.id) === anchor);
    if (!trait && !unit) return;
    flushSync(() => {
      setLit(anchor);
      if (trait) setAllTraits(true);
      if (unit) {
        setJumped(unit.cost);
        setOpenCosts((open) => (open.has(unit.cost) ? open : new Set([...open, unit.cost])));
      }
    });
    bringIntoView(anchor, trait ? "button" : undefined);
  });

  return (
    <>
      <section id="traits" aria-labelledby="traits-heading" className="mt-16 scroll-mt-20">
        <SectionHeading
          id="traits-heading"
          title="Traits"
          aside={aside}
          intro="A trait switches on when enough different units that share it are on your board. The numbers are how many units it takes: the first switches it on, later ones make it stronger. Two copies of the same unit count once. Pick a trait to pick out its units in the list below."
        />
        {learn?.traits}
        <ul className="mt-5 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {traits.map((trait, index) => {
            const on = trait.id === picked;
            const tiers = stepTiers(trait);
            const traitUnits = trait.unitIds.map((id) => byId.get(id)).filter((u): u is UnitView => Boolean(u));
            return (
              <li
                key={trait.id}
                id={traitAnchor(trait.id)}
                className={`relative scroll-mt-20 rounded-card p-4 shadow-card transition-colors duration-150 ${
                  on || lit === traitAnchor(trait.id) ? "bg-raised ring-2 ring-accent" : "bg-surface hover:bg-raised"
                } ${!allTraits && !on && index >= PHONE_TRAITS ? "hidden sm:block" : ""}`}
              >
                <div className="flex items-center gap-3">
                  <TraitHex tier="inactive" iconUrl={trait.iconUrl} size={30} />
                  <h3 className="min-w-0 flex-1 text-xl">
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
                  {on && <span className="shrink-0 text-xs font-bold text-accent">Picked</span>}
                </div>
                {trait.steps.length === 0 && (
                  <p className="m-0 mt-2 flex flex-wrap items-center gap-1">
                    <span className="sr-only">
                      Steps: {trait.breakpoints.map((n, i) => `${n} units ${TIER_WORD[tiers[i]]}`).join(", ")}
                    </span>
                    {trait.breakpoints.map((n, i) => (
                      <StepHex key={n} units={n} tier={tiers[i]} size={22} />
                    ))}
                  </p>
                )}
                {trait.summary && <p className="mt-2 text-sm leading-snug text-ink-muted">{trait.summary}</p>}
                {trait.steps.length > 0 && (
                  <ul className="m-0 mt-2 list-none space-y-1.5 p-0 text-sm leading-snug">
                    {trait.steps.map((step, i) => {
                      const at = trait.breakpoints.indexOf(step.units);
                      return (
                        <li key={`${step.units}-${i}`} className="flex items-start gap-2">
                          <StepHex units={step.units} tier={tiers[at] ?? tiers[0] ?? "bronze"} size={20} />
                          <span className="text-ink-muted">
                            <span className="sr-only">
                              {step.units} units, {TIER_WORD[tiers[at] ?? tiers[0] ?? "bronze"]}:{" "}
                            </span>
                            {step.text}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <ul
                  aria-label={`Units with ${trait.name}`}
                  onPointerDownCapture={(event) => {
                    memberPointer.current = event.pointerType;
                  }}
                  onClick={(event) => {
                    const member = (event.target as Element).closest("li");
                    if (memberPointer.current !== "mouse" && member?.parentElement === event.currentTarget) return;
                    toggle(trait.id);
                  }}
                  className="relative z-10 m-0 mt-3 flex cursor-pointer list-none flex-wrap gap-2 border-t border-line p-0 pt-3"
                >
                  {/* Not Tab stops: the names are in the sr-only text, and the unit tiles below take focus. */}
                  {traitUnits.map((unit) => (
                    <li key={unit.id} title={unit.name}>
                      <UnitPortrait unit={unit} sizes="32px" quality={75} edge keyboard={false} className="size-8 rounded-full" />
                      <span className="sr-only">{unit.name}</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
        {traits.length > PHONE_TRAITS && (
          <button
            type="button"
            onClick={() => setAllTraits((v) => !v)}
            aria-expanded={allTraits}
            className="mt-3 min-h-12 cursor-pointer rounded-control bg-surface px-4 text-base font-bold text-ink shadow-card hover:bg-raised sm:hidden"
          >
            {allTraits ? "Show fewer traits" : `Show all ${traits.length} traits`}
          </button>
        )}
      </section>

      <section id="units" aria-labelledby="units-heading" className="mt-16 scroll-mt-20">
        <SectionHeading
          id="units-heading"
          title="Units"
          aside={aside}
          intro="Every unit by what it costs in the shop, with its traits. Point at a unit (or tab to it) to read its ability. Cheap units show up early and often; costly ones appear as your level goes up."
        />
        {learn?.units}
        <div aria-live="polite">
          {pickedTrait && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface py-2 pr-2 pl-4 shadow-card">
              <p className="text-base">
                Showing units with <strong className="font-bold text-accent">{pickedTrait.name}</strong>
                <span className="text-ink-muted"> ({members.size}); the rest are grayed out.</span>
              </p>
              <Button variant="secondary" onClick={() => setPicked(null)}>
                Show all units
              </Button>
            </div>
          )}
        </div>
        {costs.map((cost) => {
          const group = units.filter((u) => u.cost === cost);
          const open = pickedTrait !== null || openCosts.has(cost);
          return (
            <div key={cost} className="mt-7">
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-xl">
                  <span className="flex items-center gap-1 font-display text-accent">
                    <CoinIcon size={20} />
                    {cost}-cost
                  </span>
                  units
                  <span className="text-base font-normal text-ink-muted">({group.length})</span>
                </h3>
                {pickedTrait === null && (
                  <button
                    type="button"
                    onClick={() => flipCost(cost)}
                    aria-expanded={open}
                    aria-controls={`units-cost-${cost}`}
                    className="inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-1.5 rounded-control bg-surface px-4 text-base font-bold text-ink shadow-card hover:bg-raised sm:hidden"
                  >
                    {open ? "Hide" : "Show"}
                    <span className="sr-only"> {cost}-cost units</span>
                    <ChevronDownIcon size={16} className={`transition-transform duration-150 ease-snap ${open ? "rotate-180" : ""}`} />
                  </button>
                )}
              </div>
              {/* Phones fold each cost group open and shut; from sm every group shows. */}
              <Collapse open={open} openFrom="sm" instant={jumped === cost} id={`units-cost-${cost}`} className="pt-3">
                <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {group.map((unit) => {
                    const dim = pickedTrait !== null && !members.has(unit.id);
                    const hit = pickedTrait !== null && members.has(unit.id);
                    const marked = hit || lit === unitAnchor(unit.id);
                    return (
                      <li key={unit.id} id={unitAnchor(unit.id)} className="scroll-mt-20">
                        <HoverCard
                          focusable
                          label={pickedTrait ? `${unit.name}, ${hit ? "has" : "does not have"} ${pickedTrait.name}` : unit.name}
                          card={<UnitInfo unit={unit} />}
                          className={`flex h-full flex-col items-center gap-2 rounded-card bg-surface p-3 text-center shadow-card transition-[opacity,background-color] duration-200 hover:bg-raised ${
                            dim ? "opacity-80" : ""
                          } ${marked ? "ring-2 ring-accent" : ""}`}
                        >
                          <UnitPortrait
                            unit={unit}
                            sizes="112px"
                            edge
                            dim={dim}
                            className="aspect-square w-full max-w-28 rounded-lg"
                          />
                          <p className="text-base leading-tight font-bold">{unit.name}</p>
                          <DotList items={unit.traits.map((t) => t.name)} className="block text-sm leading-snug text-ink-muted" />
                        </HoverCard>
                      </li>
                    );
                  })}
                </ul>
              </Collapse>
            </div>
          );
        })}
      </section>
    </>
  );
}

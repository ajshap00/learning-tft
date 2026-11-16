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
import { unitCount } from "@/lib/format";
import { formOnlyTraits, memberName, type TraitView, type UnitView } from "@/lib/sets/catalog";
import { NO_UNIT_FILTER, filterUnits, isFiltering, type UnitFilter } from "@/lib/sets/unit-filter";
import { stepTiers, TIER_WORD } from "@/lib/sets/tiers";
import { traitAnchor, unitAnchor } from "@/lib/search/match";
import { bringIntoView, useOpenEntry } from "./open-entry";
import { SectionKind } from "./ReferenceTags";

/**
 * The cheat sheet's Traits and Units sections, connected. Each trait tile is a
 * toggle that sets the units' trait filter: while one is picked, only its
 * units show below and the tile links down to them. Picking the same trait
 * again clears it. The Units section has its own filter row (find by name,
 * trait or ability; a trait menu; cost chips), one line saying what is shown,
 * and a button to clear the filters (lib/sets/unit-filter). Trait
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
  const [filter, setFilter] = useState<UnitFilter>(NO_UNIT_FILTER);
  const picked = filter.trait;
  const byId = new Map(units.map((u) => [u.id, u]));
  const pickedTrait = traits.find((t) => t.id === picked) ?? null;
  const filtering = isFiltering(filter);
  const shownUnits = filterUnits(units, traits, filter);
  const shownIds = new Set(shownUnits.map((u) => u.id));
  const costs = [...new Set(units.map((u) => u.cost))].sort((a, b) => a - b);
  const toggle = (id: string) => setFilter((f) => ({ ...f, trait: f.trait === id ? null : id }));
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
        // A unit the filters hide comes back into the list first.
        if (!shownIds.has(unit.id)) setFilter(NO_UNIT_FILTER);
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
          eyebrow={<SectionKind kind="tool" />}
          intro="A trait switches on when enough different units that share it are on your board. The numbers are how many units it takes: the first switches it on, later ones make it stronger. Two copies of the same unit count once. Pick a trait to show only its units below."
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
                  {on && (
                    <a
                      href="#units"
                      className="relative z-10 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control px-2 text-sm font-bold text-accent underline underline-offset-2 hover:text-ink"
                    >
                      See its {unitCount(shownUnits.length)}
                      <span aria-hidden="true">↓</span>
                    </a>
                  )}
                </div>
                {trait.steps.length === 0 && (
                  <p className="m-0 mt-2 flex flex-wrap items-center gap-1">
                    <span className="sr-only">
                      Steps: {trait.breakpoints.map((n, i) => `${unitCount(n)} ${TIER_WORD[tiers[i]]}`).join(", ")}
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
                              {unitCount(step.units)}, {TIER_WORD[tiers[at] ?? tiers[0] ?? "bronze"]}:{" "}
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
                  {traitUnits.map((unit) => {
                    // A unit that has the trait only in one of its forms is named by that form ("Name (Form)").
                    const name = memberName(unit, trait.id);
                    return (
                      <li key={unit.id} title={name}>
                        <UnitPortrait unit={unit} sizes="32px" quality={75} edge keyboard={false} className="size-8 rounded-full" />
                        <span className="sr-only">{name}</span>
                      </li>
                    );
                  })}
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
          eyebrow={<SectionKind kind="tool" />}
          intro="Every unit by what it costs in the shop, with its traits. Point at a unit, tap it or tab to it to read its ability. Cheap units show up early and often; costly ones appear as your level goes up."
        />
        {learn?.units}
        {/* The filters: find by text, a trait menu and cost chips. They narrow the list; nothing is greyed out. */}
        <div role="group" aria-label="Filter the units" className="mt-5 grid grid-cols-2 gap-2 rounded-card bg-surface p-2 ring-1 ring-line sm:flex sm:flex-wrap sm:items-center sm:p-3">
          <label className="relative min-w-0 sm:w-56">
            <span className="sr-only">Find a unit by name, trait or ability</span>
            <input
              type="search"
              value={filter.text}
              onChange={(e) => setFilter((f) => ({ ...f, text: e.target.value }))}
              placeholder="Find a unit"
              autoComplete="off"
              spellCheck={false}
              className="block h-11 w-full rounded-control border-2 border-line-strong bg-sunken px-3 text-base text-ink placeholder:text-ink-muted hover:border-ink-muted [&::-webkit-search-cancel-button]:appearance-none"
            />
          </label>
          <label className="min-w-0 sm:w-48">
            <span className="sr-only">Trait</span>
            <select
              value={filter.trait ?? ""}
              onChange={(e) => setFilter((f) => ({ ...f, trait: e.target.value || null }))}
              className="block h-11 w-full cursor-pointer rounded-control border-2 border-line-strong bg-sunken px-3 text-base text-ink hover:border-ink-muted"
            >
              <option value="">Every trait</option>
              {traits.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <div role="group" aria-label="Cost" className="col-span-2 flex gap-1">
            {[null, ...costs].map((cost) => {
              const on = filter.cost === cost;
              return (
                <button
                  key={cost ?? "all"}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter((f) => ({ ...f, cost }))}
                  className={`inline-flex h-11 min-w-11 flex-1 cursor-pointer items-center justify-center gap-1 rounded-control px-2.5 text-sm font-bold transition-colors duration-fast ease-snap sm:flex-none ${
                    on ? "bg-ink text-surface" : "bg-sunken text-ink-muted hover:bg-raised hover:text-ink"
                  }`}
                >
                  {cost === null ? (
                    "All"
                  ) : (
                    <>
                      <CoinIcon size={14} />
                      {cost}
                      <span className="sr-only">-cost</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div aria-live="polite" className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-x-3">
          <p className="text-sm text-ink-muted tabular">
            {filtering ? (
              <>
                Showing {shownUnits.length} of {units.length} units
                {pickedTrait && (
                  <>
                    {" "}with <strong className="font-bold text-accent">{pickedTrait.name}</strong>
                  </>
                )}
                {filter.cost !== null && <> that cost {filter.cost}</>}
                {filter.text.trim() !== "" && <> matching &quot;{filter.text.trim()}&quot;</>}
              </>
            ) : (
              `${units.length} units`
            )}
          </p>
          {filtering && (
            <Button variant="ghost" onClick={() => setFilter(NO_UNIT_FILTER)}>
              Show all units
            </Button>
          )}
        </div>
        {filtering && shownUnits.length === 0 && (
          <p className="mt-3 rounded-card bg-surface p-4 text-base">No unit matches these filters.</p>
        )}
        {costs.map((cost) => {
          const group = units.filter((u) => u.cost === cost && shownIds.has(u.id));
          if (group.length === 0) return null;
          const open = filtering || openCosts.has(cost);
          return (
            <div key={cost} className="mt-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-xl">
                  <span className="flex items-center gap-1 font-display text-accent">
                    <CoinIcon size={20} />
                    {cost}-cost
                  </span>
                  units
                  <span className="text-base font-normal text-ink-muted">({group.length})</span>
                </h3>
                {!filtering && (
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
                <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6">
                  {group.map((unit) => {
                    const marked = lit === unitAnchor(unit.id);
                    // A unit in several forms (one per trait) says so here; its card names them.
                    const traitWords = [
                      ...unit.traits.map((t) => t.name),
                      ...(formOnlyTraits(unit).length > 0 ? [`${unit.forms?.length} other forms`] : []),
                    ];
                    return (
                      <li key={unit.id} id={unitAnchor(unit.id)} className="scroll-mt-20">
                        <HoverCard
                          focusable
                          label={`${unit.name}, ${unit.cost}-cost, ${traitWords.join(", ")}`}
                          card={<UnitInfo unit={unit} />}
                          className={`flex h-full flex-col items-center gap-1.5 rounded-card bg-surface p-2 text-center shadow-card transition-[background-color,translate] duration-fast ease-snap hover:-translate-y-0.5 hover:bg-raised sm:p-3 ${
                            marked ? "ring-2 ring-accent" : ""
                          }`}
                        >
                          <UnitPortrait unit={unit} sizes="96px" edge className="size-18 shrink-0 rounded-lg sm:size-24" />
                          <p className="text-sm leading-tight font-bold sm:text-base">{unit.name}</p>
                          <DotList items={traitWords} className="block text-xs leading-snug text-ink-muted sm:text-sm" />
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

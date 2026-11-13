"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { BAR_LINK, BAR_LINK_ON_WORDS, StickyBar, barLinkTone } from "@/components/guide/SectionNav";
import type { Strength } from "@/lib/boards/strength";
import { StrengthChip } from "./StrengthChip";

/** A play style as the chips need it (lib/boards/styles), in the page's order. */
export type BrowserStyle = { id: string; label: string; name: string; note?: string; boardIds: string[] };
/** A strength section (lib/boards/strength): its label, what it means, and its main boards in order. */
export type BrowserTier = { strength: Strength; meaning: string; boardIds: string[] };
/** One version of a board with variations: the main board first ("Main"), then each variation, with what it changes ("Rengar for Kog'Maw"). */
export type BrowserTab = { id: string; label: string; change?: string };

const PAGE = "/boards";
const ALL = "all";

/*
 * Where you are lives in the address: `?style=<style>` lights up a play
 * style (none: no highlight) and `#<board>` opens a board (a variation's id
 * opens its main board on that version). Reading it here, in the browser,
 * keeps the page static. Opening a board pushes a history entry, so links
 * and Back work; picking a style or a version replaces the entry, so Back
 * still leaves the board (or the page) in one step.
 */
const listeners = new Set<() => void>();
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("popstate", onChange);
  window.addEventListener("hashchange", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("popstate", onChange);
    window.removeEventListener("hashchange", onChange);
  };
}
const address = () => `${window.location.search}${window.location.hash}`;
const onServer = () => "";

function go(href: string, state: unknown = null, replace = false) {
  if (replace) window.history.replaceState(state, "", href);
  else window.history.pushState(state, "", href);
  for (const onChange of listeners) onChange();
}
const plainClick = (e: MouseEvent) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
/** Marks a history entry made by opening a board from the list, so "Back to all boards" can simply go back. */
const OPENED = { boardsOpened: true };

/**
 * The Boards page's browser: the play-style chips (All, then each style
 * with its count; wrapping chips at the top on phones, the sticky bar on
 * laptops and, on phones, once the chips scroll away), the Strong, Playable,
 * Niche and Not rated yet sections of summary tiles, and one board's full card at a time.
 * Picking a style lights up its boards in every section and greys out the
 * rest (still readable and clickable), like the cheat sheet's trait picker;
 * each section heading says how many of its boards match. A board with
 * variations shows a versions switch above its card. The page draws every
 * tile and card on the server and passes them in by board id; only the open
 * card is put on the page, so the cards cost nothing until opened.
 */
export function BoardsBrowser({
  styles,
  tiers,
  tiles,
  cards,
  tabs,
}: {
  styles: BrowserStyle[];
  tiers: BrowserTier[];
  tiles: Record<string, ReactNode>;
  cards: Record<string, ReactNode>;
  /** Versions of each main board that has variations, by main board id. */
  tabs: Record<string, BrowserTab[]>;
}) {
  const where = useSyncExternalStore(subscribe, address, onServer);
  const params = new URLSearchParams(where.split("#")[0]);
  const style = styles.find((s) => s.id === params.get("style")) ?? null;
  const matches = new Set(style?.boardIds ?? []);
  const hash = decodeURIComponent(where.split("#")[1] ?? "");
  const shownCard = Object.hasOwn(cards, hash) ? hash : null;
  // The open board is the main board; a variation's id opens its main board on that version.
  const open = shownCard ? (Object.keys(tabs).find((main) => tabs[main].some((t) => t.id === shownCard)) ?? shownCard) : null;
  const openTabs = open ? (tabs[open] ?? null) : null;
  const shownTab = openTabs?.find((t) => t.id === shownCard) ?? null;

  const listHref = (s: BrowserStyle | null) => (s ? `${PAGE}?style=${s.id}` : PAGE);
  const total = tiers.reduce((sum, t) => sum + t.boardIds.length, 0);

  const top = useRef<HTMLDivElement>(null);
  const last = useRef<string | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLUListElement>(null);
  // Phones show every style as wrapping chips at the top; the one-row bar slides in once they scroll away.
  const [pastChips, setPastChips] = useState(false);
  useEffect(() => {
    const el = chips.current;
    if (!el) return;
    const watch = new IntersectionObserver(([entry]) => setPastChips(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // Opening a board brings its card to the top and moves focus to it;
  // closing one brings its tile back into view and focuses it.
  useLayoutEffect(() => {
    const before = last.current;
    last.current = open;
    if (open && open !== before) {
      top.current?.scrollIntoView({ block: "start" });
      card.current?.focus({ preventScroll: true });
    } else if (!open && before) {
      const tile = document.querySelector<HTMLElement>(`[data-tile="${CSS.escape(before)}"]`);
      tile?.scrollIntoView({ block: "center" });
      tile?.focus({ preventScroll: true });
    }
  }, [open]);

  // A style lights up in place (nothing moves); picking the lit one again, or All, clears it.
  const pickStyle = (s: BrowserStyle | null) => go(listHref(s && s.id !== style?.id ? s : null), window.history.state, true);
  const openBoard = (id: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!plainClick(e)) return;
    e.preventDefault();
    go(`${listHref(style)}#${id}`, OPENED);
  };
  const close = () => {
    const state = window.history.state as typeof OPENED | null;
    if (state?.boardsOpened) window.history.back();
    else go(listHref(style));
  };
  const pickTab = (id: string) => go(`${listHref(style)}#${id}`, window.history.state, true);
  // Arrow keys move along the versions (and pick), Home and End jump to the ends.
  const tabKeys = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!openTabs) return;
    const i = openTabs.findIndex((t) => t.id === shownCard);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: openTabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const tab = openTabs[(next + openTabs.length) % openTabs.length];
    pickTab(tab.id);
    document.getElementById(`tab-${tab.id}`)?.focus();
  };

  const chipList = [
    { id: ALL, name: "All", note: undefined as string | undefined, count: total, s: null as BrowserStyle | null },
    ...styles.map((s) => ({ id: s.id, name: s.name, note: s.note, count: s.boardIds.length, s })),
  ];
  const current = style?.id ?? ALL;

  return (
    <>
      {/* Phones: every style at once, two to a row. */}
      <ul ref={chips} hidden={open !== null} aria-label="Light up a play style" className="m-0 mt-6 grid list-none grid-cols-2 gap-2 p-0 sm:hidden">
        {chipList.map((t) => {
          const on = t.id === current;
          return (
            <li key={t.id} className="flex min-w-0">
              <button
                type="button"
                onClick={() => pickStyle(t.s)}
                aria-pressed={on}
                className={`flex min-h-14 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-control px-3 py-2 text-left transition-colors duration-150 motion-reduce:transition-none ${
                  on ? "bg-ink text-surface" : "bg-surface text-ink shadow-card hover:bg-raised"
                }`}
              >
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="text-base font-bold">{t.name}</span>
                  {t.note && <span className={`text-xs font-bold ${on ? "opacity-75" : "text-ink-muted"}`}>{t.note}</span>}
                </span>
                <Count n={t.count} on={on} />
              </button>
            </li>
          );
        })}
      </ul>

      {/* Laptops: the sticky bar, always. Phones: the same bar fixed at the top once the chips are gone. Hidden while a board is open. */}
      {!open && (
        <StickyBar
          label="Light up a play style"
          current={current}
          position={`sm:sticky sm:top-2 sm:mt-6 sm:inset-x-auto sm:translate-y-0 sm:visible sm:opacity-100 max-sm:fixed max-sm:inset-x-4 max-sm:top-2 transition-[translate,opacity,visibility] duration-200 motion-reduce:transition-none ${
            pastChips ? "" : "max-sm:invisible max-sm:-translate-y-20 max-sm:opacity-0"
          }`}
        >
          {chipList.map((t) => {
            const on = t.id === current;
            return (
              <li key={t.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => pickStyle(t.s)}
                  data-bar-link={t.id}
                  aria-pressed={on}
                  className={`${BAR_LINK} cursor-pointer gap-2 ${barLinkTone(on)}`}
                >
                  {/* Two short lines ("Level 7 reroll" over "3-cost carry") so every style fits the bar on a laptop. */}
                  <span className="flex flex-col items-start leading-tight">
                    {/* With a second line under it, the underline sits close so it does not strike through that line. */}
                    <span className={on ? (t.note ? "underline decoration-accent decoration-[3px] underline-offset-[3px]" : BAR_LINK_ON_WORDS) : ""}>{t.name}</span>
                    {t.note && <span className="text-xs font-bold text-ink-muted">{t.note}</span>}
                  </span>
                  <Count n={t.count} on={on} />
                </button>
              </li>
            );
          })}
        </StickyBar>
      )}

      <div ref={top} className="scroll-mt-24">
        <div hidden={open !== null}>
          <div aria-live="polite">
            {style && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface py-2 pr-2 pl-4 shadow-card">
                <p className="m-0 text-base">
                  Lighting up <strong className="font-bold text-accent">{style.label}</strong>
                  <span className="text-ink-muted">
                    {" "}
                    ({style.boardIds.length} {style.boardIds.length === 1 ? "board" : "boards"}); the rest are greyed out.
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => pickStyle(null)}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-sunken px-4 text-base font-bold text-ink transition-colors duration-150 hover:bg-raised motion-reduce:transition-none"
                >
                  Show all boards
                </button>
              </div>
            )}
          </div>

          {tiers.map((tier, ti) => {
            const hits = tier.boardIds.filter((id) => matches.has(id)).length;
            const n = tier.boardIds.length;
            return (
              <section key={tier.strength} aria-labelledby={`tier-${tier.strength}`} className="mt-10 first:mt-6">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 id={`tier-${tier.strength}`} className="m-0 text-lg">
                    <StrengthChip strength={tier.strength} size="lg" />
                  </h2>
                  <p className="tabular m-0 text-base text-ink-muted">
                    {style ? (
                      <>
                        <strong className={`font-bold ${hits > 0 ? "text-accent" : "text-ink"}`}>{hits}</strong> of {n} {style.label}
                      </>
                    ) : (
                      `${n} ${n === 1 ? "board" : "boards"}`
                    )}
                  </p>
                </div>
                <p className="m-0 mt-1.5 max-w-prose text-base text-ink-muted">{tier.meaning}</p>
                <ul className="m-0 mt-4 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
                  {tier.boardIds.map((id, i) => {
                    const hit = style !== null && matches.has(id);
                    const dim = style !== null && !hit;
                    return (
                      <li key={id} className="flex min-w-0 motion-safe:animate-rise" style={{ animationDelay: `${Math.min(ti * 3 + i, 12) * 30}ms` }}>
                        <a
                          href={`${listHref(style)}#${id}`}
                          onClick={openBoard(id)}
                          data-tile={id}
                          data-lit={hit ? "" : undefined}
                          className={`group/tile flex w-full min-w-0 rounded-card p-4 no-underline shadow-card transition-[background-color,box-shadow,translate,opacity,filter] duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                            hit
                              ? "bg-raised ring-2 ring-accent"
                              : `bg-surface ring-1 ring-transparent hover:bg-raised hover:ring-line-strong ${dim ? "opacity-55 grayscale hover:opacity-90 focus-visible:opacity-100" : ""}`
                          }`}
                        >
                          {tiles[id]}
                          {style && <span className="sr-only">{hit ? `, ${style.label}` : `, not ${style.label}`}</span>}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        {open && (
          <div className="mt-6 motion-safe:animate-rise">
            <BackButton onClick={close} />
            {openTabs && (
              <div className="mt-4 rounded-card border border-line bg-sunken/60 p-3 sm:px-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <p id="versions-label" className="m-0 text-sm font-bold tracking-wide text-ink-muted uppercase">
                    {openTabs.length} versions
                  </p>
                  <div
                    role="tablist"
                    aria-labelledby="versions-label"
                    className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-surface p-1 ring-1 ring-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  >
                    {openTabs.map((t) => {
                      const on = t.id === shownCard;
                      return (
                        <button
                          key={t.id}
                          id={`tab-${t.id}`}
                          type="button"
                          role="tab"
                          aria-selected={on}
                          aria-controls="board-version"
                          tabIndex={on ? 0 : -1}
                          onClick={() => pickTab(t.id)}
                          onKeyDown={tabKeys}
                          className={`min-h-11 shrink-0 cursor-pointer rounded-full px-4 text-base font-bold whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none ${
                            on ? "bg-accent text-surface" : "text-ink-muted hover:bg-raised hover:text-ink"
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <p className="m-0 mt-2 text-base text-ink-muted">
                  {shownTab?.change ? (
                    <>
                      This version: <strong className="font-bold text-ink">{shownTab.change}</strong>. Same carry and play style as Main.
                    </>
                  ) : (
                    "Every version keeps the same carry and play style. Switch above to see what changes."
                  )}
                </p>
              </div>
            )}
            {/* Focus lands here when a board opens, so a screen reader starts at its card. */}
            <div
              ref={card}
              tabIndex={-1}
              {...(openTabs ? { id: "board-version", role: "tabpanel", "aria-labelledby": `tab-${shownCard}` } : {})}
              className="mt-4 outline-none"
            >
              {shownCard && cards[shownCard]}
            </div>
            <BackButton onClick={close} className="mt-6" />
          </div>
        )}
      </div>
    </>
  );
}

/** A style's board count as a small pill (yellow on the picked style). */
function Count({ n, on }: { n: number; on: boolean }) {
  return (
    <span className={`tabular flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold ${on ? "bg-accent text-surface" : "bg-sunken text-ink-muted"}`}>
      <span className="sr-only">, </span>
      {n}
      <span className="sr-only">{n === 1 ? " board" : " boards"}</span>
    </span>
  );
}

function BackButton({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-sunken px-4 text-base font-bold text-ink transition-colors duration-150 hover:bg-raised motion-reduce:transition-none ${className}`}
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 3 5 8l5 5" />
      </svg>
      Back to all boards
    </button>
  );
}

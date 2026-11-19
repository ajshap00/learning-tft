"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import {
  activeCount,
  clearPicks,
  facetOptions,
  facetWord,
  FILTER_KEYS,
  FILTER_WORDS,
  filtersFromQuery,
  matches,
  PICK_KEYS,
  PICK_WORDS,
  queryOf,
  tierSections,
  suggestionPool,
  type BoardTile,
  type FilterKey,
  type Filters,
} from "@/lib/boards/filters";
import type { RatedStrength } from "@/lib/boards/strength";
import { Button } from "@/components/ui/Button";
import { Collapse } from "@/components/ui/Collapse";
import { BoardDetails, prefetchBoard } from "./BoardDetails";
import { BoardSearch, findPick, PickIcon } from "./BoardSearch";
import { CompCard } from "./CompCard";
import { StrengthMeter, TIER_TEXT } from "./StrengthChip";
import { META_MEANING, META_WORD, STRENGTH_WORDS } from "@/lib/boards/tiers";

/**
 * One version of a board with variations: the main board first ("Main"), then each variation, with its label (its
 * name less the carry: "Blossom") and, only when it differs from the main board's, its own tier (owner, 2026-11-19).
 */
export type BrowserTab = { id: string; label: string; tier?: RatedStrength };

const PAGE = "/boards";

/*
 * Where you are lives in the address, read here in the browser so the page
 * stays static: the search and filters in the query (`?q=draven&style=
 * fast-9`, lib/boards/filters `queryOf`; the old `?style=` links still work,
 * and old `sort=` and `view=` links simply show the boards), and an open
 * board as `#<board>` (a variation's id opens its main board on that
 * version). Opening a board pushes a history entry, so links and Back work;
 * searching, filtering or switching version replace the entry.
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
/** Marks a history entry made by opening a board from the page, so closing it can simply go back. */
const OPENED = { boardsOpened: true };
/** How long the details panel stays drawn on close: its exit below runs for the base duration (200ms). */
const LEAVE_MS = 240;

/**
 * Shows its children once the box scrolls into view (one entrance per section; none with reduced motion or before the
 * script runs). The state lives on the box as `data-reveal` ("waiting", then "shown"), set straight on the element and
 * read by CSS, so the entrance never re-renders the tiles inside it (it used to cost two renders of every tile right
 * after the page loaded).
 */
function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.dataset.reveal = "shown";
      return;
    }
    el.dataset.reveal = "waiting";
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.dataset.reveal = "shown";
          watch.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return ref;
}

/**
 * The Boards page's browser. One calm view: the Meta row first (owner,
 * 2026-11-19: the patch's top boards, up to five, numbered 1 first, in the
 * Meta violet; hidden while a search or filter is on), then the other boards
 * with a full plan in Strong, Playable and Niche sections (lib/boards/filters
 * `tierSections`; owner, 2026-11-15: tier names shown, the numbers behind
 * them internal only). A Meta board shows in the Meta row only; while the row
 * is hidden it is back in its tier. Boards come in the order the server sends
 * (best average place first within a tier),
 * each a grid of square tiles (./CompCard). One tidy control bar, sticky at the top: a search box
 * that also suggests the boards' units and traits to pick as chips
 * (./BoardSearch) and a single Filters button (play style, difficulty,
 * emblem; picked values show as removable chips under the bar).
 * Picking a board opens its details in a wide panel over the page (all but
 * a strip of the page from laptop width, the whole screen below it; owner,
 * 2026-11-13: "only taking half the screen is unnecessary"): its full card,
 * loaded when the panel opens (./BoardDetails; the page carries only the
 * tiles, audit B-17), and the versions switch when it has variations, with
 * what each version changes.
 */
export function BoardsBrowser({
  tiles,
  mains,
  meta = [],
  tabs,
  meanings,
  dataVersion,
}: {
  /** One tile per board with a card (variations too), in page order; its tier name, no numbers (lib/boards/database `toTile`). */
  tiles: BoardTile[];
  /** The main boards that have a full card (meta-boards.json ids), in page order. */
  mains: string[];
  /**
   * The Meta row: up to five main boards' ids, best first (lib/boards/meta, worked out on the server; the order only,
   * no score). Shown above the tiers while no search or filter is on, and then left out of their tiers; empty: no row.
   */
  meta?: string[];
  /** Versions of each main board that has variations, by main board id. */
  tabs: Record<string, BrowserTab[]>;
  /** Each tier's one-line meaning (lib/boards/tiers), passed in so this bundle needs no strength rule. */
  meanings: Record<RatedStrength, string>;
  /** The version of the boards' detail data (lib/boards/detail `boardDetails`), part of each panel's data address. */
  dataVersion: string;
}) {
  const where = useSyncExternalStore(subscribe, address, onServer);
  const params = new URLSearchParams(where.split("#")[0]);
  const filters = filtersFromQuery(params);
  const hash = decodeURIComponent(where.split("#")[1] ?? "");
  // A board the page shows (a variation's id opens its main board on that version); anything else shows the list.
  const known = hash !== "" && (tiles.some((t) => t.cardId === hash) || Object.values(tabs).some((versions) => versions.some((t) => t.id === hash)));
  const addressCard = known ? hash : null;
  const open = addressCard ? (Object.keys(tabs).find((main) => tabs[main].some((t) => t.id === addressCard)) ?? addressCard) : null;

  // Closing keeps the panel drawn for a moment while it slides away (not under reduced motion), showing the
  // board it had; it is inert and hidden from assistive tech meanwhile, and the page is live again at once.
  const [was, setWas] = useState<{ open: string | null; card: string | null }>({ open, card: addressCard });
  const [leaving, setLeaving] = useState<{ open: string; card: string | null } | null>(null);
  if (was.open !== open || was.card !== addressCard) {
    setWas({ open, card: addressCard });
    const calm = typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setLeaving(!open && was.open && !calm ? { open: was.open, card: was.card } : null);
  }
  useEffect(() => {
    if (!leaving) return;
    const done = window.setTimeout(() => setLeaving(null), LEAVE_MS);
    return () => window.clearTimeout(done);
  }, [leaving]);

  const panelOpen = open ?? leaving?.open ?? null;
  const shownCard = open ? addressCard : (leaving?.card ?? null);
  const openTabs = panelOpen ? (tabs[panelOpen] ?? null) : null;
  const shownRecord = shownCard ? (tiles.find((r) => r.cardId === shownCard) ?? null) : null;
  const openRecord = panelOpen ? (tiles.find((r) => r.cardId === panelOpen) ?? shownRecord) : null;
  // The art behind the panel's header: the carry of the version on show.
  const bandArt = (shownRecord ?? openRecord)?.carry.splashUrl ?? null;

  const listHref = (f: Filters = filters) => `${PAGE}${queryOf(f)}`;
  const setFilters = (f: Filters) => go(listHref(f), window.history.state, true);

  // The main boards with a full plan, through the search and filters, in their tiers.
  const universe = mains.flatMap((id) => tiles.filter((r) => r.cardId === id).slice(0, 1));
  const shownCards = universe.filter((r) => matches(r, filters));
  const options = facetOptions(universe);
  const pool = suggestionPool(universe);
  const picked = activeCount(filters);
  const picks = PICK_KEYS.reduce((n, key) => n + filters[key].length, 0);
  const typed = filters.q.trim() !== "";
  const anyPicked = picked + picks > 0;
  // The Meta row (hidden while a search or filter is on): its boards show there only, not again in their tier.
  const metaCards = typed || anyPicked ? [] : meta.flatMap((id) => universe.filter((r) => r.cardId === id));
  const inMeta = new Set(metaCards.map((r) => r.cardId));
  const sections = tierSections(shownCards.filter((r) => !inMeta.has(r.cardId)));
  const total = universe.length;
  const count = shownCards.length;

  const openBoard = (id: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!plainClick(e)) return;
    e.preventDefault();
    go(`${listHref()}#${id}`, OPENED);
  };
  const close = () => {
    const state = window.history.state as typeof OPENED | null;
    if (state?.boardsOpened) window.history.back();
    else go(listHref());
  };
  const pickTab = (id: string) => go(`${listHref()}#${id}`, window.history.state, true);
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

  // The details panel: focus moves into it on open and back to the card (or row) on close; Escape closes it;
  // the page under it is inert and does not scroll.
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const last = useRef<string | null>(null);
  // The tile a board was opened from (focused when the panel opens), so focus goes back to it on close.
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const before = last.current;
    last.current = open;
    const root = document.documentElement;
    if (open) {
      // Lock the page under the panel; pad for the scrollbar that goes away so the page does not shift sideways.
      const gutter = window.innerWidth - root.clientWidth;
      root.style.overflow = "hidden";
      if (gutter > 0) root.style.paddingRight = `${gutter}px`;
      list.current?.setAttribute("inert", "");
      if (open !== before) {
        if (!before) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        panel.current?.scrollTo({ top: 0 });
        panel.current?.focus({ preventScroll: true });
      }
    } else {
      root.style.overflow = "";
      root.style.paddingRight = "";
      list.current?.removeAttribute("inert");
      if (before) focusTile(before, opener);
    }
    return () => {
      root.style.overflow = "";
      root.style.paddingRight = "";
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      // Escape with a unit, item, trait or augment card open closes only that card.
      if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector('[role="tooltip"]')) close();
      // Tab stays inside the panel: from its last control back to its first, and the other way round.
      if (e.key === "Tab" && panel.current) {
        const focusable = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"]), input, select')].filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const lastEl = focusable[focusable.length - 1];
        const inside = panel.current.contains(document.activeElement);
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current || !inside)) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && (document.activeElement === lastEl || !inside)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const filterDialog = useRef<HTMLDialogElement>(null);

  // The picked-filter chips fold open and shut (ui/Collapse). While the row folds away after "Clear all" or
  // the last chip, it keeps showing the chips it had, so it shrinks instead of emptying at once.
  const [lastPicked, setLastPicked] = useState<Filters | null>(anyPicked ? filters : null);
  if (anyPicked && JSON.stringify(lastPicked) !== JSON.stringify(filters)) setLastPicked(filters);
  const chips = anyPicked ? filters : lastPicked;

  return (
    <>
      <div ref={list}>
        {/* The one control bar: search and Filters. Sticky on every screen. */}
        <div className="sticky top-2 z-30 mt-8 flex items-center gap-1.5 rounded-card bg-surface/90 p-1.5 gloss backdrop-blur-md">
          <BoardSearch filters={filters} pool={pool} noun={["board", "boards"]} onChange={setFilters} />
          <button
            type="button"
            onClick={() => filterDialog.current?.showModal()}
            aria-haspopup="dialog"
            className={`inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-control px-3 text-body font-bold transition-colors duration-fast motion-reduce:transition-none ${
              picked ? "bg-ink text-surface" : "text-ink hover:bg-raised"
            }`}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M2.5 4.5h13M5 9h8M7.5 13.5h3" />
            </svg>
            Filters
            {picked > 0 && (
              <span className="tabular flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-micro text-on-accent">
                <span className="sr-only">, </span>
                {picked}
                <span className="sr-only"> picked</span>
              </span>
            )}
          </button>
        </div>

        {/* Picked units and traits (from the search box), then picked filters, each removable. */}
        <Collapse open={anyPicked}>
          {chips && (
            <ul aria-label="Picked filters" className="m-0 flex list-none flex-wrap items-center gap-2 p-0 pt-3">
              {PICK_KEYS.flatMap((key) =>
                chips[key].map((value) => {
                  const known = findPick(pool, key, value);
                  return (
                    <li key={`${key}-${value}`}>
                      <button
                        type="button"
                        onClick={() => setFilters({ ...filters, [key]: filters[key].filter((v) => v !== value) })}
                        className="group/chip inline-flex min-h-11 cursor-pointer items-center rounded-full"
                      >
                        {/* The pill keeps its 36px look; the button around it is the 44px touch target. */}
                        <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-raised pr-2 pl-1 text-sm font-bold text-ink transition-colors duration-fast group-hover/chip:bg-line motion-reduce:transition-none">
                          <PickIcon kind={key} name={known?.name ?? value} face={known?.face} size={28} />
                          <span className="sr-only">Remove {PICK_WORDS[key].toLowerCase()}: </span>
                          {known?.name ?? value}
                          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <path d="m4 4 6 6M10 4l-6 6" />
                          </svg>
                        </span>
                      </button>
                    </li>
                  );
                }),
              )}
              {FILTER_KEYS.flatMap((key) =>
                (chips[key] as string[]).map((value) => (
                  <li key={`${key}-${value}`}>
                    <button
                      type="button"
                      onClick={() => setFilters({ ...filters, [key]: (filters[key] as string[]).filter((v) => v !== value) })}
                      className="group/chip inline-flex min-h-11 cursor-pointer items-center rounded-full"
                    >
                      <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-raised pr-2 pl-3 text-sm font-bold text-ink transition-colors duration-fast group-hover/chip:bg-line motion-reduce:transition-none">
                        <span className="sr-only">Remove {FILTER_WORDS[key]}: </span>
                        {facetWord(universe, key, value)}
                        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <path d="m4 4 6 6M10 4l-6 6" />
                        </svg>
                      </span>
                    </button>
                  </li>
                )),
              )}
              <li>
                <button type="button" onClick={() => setFilters(clearPicks(filters))} className="min-h-11 cursor-pointer px-2 text-sm font-bold text-ink-muted underline underline-offset-4 hover:text-ink">
                  Clear all
                </button>
              </li>
            </ul>
          )}
        </Collapse>

        {/* The count, under the bar and the picked chips, so it reads as the result of them. */}
        <p aria-live="polite" className="tabular m-0 mt-3 text-small text-ink-muted">
          {count === total ? `${total} boards` : `${count} of ${total} boards`}
        </p>

        {/* The Meta row: a shortcut to the patch's top boards, in order; hidden while a search or filter is on (the tiers show the results). */}
        {metaCards.length > 0 && (
          <Section
            id="meta"
            ordered
            first
            heading={
              <>
                <StrengthMeter strength="strong" className="h-3.5 text-meta [&>span]:w-1" />
                {META_WORD}
              </>
            }
            meaning={META_MEANING} records={metaCards} tabs={tabs} hrefFor={(id) => `${listHref()}#${id}`} onOpen={openBoard} onIntent={(id) => void prefetchBoard(id, dataVersion).catch(() => {})} />
        )}
        {sections.map((section, n) => (
          <Section
            key={section.tier}
            id={section.tier}
            first={metaCards.length === 0 && n === 0}
            heading={
              <>
                <StrengthMeter strength={section.tier} className={`h-3.5 ${TIER_TEXT[section.tier]} [&>span]:w-1`} />
                {STRENGTH_WORDS[section.tier]}
              </>
            }
            meaning={meanings[section.tier]}
            records={section.boards}
            tabs={tabs}
            hrefFor={(id) => `${listHref()}#${id}`}
            onOpen={openBoard}
            onIntent={(id) => void prefetchBoard(id, dataVersion).catch(() => {})}
          />
        ))}
        {shownCards.length === 0 && (
          // A real empty state, with the way out as buttons (audit B-12).
          <div className="mt-6 flex flex-col items-start gap-4 rounded-card bg-surface p-5 gloss sm:p-6">
            <div>
              <h2 className="m-0 text-h3">
                No boards match{typed ? <> “<span className="break-words">{filters.q.trim()}</span>”</> : null}
                {anyPicked ? (typed ? " with these filters" : " these filters") : ""}.
              </h2>
              <p className="m-0 mt-1 max-w-prose text-body text-ink-muted">
                {typed ? "The search looks in board names, units, traits and play styles. Try a unit or trait name, or clear it to see every board." : "Remove a filter to see more boards."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {typed && (
                <Button variant="secondary" onClick={() => setFilters({ ...filters, q: "" })}>
                  Clear search
                </Button>
              )}
              {anyPicked && (
                <Button variant={typed ? "quiet" : "secondary"} onClick={() => setFilters(clearPicks(filters))}>
                  Clear filters
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      <FilterDialog dialogRef={filterDialog} filters={filters} options={options} records={universe} onChange={setFilters} matching={(f) => universe.filter((r) => matches(r, f)).length} />

      {/*
        The details panel: from the right over the dimmed page, the whole screen below laptop width, then all
        but a strip of the page (4rem) up to 72rem wide (audit B-22: a side panel, with the page plainly in sight
        beside it; 72rem still gives the card the 64rem it needs to set the board beside its items and traits). It slides in a little and fades (the slow duration; it leaves in the
        base one, which LEAVE_MS waits for; instant under reduced motion).
      */}
      {panelOpen && (
        <div className={`fixed inset-0 z-40 flex justify-end ${leaving ? "pointer-events-none" : ""}`} {...(leaving ? { inert: true, "aria-hidden": true } : {})}>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={close}
            className={`absolute inset-0 cursor-default bg-sunken/80 backdrop-blur-[2px] transition-opacity starting:opacity-0 ${leaving ? "opacity-0 duration-base ease-glide" : "duration-slow ease-snap"}`}
          />
          <div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="panel-title"
            tabIndex={-1}
            className={`relative flex h-full w-full flex-col overflow-y-auto overscroll-contain bg-paper shadow-elevation-overlay outline-none transition-[translate,opacity] starting:translate-x-8 starting:opacity-0 lg:w-[calc(100vw-4rem)] lg:max-w-[72rem] lg:border-l lg:border-line ${leaving ? "translate-x-8 opacity-0 duration-base ease-glide" : "duration-slow ease-snap"}`}
          >
            {/*
              The board's own art behind the panel's header (atmosphere): its carry's splash, darkened (40% art under a
              paper fade from 40% to solid, so even white art behind the first line of text, a third of the way down,
              adds under 14% light: ink-muted keeps 5:1) and fading into the panel's ground, so each board feels
              distinct while the words on it keep AA. It scrolls away with the content; a new version's art fades in
              (instant under reduced motion).
            */}
            {bandArt && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden">
                <Image
                  key={bandArt}
                  src={bandArt}
                  alt=""
                  fill
                  quality={75}
                  sizes="(min-width: 1024px) min(72rem, calc(100vw - 4rem)), 100vw"
                  className="object-cover object-[50%_20%] opacity-40 transition-opacity duration-slow ease-snap starting:opacity-0"
                />
                <div className="absolute inset-0 bg-linear-to-b from-paper/40 via-paper/80 to-paper" />
              </div>
            )}
            <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line/60 bg-paper/75 px-4 py-2 backdrop-blur-md sm:px-6">
              <button
                type="button"
                onClick={close}
                className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-sunken px-4 text-body font-bold text-ink transition-colors duration-fast hover:bg-raised motion-reduce:transition-none"
              >
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 3 5 8l5 5" />
                </svg>
                All boards
              </button>
              <p id="panel-title" className="m-0 min-w-0 flex-1 truncate text-body font-bold text-ink">
                {/* The version on show, so the line always names the board under it. */}
                {shownRecord?.name ?? openRecord?.name ?? "Board"}
              </p>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                title="Close (Esc)"
                className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors duration-fast hover:bg-raised hover:text-ink motion-reduce:transition-none"
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="m4.5 4.5 9 9M13.5 4.5l-9 9" />
                </svg>
              </button>
            </div>
            <div className="relative flex flex-col gap-4 px-4 pt-3 pb-10 sm:px-6 sm:pt-12">
              {openTabs && (
                // The version switch.
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <p id="versions-label" className="m-0 text-small font-bold text-ink-muted">
                      {openTabs.length} versions
                    </p>
                    {/* The row scrolls, so it clips past its 4px padding: each tab's focus ring sits 1px out (3px + 1px fits). */}
                    <div role="tablist" aria-labelledby="versions-label" className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-surface p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                            className={`min-h-11 shrink-0 cursor-pointer rounded-full px-4 text-body font-bold whitespace-nowrap transition-colors focus-visible:outline-offset-1 duration-fast motion-reduce:transition-none ${
                              on ? "bg-ink text-surface" : "text-ink-muted hover:bg-raised hover:text-ink"
                            }`}
                          >
                            {t.label}
                            {/* A version in another tier than Main: its meter and word, in the tab's own text colour (no new colour pair). */}
                            {t.tier && (
                              <span className="ml-2 inline-flex items-center gap-1 text-small font-bold">
                                <StrengthMeter strength={t.tier} />
                                <span className="sr-only">Strength right now: </span>
                                {STRENGTH_WORDS[t.tier]}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
              {/* Switching version fades the new board in (instant under reduced motion). */}
              <div
                key={shownCard}
                {...(openTabs ? { id: "board-version", role: "tabpanel", "aria-labelledby": `tab-${shownCard}` } : {})}
                className="flex flex-col gap-4 transition-opacity duration-base ease-snap starting:opacity-0"
              >
                {shownCard && <BoardDetails id={shownCard} version={dataVersion} />}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Puts focus back on a closed board's tile: the one it was opened from when that is still on the page, else its
 * tile or row.
 */
function focusTile(id: string, opener: { current: HTMLElement | null }) {
  const from = opener.current?.isConnected && opener.current.dataset.tile === id ? opener.current : null;
  opener.current = null;
  (from ?? document.querySelector<HTMLElement>(`[data-tile="${CSS.escape(id)}"], [href$="#${CSS.escape(id)}"]`))?.focus({ preventScroll: false });
}

/** One section (a tier, or the Meta row): its heading and meaning, then its cards, rising in once as the section scrolls into view. */
function Section({
  id,
  first,
  heading,
  meaning,
  ordered = false,
  records,
  tabs,
  hrefFor,
  onOpen,
  onIntent,
}: {
  /** The heading's id stem (`section-<id>`): a tier, or "meta". */
  id: string;
  /** The page's first section: its first tiles are on the first screen, so their art loads at once. */
  first: boolean;
  heading: ReactNode;
  meaning: string;
  /** The Meta row: a numbered list, each tile with its place (1 first). */
  ordered?: boolean;
  records: BoardTile[];
  tabs: Record<string, BrowserTab[]>;
  hrefFor: (id: string) => string;
  onOpen: (id: string) => (e: MouseEvent<HTMLAnchorElement>) => void;
  /** Pointing at a tile starts loading its board early. */
  onIntent: (id: string) => void;
}) {
  const ref = useInView<HTMLElement>();
  const List = ordered ? "ol" : "ul";
  return (
    // The same plain heading for every section (a meter in the tier's colour, or the Meta violet, and its word), a quiet line beside it. Only the Meta row is numbered.
    <section ref={ref} aria-labelledby={`section-${id}`} className="group/reveal mt-10 first-of-type:mt-7 sm:mt-12 sm:first-of-type:mt-8">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={`section-${id}`} className="m-0 flex items-center gap-2 text-h3">
          {heading}
        </h2>
        <p className="m-0 text-small text-ink-muted">{meaning}</p>
      </div>
      {/* Square tiles (./CompCard): more columns as the screen widens, never wider tiles. One column below 360px, where two tiles are too small for their words. */}
      <List className="m-0 mt-5 grid list-none grid-cols-1 gap-3 p-0 min-[360px]:grid-cols-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
        {records.map((r, i) => {
          const cardId = r.cardId!;
          return (
            <li
              key={r.id}
              className="flex min-w-0 group-data-[reveal=waiting]/reveal:opacity-0 motion-safe:group-data-[reveal=shown]/reveal:animate-rise"
              style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
            >
              <CompCard record={r} eager={first && i < 2} place={ordered ? i + 1 : undefined} versions={tabs[cardId]?.length ?? 0} href={hrefFor(cardId)} onOpen={onOpen(cardId)} onIntent={() => onIntent(cardId)} />
            </li>
          );
        })}
      </List>
    </section>
  );
}

/**
 * The Filters panel: one group per filter, each value a toggle with its count; a sheet from the bottom on
 * phones. Each count is how many boards that value would show with the search and the other filters as
 * they are (values within one filter are either-or, so its own picks are left out); a value that would show
 * none is greyed out and cannot be picked, unless it is already on (audit B-14).
 */
function FilterDialog({
  dialogRef,
  filters,
  options,
  records,
  onChange,
  matching,
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  filters: Filters;
  options: Record<FilterKey, { value: string; count: number }[]>;
  records: BoardTile[];
  onChange: (f: Filters) => void;
  matching: (f: Filters) => number;
}) {
  const toggle = (key: FilterKey, value: string) => {
    const now = filters[key] as string[];
    onChange({ ...filters, [key]: now.includes(value) ? now.filter((v) => v !== value) : [...now, value] });
  };
  const n = matching(filters);
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="filters-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) dialogRef.current?.close();
      }}
      className="m-auto w-full max-w-2xl rounded-card bg-paper p-0 text-ink shadow-elevation-overlay backdrop:bg-sunken/75 max-sm:mb-0 max-sm:max-h-[85dvh] max-sm:max-w-none max-sm:rounded-b-none sm:max-h-[85dvh] motion-dialog"
    >
      <div className="flex max-h-[inherit] flex-col">
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
          <h2 id="filters-title" className="m-0 text-xl">
            Filters
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close filters"
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-raised hover:text-ink"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="m4.5 4.5 9 9M13.5 4.5l-9 9" />
            </svg>
          </button>
        </div>
        <div className="flex flex-col gap-5 overflow-y-auto px-5 pb-4">
          {FILTER_KEYS.map((key) =>
            options[key].length > 0 ? (
              <fieldset key={key} className="m-0 border-0 p-0">
                <legend className="mb-2 p-0 text-sm font-bold tracking-wide text-ink-muted uppercase">{FILTER_WORDS[key]}</legend>
                <div className="flex flex-wrap gap-2">
                  {options[key].map(({ value }) => {
                    const on = (filters[key] as string[]).includes(value);
                    const count = matching({ ...filters, [key]: [value] });
                    const none = count === 0 && !on;
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={on}
                        disabled={none}
                        onClick={() => toggle(key, value)}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-full px-3.5 text-small font-bold transition-colors duration-fast motion-reduce:transition-none ${
                          on ? "cursor-pointer bg-ink text-surface" : none ? "cursor-not-allowed bg-transparent text-ink-muted ring-1 ring-line ring-inset" : "cursor-pointer bg-surface text-ink hover:bg-raised"
                        }`}
                      >
                        {facetWord(records, key, value)}
                        <span className={`tabular ${on ? "opacity-70" : "text-ink-muted"}`}>{count}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ) : null,
          )}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
          <Button variant="quiet" onClick={() => onChange({ ...filters, style: [], difficulty: [], emblem: [] })}>
            Clear all
          </Button>
          <Button onClick={() => dialogRef.current?.close()}>
            Show {n} {n === 1 ? "result" : "results"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

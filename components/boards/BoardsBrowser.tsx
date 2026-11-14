"use client";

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
  SORTS,
  sortRecords,
  suggestionPool,
  type FilterKey,
  type Filters,
  type MasterRecord,
  type Sort,
} from "@/lib/boards/filters";
import { STRENGTH_ORDER, type RatedStrength } from "@/lib/boards/strength";
import { Collapse } from "@/components/ui/Collapse";
import { BoardSearch, findPick, PickIcon } from "./BoardSearch";
import { CompareView } from "./CompareView";
import { CompCard } from "./CompCard";
import { CompNumbers } from "./CompNumbers";
import { SortMenu } from "./SortMenu";
import { StrengthChip } from "./StrengthChip";

/** One version of a board with variations: the main board first ("Main"), then each variation, with what it changes ("Rengar for Kog'Maw"). */
export type BrowserTab = { id: string; label: string; change?: string };

const PAGE = "/boards";

/*
 * Where you are lives in the address, read here in the browser so the page
 * stays static: the search, filters and sort in the query (`?q=draven&style=
 * fast-9&sort=winRate`, lib/boards/filters `queryOf`; the old `?style=` links
 * still work), the Compare view as `view=compare`, and an open board as
 * `#<board>` (a variation's id opens its main board on that version).
 * Opening a board pushes a history entry, so links and Back work; searching,
 * filtering, sorting, switching view or version replace the entry.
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
/** How long the details panel stays drawn on close: its exit below runs for the base duration (220ms). */
const LEAVE_MS = 240;

/** Shows its children once the box scrolls into view (one entrance per section; none with reduced motion or before the script runs). */
function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [state, setState] = useState<"server" | "waiting" | "shown">("server");
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setState("shown");
      return;
    }
    setState("waiting");
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState("shown");
          watch.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, state] as const;
}

/**
 * The Boards page's browser. One calm default view: the boards with a full
 * plan in Strong, Playable and Niche sections, each a grid of
 * compact cards (./CompCard). One tidy control bar, sticky at the top: a
 * search box that also suggests the boards' units and traits to pick as
 * chips (./BoardSearch), a single Filters button (play style, difficulty, emblem;
 * picked values show as removable chips under the bar)
 * and a sort menu (./SortMenu). "Compare" swaps the grid for every comp in the meta
 * database as one sortable table of our consensus numbers (./CompareView).
 * Picking a board opens its details in a wide panel over the page (all but
 * a strip of the page from laptop width, the whole screen below it; owner,
 * 2026-11-13: "only taking half the screen is unnecessary"): its full card
 * (drawn on the server and passed in by board id, so it costs nothing until
 * opened), the versions switch when it has variations, and its consensus
 * numbers (./CompNumbers).
 */
export function BoardsBrowser({
  records,
  mains,
  cards,
  tabs,
  meanings,
}: {
  /** Every rated comp in the meta database, in rank order (the page leaves comps with no play numbers out). */
  records: MasterRecord[];
  /** The saved main boards that have a full card (meta-boards.json ids). */
  mains: string[];
  cards: Record<string, ReactNode>;
  /** Versions of each main board that has variations, by main board id. */
  tabs: Record<string, BrowserTab[]>;
  meanings: Record<RatedStrength, string>;
}) {
  const where = useSyncExternalStore(subscribe, address, onServer);
  const params = new URLSearchParams(where.split("#")[0]);
  const filters = filtersFromQuery(params);
  const sort: Sort = (SORTS as readonly string[]).includes(params.get("sort") ?? "") ? (params.get("sort") as Sort) : "rank";
  const view = params.get("view") === "compare" ? "compare" : "cards";
  const hash = decodeURIComponent(where.split("#")[1] ?? "");
  const addressCard = Object.hasOwn(cards, hash) ? hash : null;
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
  const shownTab = openTabs?.find((t) => t.id === shownCard) ?? null;
  const shownRecord = shownCard ? (records.find((r) => r.cardId === shownCard) ?? null) : null;
  const openRecord = panelOpen ? (records.find((r) => r.cardId === panelOpen) ?? shownRecord) : null;

  const listHref = (f: Filters = filters, s: Sort = sort, v: "cards" | "compare" = view) => `${PAGE}${queryOf(f, s, v)}`;
  const setFilters = (f: Filters) => go(listHref(f), window.history.state, true);

  // The card boards (main boards with a full plan) and every comp, each through the search and filters.
  const cardRecords = mains.flatMap((id) => records.filter((r) => r.cardId === id).slice(0, 1));
  const shownCards = sortRecords(cardRecords.filter((r) => matches(r, filters)), sort);
  const shownAll = sortRecords(records.filter((r) => matches(r, filters)), sort);
  const universe = view === "compare" ? records : cardRecords;
  const options = facetOptions(universe);
  const pool = suggestionPool(universe);
  const picked = activeCount(filters);
  const picks = PICK_KEYS.reduce((n, key) => n + filters[key].length, 0);
  const total = view === "compare" ? records.length : cardRecords.length;
  const count = view === "compare" ? shownAll.length : shownCards.length;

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
        panel.current?.scrollTo({ top: 0 });
        panel.current?.focus({ preventScroll: true });
      }
    } else {
      root.style.overflow = "";
      root.style.paddingRight = "";
      list.current?.removeAttribute("inert");
      if (before) document.querySelector<HTMLElement>(`[data-tile="${CSS.escape(before)}"], [href$="#${CSS.escape(before)}"]`)?.focus({ preventScroll: false });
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
  const anyPicked = picked + picks > 0;
  const [lastPicked, setLastPicked] = useState<Filters | null>(anyPicked ? filters : null);
  if (anyPicked && JSON.stringify(lastPicked) !== JSON.stringify(filters)) setLastPicked(filters);
  const chips = anyPicked ? filters : lastPicked;

  return (
    <>
      <div ref={list}>
        {/* The view switch and the count. */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="View" className="inline-flex rounded-full bg-surface p-1 shadow-card">
            {(["cards", "compare"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => go(listHref(filters, sort, v), window.history.state, true)}
                className={`min-h-11 cursor-pointer rounded-full px-4 text-base font-bold transition-colors duration-150 motion-reduce:transition-none ${
                  view === v ? "bg-ink text-surface" : "text-ink-muted hover:text-ink"
                }`}
              >
                {v === "cards" ? "Boards" : "Compare"}
              </button>
            ))}
          </div>
          <p aria-live="polite" className="tabular m-0 text-base text-ink-muted">
            {count === total ? `${total} ${view === "compare" ? "comps" : "boards"}` : `${count} of ${total} ${view === "compare" ? "comps" : "boards"}`}
          </p>
        </div>

        {/* The one control bar: search, Filters, sort. Sticky on every screen. */}
        <div className="sticky top-2 z-30 mt-3 flex items-center gap-1.5 rounded-card bg-surface/90 p-1.5 shadow-card backdrop-blur-md">
          <BoardSearch filters={filters} pool={pool} noun={view === "compare" ? ["comp", "comps"] : ["board", "boards"]} onChange={setFilters} />
          <button
            type="button"
            onClick={() => filterDialog.current?.showModal()}
            aria-haspopup="dialog"
            className={`inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-control px-3 text-base font-bold transition-colors duration-150 motion-reduce:transition-none ${
              picked ? "bg-ink text-surface" : "text-ink hover:bg-raised"
            }`}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M2.5 4.5h13M5 9h8M7.5 13.5h3" />
            </svg>
            <span className="max-sm:sr-only">Filters</span>
            {picked > 0 && (
              <span className="tabular flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs text-on-accent">
                <span className="sr-only">, </span>
                {picked}
                <span className="sr-only"> picked</span>
              </span>
            )}
          </button>
          <SortMenu sort={sort} onSort={(s) => go(listHref(filters, s), window.history.state, true)} />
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
                        <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-raised pr-2 pl-1 text-sm font-bold text-ink transition-colors duration-150 group-hover/chip:bg-line motion-reduce:transition-none">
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
                      <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-raised pr-2 pl-3 text-sm font-bold text-ink transition-colors duration-150 group-hover/chip:bg-line motion-reduce:transition-none">
                        <span className="sr-only">Remove {FILTER_WORDS[key]}: </span>
                        {facetWord(records, key, value)}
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

        {view === "cards" ? (
          <>
            {STRENGTH_ORDER.map((strength) => {
              const inTier = shownCards.filter((r) => r.strength === strength);
              if (inTier.length === 0) return null;
              return <Tier key={strength} strength={strength} meaning={meanings[strength]} records={inTier} tabs={tabs} hrefFor={(id) => `${listHref()}#${id}`} onOpen={openBoard} />;
            })}
            {shownCards.length === 0 && <p className="mt-10 text-base text-ink-muted">No boards match. Clear a filter or the search, or open Compare to look through every comp.</p>}
          </>
        ) : (
          <CompareView records={shownAll} sort={sort} onSort={(s) => go(listHref(filters, s), window.history.state, true)} hrefFor={(id) => `${listHref()}#${id}`} onOpen={openBoard} />
        )}
      </div>

      <FilterDialog dialogRef={filterDialog} filters={filters} options={options} records={universe} onChange={setFilters} matching={(f) => universe.filter((r) => matches(r, f)).length} />

      {/*
        The details panel: from the right over the dimmed page, the whole screen below laptop width, then all
        but a strip of the page (4rem, 6rem from xl, up to 90rem wide: wider only stretched the reading lines) so the board, item cards and traits get
        room and the page behind stays in sight. It slides in a little and fades (the slow duration; it leaves in the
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
            className={`relative flex h-full w-full flex-col overflow-y-auto overscroll-contain bg-paper shadow-lift outline-none transition-[translate,opacity] starting:translate-x-8 starting:opacity-0 lg:w-[calc(100vw-4rem)] lg:border-l lg:border-line xl:w-[calc(100vw-6rem)] xl:max-w-[90rem] ${leaving ? "translate-x-8 opacity-0 duration-base ease-glide" : "duration-slow ease-snap"}`}
          >
            <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line/60 bg-paper/90 px-4 py-2 backdrop-blur-md sm:px-6">
              <button
                type="button"
                onClick={close}
                className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-sunken px-4 text-base font-bold text-ink transition-colors duration-150 hover:bg-raised motion-reduce:transition-none"
              >
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 3 5 8l5 5" />
                </svg>
                All boards
              </button>
              <p id="panel-title" className="m-0 min-w-0 flex-1 truncate text-base font-bold text-ink">
                {/* The version on show, so the line always names the board under it. */}
                {shownRecord?.name ?? openRecord?.name ?? "Board"}
              </p>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                title="Close (Esc)"
                className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors duration-150 hover:bg-raised hover:text-ink motion-reduce:transition-none"
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="m4.5 4.5 9 9M13.5 4.5l-9 9" />
                </svg>
              </button>
            </div>
            <div className="flex flex-col gap-4 px-4 pt-3 pb-10 sm:px-6">
              {openTabs && (
                // The switch and its one line share a row when there is room, so the board comes up sooner.
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <p id="versions-label" className="m-0 text-sm font-bold tracking-wide text-ink-muted uppercase">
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
                            className={`min-h-11 shrink-0 cursor-pointer rounded-full px-4 text-base font-bold whitespace-nowrap transition-colors focus-visible:outline-offset-1 duration-150 motion-reduce:transition-none ${
                              on ? "bg-accent text-on-accent" : "text-ink-muted hover:bg-raised hover:text-ink"
                            }`}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <p className="m-0 text-base text-ink-muted">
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
              {/* Switching version fades the new board in (instant under reduced motion). */}
              <div
                key={shownCard}
                {...(openTabs ? { id: "board-version", role: "tabpanel", "aria-labelledby": `tab-${shownCard}` } : {})}
                className="flex flex-col gap-4 transition-opacity duration-base ease-snap starting:opacity-0"
              >
                {shownCard && cards[shownCard]}
                {shownRecord && <CompNumbers record={shownRecord} headingId={`numbers-${shownRecord.id}`} />}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** One strength section: its chip, count and meaning, then its cards, rising in once as the section scrolls into view. */
function Tier({
  strength,
  meaning,
  records,
  tabs,
  hrefFor,
  onOpen,
}: {
  strength: RatedStrength;
  meaning: string;
  records: MasterRecord[];
  tabs: Record<string, BrowserTab[]>;
  hrefFor: (id: string) => string;
  onOpen: (id: string) => (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const [ref, state] = useInView<HTMLElement>();
  return (
    <section ref={ref} aria-labelledby={`tier-${strength}`} className="mt-12 first-of-type:mt-8">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={`tier-${strength}`} className="m-0 text-lg">
          <StrengthChip strength={strength} />
        </h2>
        <p className="m-0 text-base text-ink-muted">{meaning}</p>
      </div>
      <ul className="m-0 mt-5 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {records.map((r, i) => {
          const id = r.cardId!;
          return (
            <li
              key={r.id}
              className={`flex min-w-0 ${state === "waiting" ? "opacity-0" : state === "shown" ? "motion-safe:animate-rise" : ""}`}
              style={state === "shown" ? { animationDelay: `${Math.min(i, 8) * 45}ms` } : undefined}
            >
              <a
                href={hrefFor(id)}
                onClick={onOpen(id)}
                data-tile={id}
                className="group/tile flex w-full min-w-0 overflow-hidden rounded-card bg-surface no-underline shadow-card transition-[background-color,translate,box-shadow] duration-fast ease-snap hover:-translate-y-0.5 hover:bg-raised hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <CompCard record={r} versions={tabs[id]?.length ?? 0} />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The Filters panel: one group per filter, each value a toggle with its count; a sheet from the bottom on phones. */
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
  records: MasterRecord[];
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
      className="m-auto w-full max-w-2xl rounded-card bg-paper p-0 text-ink shadow-lift backdrop:bg-sunken/75 max-sm:mb-0 max-sm:max-h-[85dvh] max-sm:max-w-none max-sm:rounded-b-none sm:max-h-[85dvh] motion-dialog"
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
                  {options[key].map(({ value, count }) => {
                    const on = (filters[key] as string[]).includes(value);
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(key, value)}
                        className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-3.5 text-sm font-bold transition-colors duration-150 motion-reduce:transition-none ${
                          on ? "bg-ink text-surface" : "bg-surface text-ink hover:bg-raised"
                        }`}
                      >
                        {facetWord(records, key, value)}
                        <span className={`tabular text-xs ${on ? "opacity-70" : "text-ink-muted"}`}>{count}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ) : null,
          )}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={() => onChange({ ...filters, style: [], difficulty: [], emblem: [] })}
            className="min-h-11 cursor-pointer px-1 text-base font-bold text-ink-muted underline underline-offset-4 hover:text-ink"
          >
            Clear all
          </button>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="inline-flex min-h-12 cursor-pointer items-center rounded-full bg-primary px-5 text-base font-bold text-on-primary transition-colors duration-150 hover:bg-primary-strong motion-reduce:transition-none"
          >
            Show {n} {n === 1 ? "result" : "results"}
          </button>
        </div>
      </div>
    </dialog>
  );
}

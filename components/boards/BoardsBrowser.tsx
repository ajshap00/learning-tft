"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { BAR_LINK, BAR_LINK_ON_WORDS, StickyBar, barLinkTone } from "@/components/guide/SectionNav";

/** A style group as the bar and the list need it (lib/boards/styles), in the page's order. */
export type BrowserGroup = { id: string; label: string; name: string; note?: string; boardIds: string[] };
/** One tab on a board with variations: the main board first ("Main"), then each variation ("Variation: Rengar for Kog'Maw"). */
export type BrowserTab = { id: string; label: string };

const PAGE = "/boards";
const ALL = "all";

/*
 * Where you are lives in the address: `?style=<group>` picks a group (none:
 * all boards) and `#<board>` opens a board (a variation's id opens its main
 * board on that tab). Reading it here, in the browser, keeps the page static;
 * picking a group or a board pushes a history entry, so links and Back work;
 * switching tabs replaces the entry, so Back still leaves the board.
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
/** Marks a history entry made by opening a board from the list, so "Back to the list" can simply go back. */
const OPENED = { boardsOpened: true };

/**
 * The Boards page's browser: the sticky style bar (All boards, then each
 * style group with its count), the boards of the picked group as summary
 * tiles (all groups, one section each, under "All boards"), and one board's
 * full card at a time; a board with variations shows them as tabs above its
 * card. The page draws every tile and card on the server and passes them in
 * by board id; only the picked group's tiles and the open card are put on
 * the page, so the cards cost nothing until opened.
 */
export function BoardsBrowser({
  groups,
  total,
  tiles,
  cards,
  tabs,
}: {
  groups: BrowserGroup[];
  total: number;
  tiles: Record<string, ReactNode>;
  cards: Record<string, ReactNode>;
  /** Tabs of each main board that has variations, by main board id. */
  tabs: Record<string, BrowserTab[]>;
}) {
  const where = useSyncExternalStore(subscribe, address, onServer);
  const params = new URLSearchParams(where.split("#")[0]);
  const group = groups.find((g) => g.id === params.get("style")) ?? null;
  const hash = decodeURIComponent(where.split("#")[1] ?? "");
  const shownCard = Object.hasOwn(cards, hash) ? hash : null;
  // The open board is the main board; a variation's id opens its main board on that tab.
  const open = shownCard ? (Object.keys(tabs).find((main) => tabs[main].some((t) => t.id === shownCard)) ?? shownCard) : null;
  const openTabs = open ? (tabs[open] ?? null) : null;

  const listHref = (g: BrowserGroup | null) => (g ? `${PAGE}?style=${g.id}` : PAGE);
  const shown = group ? [group] : groups;

  const top = useRef<HTMLDivElement>(null);
  const last = useRef<string | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLUListElement>(null);
  // Phones show every group as wrapping chips at the top; the one-row bar slides in once they scroll away.
  const [pastChips, setPastChips] = useState(false);
  useEffect(() => {
    const el = chips.current;
    if (!el) return;
    const watch = new IntersectionObserver(([entry]) => setPastChips(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // Opening a board brings its card to the top, under the bar, and moves focus to it;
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

  // A new group starts at its top when the bar is already stuck.
  const pickGroup = (g: BrowserGroup | null) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!plainClick(e)) return;
    e.preventDefault();
    go(listHref(g));
    if (top.current && top.current.getBoundingClientRect().top < 80) top.current.scrollIntoView({ block: "start" });
  };
  const openBoard = (id: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!plainClick(e)) return;
    e.preventDefault();
    go(`${listHref(group)}#${id}`, OPENED);
  };
  const close = () => {
    const state = window.history.state as typeof OPENED | null;
    if (state?.boardsOpened) window.history.back();
    else go(listHref(group));
  };
  const pickTab = (id: string) => go(`${listHref(group)}#${id}`, window.history.state, true);
  // Arrow keys move along the tabs (and pick), Home and End jump to the ends.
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

  const bar = [
    { id: ALL, name: "All boards", note: undefined as string | undefined, count: total, g: null as BrowserGroup | null },
    ...groups.map((g) => ({ id: g.id, name: g.name, note: g.note, count: g.boardIds.length, g })),
  ];
  const current = group?.id ?? ALL;
  const backLabel = group ? `Back to ${group.label}` : "Back to all boards";

  return (
    <>
      {/* Phones: every group at once, two to a row. */}
      <ul ref={chips} aria-label="Board styles" className="m-0 mt-6 grid list-none grid-cols-2 gap-2 p-0 sm:hidden">
        {bar.map((t) => {
          const on = t.id === current;
          return (
            <li key={t.id} className="flex min-w-0">
              <a
                href={listHref(t.g)}
                onClick={pickGroup(t.g)}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-14 w-full min-w-0 items-center justify-between gap-2 rounded-control px-3 py-2 no-underline transition-colors duration-150 motion-reduce:transition-none ${
                  on ? "bg-ink text-surface" : "bg-surface text-ink shadow-card hover:bg-raised"
                }`}
              >
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="text-base font-bold">{t.name}</span>
                  {t.note && <span className={`text-xs font-bold ${on ? "opacity-75" : "text-ink-muted"}`}>{t.note}</span>}
                </span>
                <span className={`tabular flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold ${on ? "bg-accent text-surface" : "bg-sunken text-ink-muted"}`}>
                  <span className="sr-only">, </span>
                  {t.count}
                  <span className="sr-only">{t.count === 1 ? " board" : " boards"}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>

      {/* Laptops: the sticky bar, always. Phones: the same bar fixed at the top once the chips are gone. */}
      <StickyBar
        label="Board styles"
        current={current}
        position={`sm:sticky sm:top-2 sm:mt-6 sm:inset-x-auto sm:translate-y-0 sm:visible sm:opacity-100 max-sm:fixed max-sm:inset-x-4 max-sm:top-2 transition-[translate,opacity,visibility] duration-200 motion-reduce:transition-none ${
          pastChips ? "" : "max-sm:invisible max-sm:-translate-y-20 max-sm:opacity-0"
        }`}
      >
        {bar.map((t) => {
          const on = t.id === current;
          return (
            <li key={t.id} className="shrink-0">
              <a
                href={listHref(t.g)}
                onClick={pickGroup(t.g)}
                data-bar-link={t.id}
                aria-current={on ? "page" : undefined}
                className={`${BAR_LINK} gap-2 ${barLinkTone(on)}`}
              >
                {/* Two short lines ("Level 7 reroll" over "3-cost carry") so every group fits the bar on a laptop. */}
                <span className="flex flex-col items-start leading-tight">
                  {/* With a second line under it, the underline sits close so it does not strike through that line. */}
                  <span className={on ? (t.note ? "underline decoration-accent decoration-[3px] underline-offset-[3px]" : BAR_LINK_ON_WORDS) : ""}>{t.name}</span>
                  {t.note && <span className="text-xs font-bold text-ink-muted">{t.note}</span>}
                </span>
                <span className={`tabular flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs ${on ? "bg-accent text-surface" : "bg-sunken text-ink-muted"}`}>
                  <span className="sr-only">, </span>
                  {t.count}
                  <span className="sr-only">{t.count === 1 ? " board" : " boards"}</span>
                </span>
              </a>
            </li>
          );
        })}
      </StickyBar>

      <div ref={top} className="scroll-mt-24">
        <div hidden={open !== null}>
          {shown.map((g, gi) => (
            <section key={g.id} aria-labelledby={`style-${g.id}`} className="mt-8 first:mt-6">
              <h2 id={`style-${g.id}`} className="m-0 flex items-baseline gap-2 text-xl sm:text-2xl">
                {g.label}
                <span className="tabular text-base font-normal text-ink-muted">
                  {g.boardIds.length} {g.boardIds.length === 1 ? "board" : "boards"}
                </span>
              </h2>
              <ul className="m-0 mt-3 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
                {g.boardIds.map((id, i) => (
                  <li key={id} className="flex min-w-0 motion-safe:animate-rise" style={{ animationDelay: `${Math.min(gi * 2 + i, 12) * 30}ms` }}>
                    <a
                      href={`${listHref(group)}#${id}`}
                      onClick={openBoard(id)}
                      data-tile={id}
                      className="group/tile flex w-full min-w-0 rounded-card bg-surface p-4 no-underline shadow-card ring-1 ring-transparent transition-[background-color,box-shadow,translate] duration-150 hover:-translate-y-0.5 hover:bg-raised hover:ring-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                    >
                      {tiles[id]}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {open && (
          <div className="mt-6 motion-safe:animate-rise">
            <BackButton label={backLabel} onClick={close} />
            {openTabs && (
              <div role="tablist" aria-label="Versions of this board" className="mt-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-card bg-sunken p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                      className={`min-h-11 shrink-0 rounded-control px-4 text-base font-bold whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none ${
                        on ? "bg-surface text-ink shadow-card" : "text-ink-muted hover:bg-raised hover:text-ink"
                      }`}
                    >
                      <span className={on ? BAR_LINK_ON_WORDS : ""}>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {/* Focus lands here when a board opens, so a screen reader starts at its card. */}
            <div
              ref={card}
              tabIndex={-1}
              {...(openTabs ? { id: "board-version", role: "tabpanel", "aria-labelledby": `tab-${shownCard}` } : {})}
              className={`${openTabs ? "mt-3" : "mt-4"} outline-none`}
            >
              {shownCard && cards[shownCard]}
            </div>
            <BackButton label={backLabel} onClick={close} className="mt-6" />
          </div>
        )}
      </div>
    </>
  );
}

function BackButton({ label, onClick, className = "" }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-sunken px-4 text-base font-bold text-ink transition-colors duration-150 hover:bg-raised motion-reduce:transition-none ${className}`}
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 3 5 8l5 5" />
      </svg>
      {label}
    </button>
  );
}

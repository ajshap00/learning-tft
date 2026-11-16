"use client";

import { useEffect, useRef } from "react";

/** The event a search result sends to open an entry on the page (its anchor in `detail`). */
const OPEN_EVENT = "cheat-sheet:open";

/**
 * Opens an entry on the cheat sheet from a search result: the address gets
 * the entry's anchor (so Back and shared links work) and the section that
 * holds it is told directly, since picking the same result twice changes no
 * address and fires no `hashchange`.
 */
export function openEntry(anchor: string) {
  if (window.location.hash !== `#${anchor}`) window.history.pushState(null, "", `#${anchor}`);
  window.dispatchEvent(new CustomEvent<string>(OPEN_EVENT, { detail: anchor }));
}

/** The event that opens the section bar's search, with a kind chip picked (`detail`: a lib/search filter id). */
export const SEARCH_EVENT = "cheat-sheet:search";

/**
 * Opens the section bar's search (components/guide/CheatSheetSearch) with one kind picked: the Units and
 * TFT words sections send their readers to the page's one search instead of keeping boxes of their own.
 */
export function openSearch(filter: string) {
  window.dispatchEvent(new CustomEvent<string>(SEARCH_EVENT, { detail: filter }));
}

/**
 * Lets a section open its own entries: `handle` gets every anchor asked for
 * (from a search result, a changed address, or the address the page arrived
 * with) and opens it when it is one of its own. It runs once per request.
 */
export function useOpenEntry(handle: (anchor: string) => void) {
  const latest = useRef(handle);
  useEffect(() => {
    latest.current = handle;
  });
  useEffect(() => {
    const fromHash = () => {
      const anchor = decodeURIComponent(window.location.hash.slice(1));
      if (anchor) latest.current(anchor);
    };
    const fromEvent = (event: Event) => latest.current((event as CustomEvent<string>).detail);
    // After the first paint, so a section can apply its state at once (flushSync) for an arriving address.
    const first = window.requestAnimationFrame(fromHash);
    window.addEventListener("hashchange", fromHash);
    window.addEventListener(OPEN_EVENT, fromEvent);
    return () => {
      window.cancelAnimationFrame(first);
      window.removeEventListener("hashchange", fromHash);
      window.removeEventListener(OPEN_EVENT, fromEvent);
    };
  }, []);
}

/**
 * Brings an opened entry into view and gives it keyboard focus, which opens
 * its card where it has one. Call after the state that shows it has been
 * applied (flushSync). `focus` defaults to the entry's first focusable part.
 */
export function bringIntoView(anchor: string, focus?: string) {
  const el = document.getElementById(anchor);
  if (!el) return;
  // An instant jump: a smooth scroll would still be moving while the focused card opens, and cards close or move on scroll.
  // To the top, just under the sticky section bar (the entry's scroll margin): a unit's card then opens below
  // the tile, never up over the bar's search and section links (audit C-12).
  el.scrollIntoView({ block: "start", behavior: "instant" });
  const target = el.matches("[tabindex], button, a[href]") ? el : el.querySelector<HTMLElement>(focus ?? "[tabindex], button, a[href]");
  if (!target) return;
  // A moment later: after the jump, a mouse left resting where the result was may open the card of
  // whatever is now under it (after the hover delay); focusing after that delay makes the opened entry's card win.
  window.setTimeout(() => target.focus({ preventScroll: true }), FOCUS_DELAY);
}

/** A little more than the hover card's opening delay (components/game/HoverCard OPEN_DELAY). */
const FOCUS_DELAY = 200;

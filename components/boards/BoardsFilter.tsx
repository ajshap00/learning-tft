"use client";

import { useEffect, useMemo, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { SectionNav } from "@/components/guide/SectionNav";

/** What the filter and the jump bar need of each board (the cards themselves arrive already drawn). */
export type FilterBoard = { id: string; name: string; popularity: number; goodFirst: boolean };

const FIRST_HREF = "/boards?show=first";
const ALL_HREF = "/boards";

/* The filter lives in the address (?show=first). Reading it here, in the browser, keeps the page static. */
const listeners = new Set<() => void>();
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("popstate", onChange);
  };
}
const askedFirst = () => new URLSearchParams(window.location.search).get("show") === "first";
const onServer = () => false;

/**
 * The filter ("All boards" / "Good first boards"), the sticky jump bar
 * (shared with the cheat sheet) and the list around the cards. The page
 * draws every card once, on the server; with "Good first boards" picked the
 * other cards are hidden (the page gives each other card's `li` the class
 * `group-data-[first-only]/boards:hidden`). Picking a filter updates the address without a
 * reload. Without JavaScript every board shows. With fewer than two good
 * first boards the filter is left out.
 */
export function BoardsFilter({ boards, children }: { boards: FilterBoard[]; children: ReactNode }) {
  const asked = useSyncExternalStore(subscribe, askedFirst, onServer);
  const firstCount = boards.filter((b) => b.goodFirst).length;
  const firstOnly = asked && firstCount > 1;

  const sections = useMemo(
    () =>
      (firstOnly ? boards.filter((b) => b.goodFirst) : boards).map((b) => ({
        id: b.id,
        label: b.name,
        number: b.popularity,
        mark: b.goodFirst ? "good first board" : undefined,
      })),
    [boards, firstOnly],
  );

  // A direct visit to ?show=first#a-board lands before the other cards hide; land on the board again once they have.
  useEffect(() => {
    if (firstOnly && window.location.hash) document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView();
  }, [firstOnly]);

  const pick = (href: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    window.history.pushState(null, "", href);
    for (const onChange of listeners) onChange();
  };

  const filters = [
    { href: ALL_HREF, label: "All boards", on: !firstOnly, count: boards.length },
    { href: FIRST_HREF, label: "Good first boards", on: firstOnly, count: firstCount },
  ];

  return (
    <>
      {/* The filter earns its place only when there are several good first boards to narrow down to. */}
      {firstCount > 1 && (
        <nav id="boards" aria-label="Which boards to show" className="mt-10 flex flex-wrap gap-2">
          {filters.map((f) => (
            <a
              key={f.href}
              href={f.href}
              onClick={pick(f.href)}
              aria-current={f.on ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-base font-bold transition-colors duration-150 motion-reduce:transition-none ${
                f.on ? "bg-ink text-surface" : "bg-sunken text-ink hover:bg-raised"
              }`}
            >
              {/* The same green dot marks good first boards in the jump bar. */}
              {f.href === FIRST_HREF && <span aria-hidden="true" className="size-2 rounded-full bg-correct" />}
              {f.label}
              <span className={`tabular text-sm ${f.on ? "opacity-70" : "text-ink-muted"}`}>{f.count}</span>
            </a>
          ))}
        </nav>
      )}

      {/* Stays on screen while scrolling the cards, so any board is one tap away. */}
      <SectionNav label="Jump to a board" wrap sections={sections} />

      <ul
        data-first-only={firstOnly ? "" : undefined}
        className="group/boards mt-8 grid list-none gap-8 p-0"
        aria-label={firstOnly ? "Good first boards, most popular first" : "Boards, most popular first"}
      >
        {children}
      </ul>
    </>
  );
}

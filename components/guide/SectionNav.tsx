"use client";

import { createContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useScrollFade } from "@/components/ui/useScrollFade";

/** A section of the page: its id, its link's words and, optionally, a small decorative icon before them. */
export type Section = { id: string; label: string; icon?: ReactNode };

/**
 * What the bar tells the search in its start slot: on phones the search is an icon until pressed, then its
 * field takes the whole bar (`searching`) and the section links step aside until it closes.
 */
export const SectionBarSearch = createContext<{ searching: boolean; setSearching: (on: boolean) => void }>({
  searching: false,
  setSearching: () => {},
});

/** The Top link at the bar's end: 44px, icon only, the word kept for screen readers and a tooltip. */
const END_LINK =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink-muted no-underline transition-colors duration-fast hover:bg-raised hover:text-ink focus-visible:-outline-offset-3";

/**
 * One sticky bar for a long page (the cheat sheet): the page's search first
 * (`search`, a client component in the start slot; its results drop from the
 * bar), then "On this page", a slim table of contents, then Top. It sticks to
 * the top of the window while you scroll, so the search, every section and
 * the top are one press away. Quieter than the content on purpose: no tile,
 * just the page ground (nearly opaque, so nothing reads through) with a
 * hairline under it, small muted links and one yellow bar under the section in
 * view (cream text plus `aria-current`). One 52px row at every width (so
 * `scroll-mt-20` headings clear it): when the links do not fit they scroll
 * sideways, the hidden side fades, and the strip keeps the section in view
 * centred. While the search panel is open the bar rises above everything (z-50), so its results are never
 * covered by The screen explorer's own sticky deck below it. On phones the search starts as an icon; pressed, its field takes
 * the bar and the links and Top step aside (`SectionBarSearch`). Without
 * JavaScript the links still jump; only the marking needs it.
 */
export function SectionNav({
  sections,
  topId = "main",
  label = "On this page",
  search,
}: {
  sections: Section[];
  topId?: string;
  label?: string;
  /** The page's search, drawn at the start of the bar. */
  search?: ReactNode;
}) {
  const [searching, setSearching] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  // Which edges of the strip hide links (for the fade).
  const fade = useScrollFade(strip);

  // A fresh load with a section's address (a shared link, a new tab, a refresh): the browser looks for the
  // section before the page has streamed in, finds nothing and stays at the top, so jump to it once here.
  // An instant jump, like the browser's own. On a plain visit a page that has already moved means the browser
  // found the section or the reader scrolled, so it is left alone; on a refresh or Back the browser's own
  // restore ran against the short loading page and stopped partway, so the section wins. Entry anchors
  // (a unit, an item, a word) open through useOpenEntry instead.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!sections.some((s) => s.id === id)) return;
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if ((nav?.type ?? "navigate") === "navigate" && window.scrollY > 0) return;
    const frame = window.requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "instant" }),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [sections]);

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => el !== null);
    if (els.length === 0) return;
    // The current section is the last one whose top has passed a line a little below the bar.
    const update = () => {
      const line = 120;
      let found: string | null = null;
      for (const el of els) if (el.getBoundingClientRect().top <= line) found = el.id;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      setCurrent(atEnd ? els[els.length - 1].id : found);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [sections]);

  // The strip (never the page) slides the section in view to its middle when that section changes, and back to
  // its start once no section is in view (the page scrolled back above the first one).
  useEffect(() => {
    const el = strip.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior = reduce ? "auto" : "smooth";
    const link = current ? el.querySelector<HTMLElement>(`[data-section="${current}"]`) : null;
    if (!link) {
      if (!current) el.scrollTo({ left: 0, behavior });
      return;
    }
    const offset = link.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
    el.scrollTo({ left: Math.max(0, offset - (el.clientWidth - link.offsetWidth) / 2), behavior });
  }, [current]);

  // While a phone's search field fills the bar, the links and Top step aside (from `sm` they always show).
  const aside = searching ? "max-sm:hidden" : "";

  return (
    <div className="sticky top-0 z-30 -mx-5 mt-8 flex has-[[data-search-panel][data-state=open]]:z-50 min-h-13 items-stretch gap-2 border-b border-line bg-paper/95 px-5 backdrop-blur-md sm:mx-0 sm:px-0">
      {search && <SectionBarSearch.Provider value={{ searching, setSearching }}>{search}</SectionBarSearch.Provider>}
      <nav aria-label={label} className={`flex min-w-0 flex-1 items-stretch ${aside}`}>
        <div ref={strip} className={`min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${fade}`}>
          <ul className="m-0 flex h-full w-max list-none items-stretch p-0">
            {sections.map((s) => {
              const on = s.id === current;
              return (
                <li key={s.id} className="flex shrink-0">
                  <a
                    href={`#${s.id}`}
                    data-section={s.id}
                    aria-current={on ? "location" : undefined}
                    className={`group/jump relative inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-sm font-bold whitespace-nowrap no-underline transition-colors duration-fast focus-visible:-outline-offset-3 ${
                      on ? "text-ink" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {/* The section's own icon (./SectionIcons) nudges up a little on hover (instant under reduced motion). */}
                    {s.icon && (
                      <span className="inline-flex transition-transform duration-fast ease-snap group-hover/jump:-translate-y-px">{s.icon}</span>
                    )}
                    {s.label}
                    {/* The section in view: a short yellow bar resting on the hairline, like the main nav's mark. */}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-accent transition-opacity duration-fast ${on ? "opacity-100" : "opacity-0"}`}
                    />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex shrink-0 items-center border-l border-line pl-1">
          <a href={`#${topId}`} title="Back to the top" className={END_LINK}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 12V2M2.5 6.5 7 2l4.5 4.5" />
            </svg>
            <span className="sr-only">Top</span>
          </a>
        </div>
      </nav>
    </div>
  );
}

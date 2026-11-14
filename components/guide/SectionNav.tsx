"use client";

import { useEffect, useRef, useState } from "react";

export type Section = { id: string; label: string };

/** The two icon links at the bar's end (Search, Top): 44px, icon only, the word kept for screen readers and a tooltip. */
const END_LINK =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink-muted no-underline transition-colors duration-150 hover:bg-raised hover:text-ink focus-visible:-outline-offset-3";

/** Fades the strip's edge where more links are hidden past it (none at an end it has reached). */
const FADE = {
  both: "[mask-image:linear-gradient(to_right,transparent,black_1.5rem,black_calc(100%-2rem),transparent)]",
  start: "[mask-image:linear-gradient(to_right,transparent,black_1.5rem)]",
  end: "[mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)]",
  none: "",
};

/**
 * "On this page" for a long page (the cheat sheet): a slim table of contents
 * that sticks to the top of the window while you scroll, so every section
 * (and the top, and the page's search) is one press away. It is quieter than
 * the page's search and content on purpose: no tile, just the page ground
 * (nearly opaque, so nothing reads through it) with a hairline under it,
 * small muted links and one yellow bar under the section in view (cream text
 * plus `aria-current`). One row at every width (44px, so `scroll-mt-20`
 * headings clear it): when the links do not fit they scroll sideways, the
 * hidden side fades, and the strip keeps the section in view centred.
 * Without JavaScript the links still jump; only the marking needs it.
 * With `searchId`, a Search link before Top brings the page's search box into
 * view and focuses it.
 */
export function SectionNav({
  sections,
  topId = "main",
  label = "On this page",
  searchId,
}: {
  sections: Section[];
  topId?: string;
  label?: string;
  /** The id of the page's search input, for the bar's Search link. */
  searchId?: string;
}) {
  const [current, setCurrent] = useState<string | null>(null);
  const [fade, setFade] = useState<keyof typeof FADE>("none");
  const strip = useRef<HTMLDivElement>(null);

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

  // Which edges of the strip hide links (for the fade).
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const measure = () => {
      const start = el.scrollLeft > 1;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setFade(start && end ? "both" : start ? "start" : end ? "end" : "none");
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      watch.disconnect();
    };
  }, []);

  // The strip (never the page) slides the section in view to its middle when that section changes.
  useEffect(() => {
    const el = strip.current;
    if (!el || !current || el.scrollWidth <= el.clientWidth) return;
    const link = el.querySelector<HTMLElement>(`[data-section="${current}"]`);
    if (!link) return;
    const offset = link.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: Math.max(0, offset - (el.clientWidth - link.offsetWidth) / 2), behavior: reduce ? "auto" : "smooth" });
  }, [current]);

  return (
    <nav
      aria-label={label}
      className="sticky top-0 z-30 -mx-5 mt-8 flex items-center gap-2 border-b border-line bg-paper/95 px-5 backdrop-blur-md sm:mx-0 sm:px-0"
    >
      <span aria-hidden="true" className="hidden shrink-0 text-sm text-ink-muted lg:block">
        {label}
      </span>
      <div ref={strip} className={`min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${FADE[fade]}`}>
        <ul className="m-0 flex w-max list-none items-center p-0">
          {sections.map((s) => {
            const on = s.id === current;
            return (
              <li key={s.id} className="shrink-0">
                <a
                  href={`#${s.id}`}
                  data-section={s.id}
                  aria-current={on ? "location" : undefined}
                  className={`relative inline-flex min-h-11 items-center rounded-control px-2.5 text-sm font-bold whitespace-nowrap no-underline transition-colors duration-150 focus-visible:-outline-offset-3 ${
                    on ? "text-ink" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {s.label}
                  {/* The section in view: a short yellow bar resting on the hairline, like the main nav's mark. */}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-2.5 bottom-0 h-[3px] rounded-full bg-accent transition-opacity duration-150 ${on ? "opacity-100" : "opacity-0"}`}
                  />
                </a>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex shrink-0 items-center border-l border-line pl-1">
        {searchId && (
          <a
            href={`#${searchId}`}
            title="Search the cheat sheet"
            onClick={(event) => {
              const box = document.getElementById(searchId);
              if (!box) return;
              event.preventDefault();
              const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              box.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
              box.focus({ preventScroll: true });
            }}
            className={END_LINK}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="8" cy="8" r="5.5" />
              <path d="m12.5 12.5 3.5 3.5" />
            </svg>
            <span className="sr-only">Search</span>
          </a>
        )}
        <a href={`#${topId}`} title="Back to the top" className={END_LINK}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 12V2M2.5 6.5 7 2l4.5 4.5" />
          </svg>
          <span className="sr-only">Top</span>
        </a>
      </div>
    </nav>
  );
}

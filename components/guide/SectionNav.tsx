"use client";

import { useEffect, useState } from "react";

/**
 * One link. `number` adds a small numbered disc before the label; `mark`
 * adds a small green dot after it, with `mark` as its words for screen
 * readers (the boards page uses both; the cheat sheet uses neither).
 */
export type Section = { id: string; label: string; number?: number; mark?: string };

/**
 * "On this page" for a long page: one row of section links that sticks to
 * the top of the window while you scroll, so every section (and the top) is
 * one tap away. The section in view is marked like the main nav's current
 * link: cream text with a yellow underline, plus `aria-current`. On phones
 * the row scrolls sideways instead of wrapping. With `wrap` every link
 * stays visible instead: the row wraps onto more lines, and on phones
 * numbered links show only their number (the name is still spoken), so a
 * page with many sections (the boards) can jump to any of them from
 * anywhere. Without JavaScript the links still jump; only the marking needs it.
 */
export function SectionNav({
  sections,
  topId = "main",
  label = "On this page",
  wrap = false,
}: {
  sections: Section[];
  topId?: string;
  label?: string;
  wrap?: boolean;
}) {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const els = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);
    if (els.length === 0) return;
    // The current section is the last one whose top has passed a line a little below the bar.
    const update = () => {
      const line = 120;
      let found: string | null = null;
      for (const el of els)
        if (el.getBoundingClientRect().top <= line) found = el.id;
      const atEnd =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;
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

  // Keep the marked link in view inside the sideways-scrolling row on phones.
  useEffect(() => {
    const first = document.querySelector<HTMLElement>("[data-section-link]");
    const row = first?.parentElement?.parentElement;
    if (!row || row.scrollWidth <= row.clientWidth) return;
    const link = current
      ? document.querySelector<HTMLElement>(`[data-section-link="${current}"]`)
      : null;
    row.scrollTo({ left: link ? link.offsetLeft - 16 : 0, behavior: "smooth" });
  }, [current]);

  return (
    <nav
      aria-label={label}
      className="sticky top-2 z-30 mt-6 flex items-center rounded-card bg-surface/85 p-1 shadow-card backdrop-blur-md"
    >
      {/* The links scroll sideways on phones, with soft edges; "Top" stays put at the end. */}
      <ul
        className={`m-0 flex min-w-0 flex-1 list-none items-center gap-0.5 p-0 ${
          wrap
            ? "flex-wrap"
            : "overflow-x-auto [mask-image:linear-gradient(to_right,transparent,black_12px,black_calc(100%-12px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        }`}
      >
        {sections.map((s) => {
          const on = s.id === current;
          // Wrapped and numbered: phones show the number only, so the whole list fits one or two short rows.
          const short = wrap && s.number !== undefined;
          return (
            <li key={s.id} className="shrink-0">
              <a
                href={`#${s.id}`}
                data-section-link={s.id}
                aria-current={on ? "location" : undefined}
                title={short ? s.label : undefined}
                className={`inline-flex min-h-12 items-center rounded-control ${short ? "min-w-12 justify-center px-2 sm:justify-start sm:px-3" : "px-3"} text-base font-bold whitespace-nowrap focus-visible:-outline-offset-3 no-underline transition-colors duration-150 hover:bg-raised ${
                  on ? "text-ink" : "text-ink-muted hover:text-ink"
                }`}
              >
                {s.number !== undefined && (
                  <span
                    aria-hidden="true"
                    className={`flex size-6 shrink-0 items-center justify-center rounded-full bg-sunken font-display text-xs text-accent tabular ${
                      short ? `sm:mr-2 ${on ? "ring-2 ring-accent sm:ring-0" : ""}` : "mr-2"
                    }`}
                  >
                    {s.number}
                  </span>
                )}
                {/* The underline sits on the words only, not on the number disc. */}
                <span className={`${short ? "sr-only sm:not-sr-only" : ""} ${on ? "underline decoration-accent decoration-[3px] underline-offset-[8px]" : ""}`}>{s.label}</span>
                {s.mark && (
                  <>
                    <span aria-hidden="true" className={`size-2 shrink-0 rounded-full bg-correct ${short ? "ml-1 sm:ml-2" : "ml-2"}`} />
                    <span className="sr-only">, {s.mark}</span>
                  </>
                )}
              </a>
            </li>
          );
        })}
      </ul>
      <a
        href={`#${topId}`}
        className="ml-1 inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-control px-3 text-sm font-bold whitespace-nowrap text-ink-muted no-underline transition-colors duration-150 hover:bg-raised hover:text-ink"
      >
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M7 12V2M2.5 6.5 7 2l4.5 4.5" />
        </svg>
        Top
      </a>
    </nav>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon } from "@/components/lesson/icons";

export type Section = { id: string; label: string };

/** Link look shared by the bar's links: the current one in cream with a yellow underline on its words. */
const BAR_LINK =
  "inline-flex min-h-12 items-center rounded-control px-3 text-base font-bold whitespace-nowrap focus-visible:-outline-offset-3 no-underline transition-colors duration-150 hover:bg-raised";
const barLinkTone = (on: boolean) => (on ? "text-ink" : "text-ink-muted hover:text-ink");
const BAR_LINK_ON_WORDS = "underline decoration-accent decoration-[3px] underline-offset-[8px]";

/**
 * "On this page" for a long page (the cheat sheet), in a translucent lit bar
 * that sticks 8px below the top of the window while you scroll, so every
 * section (and the top) is one tap away. From `xl`, where they fit on one
 * line, the section links sit in the bar. Below that the bar stays one row
 * (56px, so `scroll-mt-20` headings clear it): "Jump to" with the section in view opens
 * every section as a two-column list (a native disclosure, so it works
 * without JavaScript), and a tap on a section closes it again.
 * The section in view is marked like the main nav's current link: cream
 * text with a yellow underline, plus `aria-current`. Without JavaScript the
 * links still jump; only the marking needs it. With `searchId`, a "Search"
 * link before "Top" brings the page's search box into view and focuses it.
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
  const menu = useRef<HTMLDetailsElement>(null);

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

  const close = (focusSummary = false) => {
    if (!menu.current?.open) return;
    menu.current.open = false;
    if (focusSummary) menu.current.querySelector("summary")?.focus();
  };
  const currentLabel = sections.find((s) => s.id === current)?.label;
  const [menuOpen, setMenuOpen] = useState(false);

  // While the phone list is open, a tap anywhere else closes it (it covers the page under the bar).
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [menuOpen]);

  return (
    <nav aria-label={label} className="sticky top-2 z-30 mt-6 flex items-start rounded-card bg-surface/85 p-1 shadow-card backdrop-blur-md">
      <details
        ref={menu}
        className="group min-w-0 flex-1 xl:hidden"
        onKeyDown={(e) => e.key === "Escape" && close(true)}
        onToggle={(e) => setMenuOpen(e.currentTarget.open)}
      >
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-control px-3 text-base font-bold hover:bg-raised [&::-webkit-details-marker]:hidden">
          <span className="shrink-0 text-ink-muted">Jump to</span>
          <span className="min-w-0 truncate text-ink">{currentLabel ?? `${sections.length} sections`}</span>
          <ChevronDownIcon size={16} className="ml-auto shrink-0 text-ink-muted transition-transform duration-150 ease-snap group-open:rotate-180" />
        </summary>
        <ul className="m-0 grid list-none grid-cols-2 gap-0.5 border-t border-line p-0 pt-1 pb-1">
          {sections.map((s) => {
            const on = s.id === current;
            return (
              <li key={s.id} className="min-w-0">
                <a
                  href={`#${s.id}`}
                  onClick={() => close()}
                  aria-current={on ? "location" : undefined}
                  className={`${BAR_LINK} w-full whitespace-normal ${barLinkTone(on)}`}
                >
                  <span className={on ? BAR_LINK_ON_WORDS : ""}>{s.label}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </details>
      <ul className="m-0 hidden min-w-0 flex-1 list-none items-center gap-0.5 p-0 xl:flex">
        {sections.map((s) => {
          const on = s.id === current;
          return (
            <li key={s.id} className="shrink-0">
              <a href={`#${s.id}`} aria-current={on ? "location" : undefined} className={`${BAR_LINK} ${barLinkTone(on)}`}>
                <span className={on ? BAR_LINK_ON_WORDS : ""}>{s.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
      {searchId && (
        <a
          href={`#${searchId}`}
          title="Search the cheat sheet"
          onClick={(event) => {
            const box = document.getElementById(searchId);
            if (!box) return;
            event.preventDefault();
            close();
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            box.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
            box.focus({ preventScroll: true });
          }}
          className="ml-1 inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-1.5 rounded-control px-3 text-sm font-bold whitespace-nowrap text-ink-muted no-underline transition-colors duration-150 hover:bg-raised hover:text-ink"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="8" cy="8" r="5.5" />
            <path d="m12.5 12.5 3.5 3.5" />
          </svg>
          {/* Icon only on phones (room for "Jump to <section>") and from `xl` (room for the section links). */}
          <span className="max-sm:sr-only xl:sr-only">Search</span>
        </a>
      )}
      <a
        href={`#${topId}`}
        title="Back to the top"
        className={`${searchId ? "" : "ml-1 "}inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-1.5 rounded-control px-3 text-sm font-bold whitespace-nowrap text-ink-muted no-underline transition-colors duration-150 hover:bg-raised hover:text-ink`}
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 12V2M2.5 6.5 7 2l4.5 4.5" />
        </svg>
        <span className={searchId ? "max-sm:sr-only xl:sr-only" : ""}>Top</span>
      </a>
    </nav>
  );
}

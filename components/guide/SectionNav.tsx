"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export type Section = { id: string; label: string };

/** Link look shared by the bar's links: the current one in cream with a yellow underline on its words. */
export const BAR_LINK =
  "inline-flex min-h-12 items-center rounded-control px-3 text-base font-bold whitespace-nowrap focus-visible:-outline-offset-3 no-underline transition-colors duration-150 hover:bg-raised";
export const barLinkTone = (on: boolean) => (on ? "text-ink" : "text-ink-muted hover:text-ink");
export const BAR_LINK_ON_WORDS = "underline decoration-accent decoration-[3px] underline-offset-[8px]";

/**
 * The translucent lit bar that sticks 8px below the top of the window while
 * you scroll: one row of links (`children`, each an `li` whose link carries
 * `data-bar-link={key}`) that scrolls sideways on phones with soft edges,
 * and a "Top" link that stays put at the end. The link whose key is
 * `current` is kept in view inside the row. Used by SectionNav (the cheat
 * sheet) and the boards page's style bar.
 */
export function StickyBar({
  label,
  topId = "main",
  current,
  position = "sticky top-2 mt-6",
  children,
}: {
  label: string;
  topId?: string;
  current: string | null;
  /** Where the bar sits; sticky 8px below the top by default. */
  position?: string;
  children: ReactNode;
}) {
  const row = useRef<HTMLUListElement>(null);

  // Keep the marked link in view inside the sideways-scrolling row on phones.
  useEffect(() => {
    const list = row.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    const link = current ? list.querySelector<HTMLElement>(`[data-bar-link="${CSS.escape(current)}"]`) : null;
    list.scrollTo({ left: link ? link.offsetLeft - 16 : 0, behavior: "smooth" });
  }, [current]);

  return (
    <nav aria-label={label} className={`${position} z-30 flex items-center rounded-card bg-surface/85 p-1 shadow-card backdrop-blur-md`}>
      <ul
        ref={row}
        className="relative m-0 flex min-w-0 flex-1 list-none items-center gap-0.5 overflow-x-auto p-0 [mask-image:linear-gradient(to_right,transparent,black_12px,black_calc(100%-12px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </ul>
      <a
        href={`#${topId}`}
        className="ml-1 inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-control px-3 text-sm font-bold whitespace-nowrap text-ink-muted no-underline transition-colors duration-150 hover:bg-raised hover:text-ink"
      >
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 12V2M2.5 6.5 7 2l4.5 4.5" />
        </svg>
        Top
      </a>
    </nav>
  );
}

/**
 * "On this page" for a long page (the cheat sheet): section links in the
 * sticky bar, so every section (and the top) is one tap away. The section
 * in view is marked like the main nav's current link: cream text with a
 * yellow underline, plus `aria-current`. Without JavaScript the links still
 * jump; only the marking needs it.
 */
export function SectionNav({ sections, topId = "main", label = "On this page" }: { sections: Section[]; topId?: string; label?: string }) {
  const [current, setCurrent] = useState<string | null>(null);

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

  return (
    <StickyBar label={label} topId={topId} current={current}>
      {sections.map((s) => {
        const on = s.id === current;
        return (
          <li key={s.id} className="shrink-0">
            <a href={`#${s.id}`} data-bar-link={s.id} aria-current={on ? "location" : undefined} className={`${BAR_LINK} ${barLinkTone(on)}`}>
              <span className={on ? BAR_LINK_ON_WORDS : ""}>{s.label}</span>
            </a>
          </li>
        );
      })}
    </StickyBar>
  );
}

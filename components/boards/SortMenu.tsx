"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { SORT_WORDS, SORTS, type Sort } from "@/lib/boards/filters";

/**
 * The boards page's sort menu: a button that opens a short list of our own
 * (role="listbox"), in place of a native select, whose popup Chromium on
 * Windows drew white with light text. Arrow keys, Home and End move, Enter
 * or Space picks, Escape closes and returns to the button, a letter jumps to
 * the sort it starts, and a click outside closes it. 44px rows, the site's
 * tokens; the button matches the Filters button beside it. Phones show only
 * its icon.
 */
export function SortMenu({ sort, onSort }: { sort: Sort; onSort: (s: Sort) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const box = useRef<HTMLDivElement>(null);

  const show = (at = SORTS.indexOf(sort)) => {
    setActive(at);
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };
  const pick = (s: Sort) => {
    close();
    if (s !== sort) onSort(s);
  };

  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const onButtonKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      show();
    }
  };
  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const last = SORTS.length - 1;
    const moves: Record<string, number> = { ArrowDown: Math.min(active + 1, last), ArrowUp: Math.max(active - 1, 0), Home: 0, End: last };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(SORTS[active]);
    } else if (e.key === "Escape") {
      // Handled here, so the page's other Escape handlers leave it alone.
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      close(false);
    } else if (/^[a-z]$/i.test(e.key)) {
      // Type-ahead: the next sort after the highlighted one that starts with the letter.
      const order = SORTS.map((_, i) => (active + 1 + i) % SORTS.length);
      const hit = order.find((i) => SORT_WORDS[SORTS[i]].toLowerCase().startsWith(e.key.toLowerCase()));
      if (hit !== undefined) setActive(hit);
    }
  };

  return (
    <div ref={box} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={onButtonKey}
        className={`inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-control px-3 text-base font-bold text-ink transition-colors duration-150 hover:bg-raised focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-focus motion-reduce:transition-none ${open ? "bg-raised" : ""}`}
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 3v12M2.5 12.5 5 15l2.5-2.5M13 15V3M10.5 5.5 13 3l2.5 2.5" />
        </svg>
        <span className="sr-only">Sort boards: </span>
        <span className="max-sm:sr-only">{SORT_WORDS[sort]}</span>
      </button>
      {/* Always drawn, so it fades out on close too (motion-pop); inert and hidden while closed. */}
      <ul
        ref={list}
        id={`${id}-list`}
        data-state={open ? "open" : "closed"}
        inert={!open}
        role="listbox"
        aria-label="Sort boards"
        aria-activedescendant={`${id}-${SORTS[active]}`}
        tabIndex={-1}
        onKeyDown={onListKey}
        onBlur={(e) => {
          if (!box.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
        }}
        className="motion-pop absolute top-full right-0 z-40 m-0 mt-2 flex w-60 max-w-[calc(100vw-2rem)] origin-top-right list-none flex-col gap-0.5 rounded-card bg-surface p-1.5 shadow-lift outline-none"
      >
        {SORTS.map((s, i) => {
          const on = s === sort;
          return (
            <li
              key={s}
              id={`${id}-${s}`}
              role="option"
              aria-selected={on}
              onPointerMove={() => setActive(i)}
              onClick={() => pick(s)}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-control px-3 text-base font-bold ${i === active ? "bg-raised text-ink" : on ? "text-ink" : "text-ink-muted"}`}
            >
              {SORT_WORDS[s]}
              {on && (
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-accent">
                  <path d="m3.5 8.5 3 3 6-7" />
                </svg>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

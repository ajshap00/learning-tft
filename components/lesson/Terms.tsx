"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { LessonTerm } from "@/lib/lessons/types";
import { ArrowRightIcon, BookIcon } from "./icons";

/** The tip's widest size in px (20rem, as its max-width class says). */
const TIP_MAX = 320;

/**
 * A lesson word in a card's text: underlined in sky, and a button that opens its meaning in a small tip under it
 * (a toggle-tip). Press or tap opens and closes it; Escape, a press elsewhere or tabbing away closes it. Never on
 * hover alone, so it works the same on touch and keyboard. The meaning sits in a polite live region, so a screen
 * reader hears it when it opens. Phrasing content only (spans), because it sits inside a paragraph.
 * The word's press area reaches past its line (an invisible box 10px above and below), so it is touch-sized.
 */
export function TermTip({ text, meaning }: { text: string; meaning: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const [shift, setShift] = useState(0);
  const tipRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  /**
   * Opens or closes the tip. On opening, works out how far left the tip must start so a tip of its widest size stays
   * inside the window (a word near the line's end), from the word's place alone, so the tip never runs past the
   * edge even for one frame (a phone would widen the page to fit it and keep it wide).
   */
  function toggle() {
    if (!open) setShift(leftFor(Math.min(TIP_MAX, document.documentElement.clientWidth - 32)));
    setOpen((was) => !was);
  }

  /** How far left of the word a tip `width` wide starts so it ends 16px inside the window (0: right under the word). */
  function leftFor(width: number): number {
    const word = wrapRef.current?.getBoundingClientRect();
    if (!word) return 0;
    return Math.max(16 - word.left, Math.min(0, document.documentElement.clientWidth - 16 - width - word.left));
  }

  // Once open, a tip narrower than the widest moves back toward its word (only rightward, so it stays inside).
  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (open && tip) setShift(leftFor(tip.offsetWidth));
  }, [open]);

  return (
    <span ref={wrapRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
        onBlur={(event) => {
          if (!wrapRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
        }}
        className={`relative cursor-pointer rounded-sm bg-transparent p-0 font-bold after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] text-ink underline decoration-sky decoration-2 underline-offset-[0.22em] transition-colors duration-fast hover:bg-sky/15 ${
          open ? "bg-sky/15" : ""
        }`}
      >
        {text}
      </button>
      <span id={id} role="status">
        {open && (
          <span
            ref={tipRef}
            style={{ left: shift }}
            className="absolute top-full z-20 mt-1.5 block w-max whitespace-normal max-w-[min(20rem,calc(100vw-2rem))] motion-pop rounded-control bg-raised px-3.5 py-2.5 text-left text-body leading-snug font-normal text-ink shadow-lift ring-1 ring-sky/50"
          >
            <span className="block text-small font-bold text-sky">{text}</span>
            {meaning}
          </span>
        )}
      </span>
    </span>
  );
}

/** The lesson's words and their meanings as ruled rows: the word in sky, its meaning beside it (under it on phones). */
export function WordList({ terms }: { terms: LessonTerm[] }) {
  return (
    // One grid so the meanings line up; each word is a ruled row of it (subgrid). The word column fits the longest word up to 10rem.
    <dl className="m-0 mt-2 grid text-lg sm:grid-cols-[fit-content(10rem)_minmax(0,1fr)] sm:gap-x-6">
      {terms.map((term) => (
        <div key={term.term} className="grid border-t border-line py-2.5 first:border-t-0 sm:col-span-2 sm:grid-cols-subgrid">
          <dt className="font-bold text-sky">{term.term}</dt>
          <dd className="m-0 text-ink">{term.meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The whole word list behind a quiet disclosure: "New words (4)", closed at first. */
export function NewWords({ terms, className = "" }: { terms: LessonTerm[]; className?: string }) {
  return (
    <details className={`motion-details group ${className}`}>
      <summary className="-mx-3 inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-control px-3 text-body font-bold text-sky hover:bg-surface [&::-webkit-details-marker]:hidden">
        <BookIcon size={18} />
        New words ({terms.length})
        <span aria-hidden="true" className="inline-flex transition-[rotate] duration-fast group-open:rotate-90">
          <ArrowRightIcon size={14} />
        </span>
      </summary>
      <WordList terms={terms} />
    </details>
  );
}

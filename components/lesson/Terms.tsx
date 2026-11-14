"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { LessonTerm } from "@/lib/lessons/types";
import { ArrowRightIcon, BookIcon } from "./icons";

/**
 * A lesson word in a card's text: underlined in sky, and a button that opens its meaning in a small tip under it
 * (a toggle-tip). Press or tap opens and closes it; Escape, a press elsewhere or tabbing away closes it. Never on
 * hover alone, so it works the same on touch and keyboard. The meaning sits in a polite live region, so a screen
 * reader hears it when it opens. Phrasing content only (spans), because it sits inside a paragraph.
 */
export function TermTip({ text, meaning }: { text: string; meaning: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const tipRef = useRef<HTMLSpanElement | null>(null);
  const [shift, setShift] = useState(0);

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

  // Keep the tip inside the window: pull it left when it would run past the right edge (a word near the line's end).
  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!open || !tip) {
      setShift(0);
      return;
    }
    const box = tip.getBoundingClientRect();
    const over = box.right - (document.documentElement.clientWidth - 16);
    setShift(over > 0 ? -Math.min(over, Math.max(0, box.left - 16)) : 0);
  }, [open]);

  return (
    <span ref={wrapRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((was) => !was)}
        onBlur={(event) => {
          if (!wrapRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
        }}
        className={`cursor-pointer rounded-sm bg-transparent p-0 font-bold text-ink underline decoration-sky decoration-2 underline-offset-[0.22em] transition-colors duration-150 hover:bg-sky/15 ${
          open ? "bg-sky/15" : ""
        }`}
      >
        {text}
      </button>
      <span id={id} role="status">
        {open && (
          <span
            ref={tipRef}
            style={shift ? { translate: `${shift}px 0` } : undefined}
            className="absolute top-full left-0 z-20 mt-1.5 block w-max whitespace-normal max-w-[min(20rem,calc(100vw-2rem))] animate-rise rounded-control bg-raised px-3.5 py-2.5 text-left text-base leading-snug font-normal text-ink shadow-lift ring-1 ring-sky/50"
          >
            <span className="block text-sm font-bold text-sky">{text}</span>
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
    <details className={`group ${className}`}>
      <summary className="-mx-3 inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-control px-3 text-base font-bold text-sky hover:bg-surface [&::-webkit-details-marker]:hidden">
        <BookIcon size={18} />
        New words ({terms.length})
        <span aria-hidden="true" className="inline-flex transition-[rotate] duration-150 group-open:rotate-90">
          <ArrowRightIcon size={14} />
        </span>
      </summary>
      <WordList terms={terms} />
    </details>
  );
}

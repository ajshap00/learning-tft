"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

/**
 * How lesson pictures show that a value just changed, the same way in every
 * picture: a small arrow with the amount (green up for a gain that helps,
 * orange down for a loss or a cost, grey for a change that is neither), a number that
 * ticks to its new value, and a short flash behind whatever changed. All of
 * it is decoration for the eye: the picture's caption says the change in
 * words (and is the part that is read out). Reduced motion: no ticking, no
 * flash; the arrow still appears.
 */

export type ChangeTone = "good" | "bad" | "neutral";

const TONE_TEXT: Record<ChangeTone, string> = {
  good: "text-correct",
  bad: "text-retry",
  neutral: "text-ink-muted",
};

const TONE_FLASH: Record<ChangeTone, string> = {
  good: "var(--color-correct-tint)",
  bad: "var(--color-retry-tint)",
  neutral: "var(--color-raised)",
};

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * An arrow and the size of a change: "▲ 2" or "▼ 13". `value` is the change
 * (positive up, negative down); nothing shows for 0. `tone` defaults to good
 * for up and bad for down; pass "neutral" for changes that are neither, or
 * flip it where going down is the good direction. `spoken` adds words for
 * screen readers where the caption does not already say it.
 */
export function Delta({
  value,
  tone,
  suffix,
  spoken,
  className = "",
}: {
  value: number;
  tone?: ChangeTone;
  /** A unit after the amount: "%", " gold". */
  suffix?: string;
  /** Words for screen readers ("health lost"); leave out when the caption says it. */
  spoken?: string;
  className?: string;
}) {
  if (!value) return null;
  const up = value > 0;
  const look = TONE_TEXT[tone ?? (up ? "good" : "bad")];
  return (
    <span className={`inline-flex animate-pop items-center gap-0.5 text-xs leading-none font-extrabold tabular ${look} ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 10 10" width={9} height={9} className={up ? "" : "rotate-180"}>
        <path d="M5 1.5 9 8.5H1z" fill="currentColor" />
      </svg>
      <span aria-hidden={spoken ? undefined : true}>
        {Math.abs(value)}
        {suffix}
      </span>
      {spoken && <span className="sr-only"> {spoken}</span>}
    </span>
  );
}

/**
 * The change since the value last changed, and a counter that goes up each
 * time it changes (use it as a `key` to replay the arrow's pop). The first
 * render has no change.
 */
export function useChange(value: number): { delta: number; count: number } {
  const [seen, setSeen] = useState({ value, delta: 0, count: 0 });
  if (seen.value !== value) setSeen({ value, delta: value - seen.value, count: seen.count + 1 });
  return { delta: seen.delta, count: seen.count };
}

/** A number that counts to its new value in about a third of a second (jumps under reduced motion). */
export function TickNumber({ value, className = "" }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(value);

  // Drawn straight into the element: React renders the final number, the frames count up or down to it.
  useLayoutEffect(() => {
    const el = ref.current;
    const start = from.current;
    from.current = value;
    if (!el || start === value || reducedMotion()) return;
    const began = performance.now();
    const length = 360;
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / length);
      el.textContent = String(Math.round(start + (value - start) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    el.textContent = String(start);
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = String(value);
    };
  }, [value]);

  return (
    <span ref={ref} className={`tabular ${className}`}>
      {value}
    </span>
  );
}

/** Flashes the element's background once whenever `trigger` changes (not on the first render). */
export function useFlash(ref: RefObject<HTMLElement | null>, trigger: unknown, tone: ChangeTone = "neutral") {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current;
    if (!el || reducedMotion() || typeof el.animate !== "function") return;
    el.animate([{ backgroundColor: TONE_FLASH[tone] }, { backgroundColor: "transparent" }], { duration: 700, easing: "ease-out" });
  }, [ref, trigger, tone]);
}

/** Flashes a background colour on any element, for callers that pick elements themselves. */
export function flash(el: Element | null, tone: ChangeTone) {
  if (!el || reducedMotion() || !(el instanceof HTMLElement) || typeof el.animate !== "function") return;
  el.animate([{ backgroundColor: TONE_FLASH[tone] }, { backgroundColor: "transparent" }], { duration: 800, easing: "ease-out" });
}

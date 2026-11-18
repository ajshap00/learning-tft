"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { calm, duration } from "@/components/game/motion";

/**
 * Celebration pieces (atmosphere layer, 2026-11-18, docs/design-system.md "Motion"): a number that counts
 * up and a small burst of shapes. Both are decoration on top of the real result, which is always in the
 * text: under reduced motion the number shows its final value at once and the burst does not show.
 */

/**
 * A number that counts up from `from` to `value`, one step per fast duration, each step settling in
 * (animate-count-tick). Screen readers hear only the final value. Put it inside the element that sets
 * the face (Bungee in celebrations); it is tabular, so its width holds while it counts.
 */
export function CountUp({ value, from = 0, delay = 0 }: { value: number; from?: number; /** ms before counting starts. */ delay?: number }) {
  const start = Math.min(from, value);
  const [shown, setShown] = useState(start);
  useEffect(() => {
    if (calm() || start === value) {
      const frame = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(frame);
    }
    let n = start;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      n += 1;
      setShown(n);
      if (n < value) timer = setTimeout(step, duration("quick"));
    };
    timer = setTimeout(step, delay + duration("quick"));
    return () => clearTimeout(timer);
  }, [start, value, delay]);
  return (
    <>
      {/* As wide as the final value from the start (right-aligned), so "of N" never moves while it counts past 9. */}
      <span aria-hidden="true" className="inline-block text-right tabular" style={{ minWidth: `${String(value).length}ch` }}>
        <span key={shown} className={`inline-block ${shown === start ? "" : "animate-count-tick"}`}>
          {shown}
        </span>
      </span>
      <span className="sr-only">{value}</span>
    </>
  );
}

/**
 * A level's soft wash behind a results score (atmosphere): from the left, fading out to the right and at
 * the top and bottom, so it has no edges. `wash` is a full gradient start class (a level's `washStrong`).
 * Put it first in a `relative isolate` row that holds only the score and its plain lines: never behind
 * the marker squiggle, grade letters or pink links.
 */
export function ScoreWash({ wash }: { wash: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute -inset-x-3 -top-1 -bottom-3 -z-10 bg-linear-90 to-transparent to-65% ${wash}`}
      style={{
        maskImage: "linear-gradient(to bottom, transparent, black 30%, black 70%, transparent), linear-gradient(to right, transparent, black 12%)",
        maskComposite: "intersect",
      }}
    />
  );
}

/** Where each burst shape flies (rem from the centre), its shape and its turn. Fixed, so server and browser agree. */
const SHAPES: { x: number; y: number; shape: "dot" | "square" | "bar"; rotate: number }[] = [
  { x: -2.6, y: -1.6, shape: "dot", rotate: 0 },
  { x: -1.4, y: -2.6, shape: "square", rotate: 20 },
  { x: 0.2, y: -3, shape: "bar", rotate: -30 },
  { x: 1.6, y: -2.4, shape: "dot", rotate: 0 },
  { x: 2.7, y: -1.2, shape: "square", rotate: 45 },
  { x: 2.9, y: 0.6, shape: "bar", rotate: 60 },
  { x: 1.9, y: 2, shape: "dot", rotate: 0 },
  { x: -0.4, y: 2.6, shape: "square", rotate: 10 },
  { x: -2.2, y: 1.8, shape: "bar", rotate: -50 },
  { x: -3, y: 0.2, shape: "square", rotate: 30 },
];

/**
 * A short burst of small shapes from the middle of its host, in one colour (`tone`, a full `bg-…` class:
 * the level's colour). Put it inside a `relative` host around the thing being celebrated; it is clipped to a
 * box a little larger than the host, so it never widens the page. Played once (animate-burst ends at
 * opacity 0, so under reduced motion nothing shows). Decorative and hidden from screen readers.
 */
export function Burst({ tone, delay = 0, className = "-inset-6" }: { tone: string; delay?: number; /** The clip box around the host. */ className?: string }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute overflow-hidden ${className}`}>
      {SHAPES.map((s, i) => (
        <span
          key={i}
          className={`absolute top-1/2 left-1/2 animate-burst ${tone} ${s.shape === "dot" ? "size-2 rounded-full" : s.shape === "square" ? "size-2 rounded-[2px]" : "h-1 w-3 rounded-full"}`}
          style={
            {
              "--burst-x": `${s.x}rem`,
              "--burst-y": `${s.y}rem`,
              rotate: `${s.rotate}deg`,
              animationDelay: `${delay + (i % 3) * 40}ms`,
              opacity: 0,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

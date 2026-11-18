"use client";

import { useEffect, useRef, useState } from "react";
import { calm } from "@/components/game/motion";

/**
 * A thin progress bar (atmosphere layer, docs/design-system.md "Gloss"): a recessed track and a
 * `progress-fill` grown from the left with the `scale` property (never a width), so it moves on the slow
 * duration with no layout and is instant under reduced motion. It stays empty until `ready`: the server and
 * the first browser render show 0, and progress kept in this browser (guests) grows in after hydration with
 * no shift, since the bar's size never changes. Each time the share grows, one short sheen runs along it
 * (`data-sheen`, cleared when it ends so `will-change` never lingers). Decorative: the count beside it
 * carries the meaning. `fill` is a full `bg-…` class (a level's colour, `bg-correct` once complete).
 */
export function ProgressBar({
  share,
  fill,
  ready = true,
  className = "",
}: {
  /** 0 to 1. */
  share: number;
  fill: string;
  ready?: boolean;
  /** Width, height (h-1.5 by default) and margins. */
  className?: string;
}) {
  // Empty on the first render (server and hydration alike), then the share one frame later, so a bar that
  // mounts with its progress already known (a report card row) grows in too.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const target = ready && mounted ? Math.max(0, Math.min(1, share)) : 0;
  const [sheen, setSheen] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    const grew = target > last.current;
    last.current = target;
    // No sheen under reduced motion (its animation is off there, so it would never end and clear).
    if (!grew || calm()) return;
    // Off, then on in the next frame, so a sheen already running starts again.
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      setSheen(false);
      inner = requestAnimationFrame(() => setSheen(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [target]);
  return (
    <span aria-hidden="true" className={`relative block h-1.5 overflow-hidden rounded-full bg-sunken ring-1 ring-line ${className}`}>
      <span
        className={`progress-fill absolute inset-0 rounded-full ${fill}`}
        style={{ scale: `${target} 1` }}
        data-sheen={sheen ? "" : undefined}
        onAnimationEnd={() => setSheen(false)}
      />
    </span>
  );
}

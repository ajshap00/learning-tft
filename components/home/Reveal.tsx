"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A landing section's one entrance: it rises into place the first time it
 * scrolls into view, and the animations inside it (circled grades, bulbs,
 * outlines) wait until then instead of playing unseen below the fold. The
 * hidden state applies only when scripts run and motion is welcome, so
 * without JavaScript or with reduced motion everything is simply there.
 */
export function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const show = () => node.setAttribute("data-shown", "");
    if (typeof IntersectionObserver === "undefined") return show();
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          show();
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`transition-[opacity,translate] duration-700 ease-[var(--ease-snap)] [@media(scripting:enabled)]:motion-safe:not-data-shown:translate-y-8 [@media(scripting:enabled)]:motion-safe:not-data-shown:opacity-0 [@media(scripting:enabled)]:motion-safe:not-data-shown:**:[animation-play-state:paused] ${className}`}
    >
      {children}
    </div>
  );
}

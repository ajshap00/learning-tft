"use client";

import { useEffect, useState, type RefObject } from "react";

/** Fades a sideways strip's edge where more of it is hidden past that edge (none at an end it has reached). */
export const SCROLL_FADE = {
  both: "[mask-image:linear-gradient(to_right,transparent,black_1.5rem,black_calc(100%-2rem),transparent)]",
  start: "[mask-image:linear-gradient(to_right,transparent,black_1.5rem)]",
  end: "[mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)]",
  none: "",
};

/**
 * Which edges of a sideways-scrolling strip hide content, as the `SCROLL_FADE` class to put on it. Measured on
 * scroll and whenever the strip changes size; "none" while it fits.
 */
export function useScrollFade(strip: RefObject<HTMLElement | null>): string {
  const [fade, setFade] = useState<keyof typeof SCROLL_FADE>("none");
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const measure = () => {
      const start = el.scrollLeft > 1;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setFade(start && end ? "both" : start ? "start" : end ? "end" : "none");
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      watch.disconnect();
    };
  }, [strip]);
  return SCROLL_FADE[fade];
}

"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Gap kept between the column and the window's top or bottom edge, in px. */
const EDGE = 16;

/**
 * A side column that stays in view beside a longer one (from `xl`, where the
 * class makes it sticky). A column shorter than the window sticks to the top;
 * a taller one first scrolls with the page and then holds once its bottom is
 * in view, so none of it is ever out of reach. The offset is measured, since
 * the column's height changes when its sheet unfolds.
 */
export function StickySide({ className = "", children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const place = () => {
      element.style.top = `${Math.min(EDGE, window.innerHeight - element.offsetHeight - EDGE)}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, []);

  return (
    <div ref={ref} className={`xl:sticky ${className}`}>
      {children}
    </div>
  );
}

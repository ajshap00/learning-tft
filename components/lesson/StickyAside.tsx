"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * The picture column beside the idea card on wide screens. It stays in view
 * while the reader scrolls, but only when it fits in the window: a picture
 * taller than the window scrolls normally, so its bottom is never cut off.
 * `sticky={false}` keeps it still (a picture under the card, with nothing beside it).
 */
export function StickyAside({ children, className = "", sticky = true }: { children: ReactNode; className?: string; sticky?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setFits(el.offsetHeight + 48 <= window.innerHeight);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    window.addEventListener("resize", check);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", check);
    };
  }, []);

  return (
    <div ref={ref} className={`${sticky && fits ? "lg:sticky lg:top-6" : ""} ${className}`}>
      {children}
    </div>
  );
}

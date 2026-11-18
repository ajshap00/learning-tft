"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** Space kept between the tip and the window's edge. */
const EDGE = 16;

/**
 * A small explanation tied to a word or an info mark (ⓘ): it opens on mouse
 * hover, on keyboard focus and on a tap or click (a click pins it open; a
 * second click, Escape or a press elsewhere closes it). The tip is always in
 * the page (display: none while closed, so it never widens the page), named by the trigger's
 * `aria-describedby`, so screen readers hear it with the button. It fades in
 * under the trigger in 120ms, the fast duration (instant under reduced motion) and slides
 * sideways to stay inside the window. Without `children` the trigger is the
 * ⓘ mark, named by `label`; with `children` (a word such as "Level 8") the
 * word is the trigger, with a dotted underline.
 */
export function InfoTip({
  tip,
  label,
  children,
  className = "",
}: {
  /** The explanation shown in the tip. */
  tip: ReactNode;
  /** Screen-reader name for the ⓘ mark ("About practice quiz grades"); ignored when `children` is the trigger. */
  label?: string;
  children?: ReactNode;
  className?: string;
}) {
  const id = useId();
  const tipId = `${id}-tip`;
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [shift, setShift] = useState(0);
  const wrap = useRef<HTMLSpanElement | null>(null);
  const tipRef = useRef<HTMLSpanElement | null>(null);
  const open = hover || focus || pinned;

  // Close a pinned tip on a press outside it, and any tip on Escape.
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) {
        setPinned(false);
        setHover(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPinned(false);
      setHover(false);
      setFocus(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  // Keep the tip inside the window: measure it where CSS puts it, then slide it sideways.
  useLayoutEffect(() => {
    if (!open || !tipRef.current) return;
    const rect = tipRef.current.getBoundingClientRect();
    const left = rect.left - shift;
    const right = rect.right - shift;
    const max = document.documentElement.clientWidth - EDGE;
    setShift(right > max ? Math.max(EDGE - left, max - right) : left < EDGE ? EDGE - left : 0);
    // Only on opening: the shift itself must not re-trigger the measure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <span ref={wrap} className={`relative inline-flex align-baseline ${className}`}>
      <button
        type="button"
        aria-describedby={tipId}
        aria-expanded={pinned}
        onClick={(event) => {
          event.stopPropagation();
          setPinned((p) => !p);
        }}
        onPointerEnter={(event) => event.pointerType === "mouse" && setHover(true)}
        onPointerLeave={(event) => event.pointerType === "mouse" && setHover(false)}
        onFocus={(event) => setFocus(event.currentTarget.matches(":focus-visible"))}
        onBlur={() => {
          setFocus(false);
          setPinned(false);
        }}
        className={
          children
            ? "-my-1 cursor-help rounded-sm py-1 text-inherit underline decoration-ink-muted/70 decoration-dotted decoration-1 underline-offset-4 transition-colors duration-fast hover:text-ink hover:decoration-ink"
            : "-m-2 inline-flex size-8 cursor-help items-center justify-center rounded-full text-ink-muted transition-colors duration-fast hover:text-ink"
        }
      >
        {children ?? (
          <>
            <svg aria-hidden="true" viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
              <circle cx="12" cy="12" r="9.5" />
              <path d="M12 11v6" />
              <circle cx="12" cy="7.6" r="0.6" fill="currentColor" />
            </svg>
            <span className="sr-only">{label ?? "More about this"}</span>
          </>
        )}
      </button>
      <span
        ref={tipRef}
        id={tipId}
        role="tooltip"
        data-state={open ? "open" : "closed"}
        style={{ translate: `${shift}px 0` }}
        className="absolute top-full left-0 z-30 mt-2 hidden w-max max-w-[min(20rem,calc(100vw-2rem))] rounded-control bg-paper px-3 py-2 text-left text-small leading-snug font-normal tracking-normal text-ink normal-case shadow-lift ring-1 ring-line-strong transition-[opacity,display] duration-fast ease-snap transition-discrete starting:opacity-0 data-[state=open]:block"
      >
        {tip}
      </span>
    </span>
  );
}

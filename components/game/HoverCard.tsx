"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

const CARD_WIDTH = 304;
const EDGE = 8;
/** Room a card usually needs below its trigger before it flips above. */
const ROOM_BELOW = 300;

/**
 * Shows an information card beside whatever it wraps while the pointer is
 * over it (a tap does the same on a phone), the way the game explains a unit
 * or trait on hover. With `focusable` it also opens on keyboard focus and is
 * announced as the trigger's description. The card is placed against the
 * window and drawn at the end of the page, so scrolling or moving
 * (transformed) boxes around the trigger cannot cut it off or shift it, and
 * it closes on scroll or Escape.
 */
export function HoverCard({
  card,
  children,
  className = "",
  focusable = false,
  label,
  as: Tag = "div",
}: {
  card: ReactNode;
  children: ReactNode;
  className?: string;
  focusable?: boolean;
  /** Spoken name of the trigger when it can take focus. */
  label?: string;
  /** "span" inside a button or a line of text, where a div is not allowed. */
  as?: "div" | "span";
}) {
  const ref = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const id = useId();
  const [place, setPlace] = useState<CSSProperties | null>(null);

  function show() {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    // clientWidth leaves out the scroll bar, which innerWidth counts.
    const room = document.documentElement.clientWidth;
    const width = Math.min(CARD_WIDTH, room - EDGE * 2);
    const left = Math.max(EDGE, Math.min(box.left + box.width / 2 - width / 2, room - width - EDGE));
    const below = window.innerHeight - box.bottom;
    setPlace(
      below >= ROOM_BELOW || below >= box.top
        ? { left, width, top: box.bottom + EDGE }
        : { left, width, bottom: window.innerHeight - box.top + EDGE },
    );
  }
  const hide = () => setPlace(null);

  // Once the card's height is known, keep it inside the window: below the trigger if it fits,
  // else above it, else pinned to the window's edge (covering the trigger rather than running off).
  useLayoutEffect(() => {
    const shown = cardRef.current?.getBoundingClientRect();
    const box = ref.current?.getBoundingClientRect();
    if (!place || !shown || !box) return;
    if (shown.top >= EDGE && shown.bottom <= window.innerHeight - EDGE) return;
    const top =
      box.bottom + EDGE + shown.height <= window.innerHeight - EDGE
        ? box.bottom + EDGE
        : box.top - EDGE - shown.height >= EDGE
          ? box.top - EDGE - shown.height
          : Math.max(EDGE, window.innerHeight - EDGE - shown.height);
    if (place.top !== top) setPlace({ left: place.left, width: place.width, top });
  }, [place]);

  useEffect(() => {
    if (!place) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPlace(null);
    };
    const onScroll = () => setPlace(null);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [place]);

  return (
    <Tag
      ref={ref as never}
      className={className}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={focusable ? show : undefined}
      onBlur={focusable ? hide : undefined}
      tabIndex={focusable ? 0 : undefined}
      role={focusable ? "group" : undefined}
      aria-label={focusable ? label : undefined}
      aria-describedby={focusable && place ? id : undefined}
    >
      {children}
      {place &&
        createPortal(
          <div
            ref={cardRef}
            id={id}
            role="tooltip"
            style={{ position: "fixed", ...place }}
            className="pointer-events-none z-50 animate-rise rounded-card bg-paper p-4 text-left text-sm leading-snug text-ink shadow-lift ring-1 ring-line-strong"
          >
            {card}
          </div>,
          document.body,
        )}
    </Tag>
  );
}

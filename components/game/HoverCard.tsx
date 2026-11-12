"use client";

import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** One fixed width, so the card does not jump between units. */
const CARD_WIDTH = 304;

/** True inside a card opened by keyboard focus: it cannot be scrolled, so nothing in it should be clipped. */
const OpenedByFocus = createContext(false);

/**
 * Long text inside a card, clipped to about `lines` lines with a fade, and
 * scrollable by wheel or touch. Shown in full when the card was opened by
 * keyboard focus (which cannot scroll it). Screen readers always get it all.
 */
export function CardClamp({ lines = 6, children }: { lines?: number; children: ReactNode }) {
  const byFocus = useContext(OpenedByFocus);
  const box = useRef<HTMLDivElement | null>(null);
  const [clipped, setClipped] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (el) setClipped(el.scrollHeight > el.clientHeight + 1);
  }, [byFocus]);
  if (byFocus) return <>{children}</>;
  return (
    <div
      ref={box}
      onScroll={(event) => {
        const el = event.currentTarget;
        setClipped(el.scrollTop + el.clientHeight < el.scrollHeight - 1);
      }}
      className={`overflow-y-auto overscroll-contain ${clipped ? "[mask-image:linear-gradient(to_bottom,black_calc(100%-2rem),transparent)]" : ""}`}
      style={{ maxHeight: `calc(${lines} * 1.375em)` }}
    >
      {children}
    </div>
  );
}
const EDGE = 8;
/** Room a card usually needs below its trigger before it flips above. */
const ROOM_BELOW = 320;
/** Time to move the pointer from the trigger onto the card (to scroll a tall one) before it closes. */
const CLOSE_DELAY = 120;

/** Where the card goes for a trigger: centred under it, or above it when there is more room there. */
function placeFor(trigger: HTMLElement | null): CSSProperties | null {
  const box = trigger?.getBoundingClientRect();
  if (!box) return null;
  // clientWidth leaves out the scroll bar, which innerWidth counts.
  const room = document.documentElement.clientWidth;
  const width = Math.min(CARD_WIDTH, room - EDGE * 2);
  const left = Math.max(EDGE, Math.min(box.left + box.width / 2 - width / 2, room - width - EDGE));
  const below = window.innerHeight - box.bottom;
  const maxHeight = window.innerHeight - EDGE * 2;
  return below >= ROOM_BELOW || below >= box.top
    ? { left, width, maxHeight, top: box.bottom + EDGE }
    : { left, width, maxHeight, bottom: window.innerHeight - box.top + EDGE };
}

/**
 * Shows an information card beside whatever it wraps while the pointer is
 * over it, the way the game explains a unit or trait on hover. A tap opens
 * it on a phone and a tap anywhere else closes it. With `focusable` it also
 * opens on keyboard focus (of the trigger itself, not of a focusable thing
 * inside it) and is announced as the trigger's description. The card is
 * placed against the window and drawn at the end of the page, so scrolling
 * or moving (transformed) boxes around the trigger cannot cut it off; it is
 * never taller than the window (a tall card scrolls inside), and it closes
 * on page scroll or Escape.
 */
export function HoverCard({
  card,
  children,
  className = "",
  focusable = false,
  label,
  as: Tag = "div",
  hover = true,
}: {
  card: ReactNode;
  children: ReactNode;
  className?: string;
  focusable?: boolean;
  /** Spoken name of the trigger when it can take focus. */
  label?: string;
  /** "span" inside a button or a line of text, where a div is not allowed. */
  as?: "div" | "span";
  /** False: only keyboard focus opens it (a target too small to point at; see ItemIcon). */
  hover?: boolean;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useId();
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const [byFocus, setByFocus] = useState(false);

  function cancelClose() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }
  function show(focused = false) {
    setByFocus(focused);
    cancelClose();
    const next = placeFor(ref.current);
    if (next) setPlace(next);
  }
  const hide = () => {
    cancelClose();
    setPlace(null);
  };
  const hideSoon = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setPlace(null), CLOSE_DELAY);
  };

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
    if (place.top !== top) setPlace({ left: place.left, width: place.width, maxHeight: place.maxHeight, top });
  }, [place]);

  useEffect(() => {
    if (!place) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPlace(null);
    };
    // Scrolling the page closes the card, except while the trigger has keyboard focus (focusing
    // it may scroll it into view): then the card follows it. Scrolling inside a tall card does neither.
    const onScroll = (event: Event) => {
      if (cardRef.current?.contains(event.target as Node)) return;
      const next = ref.current && document.activeElement === ref.current ? placeFor(ref.current) : null;
      setPlace(next);
    };
    // A tap or click anywhere outside the trigger and the card closes it (phones have no pointer to move away).
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!ref.current?.contains(target) && !cardRef.current?.contains(target)) setPlace(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [place]);

  useEffect(() => cancelClose, []);

  return (
    <Tag
      ref={ref as never}
      className={className}
      onMouseEnter={hover ? () => show() : undefined}
      onMouseLeave={hover ? hideSoon : undefined}
      onPointerDown={
        hover
          ? (event: ReactPointerEvent) => {
              if (event.pointerType !== "mouse") show();
            }
          : undefined
      }
      onFocus={focusable ? (event: FocusEvent) => event.target === event.currentTarget && show(true) : undefined}
      onBlur={focusable ? (event: FocusEvent) => event.target === event.currentTarget && hide() : undefined}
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
            onMouseEnter={cancelClose}
            onMouseLeave={hideSoon}
            className="z-50 animate-rise overflow-y-auto overscroll-contain rounded-card bg-paper p-4 text-left text-sm leading-snug text-ink shadow-lift ring-1 ring-line-strong motion-reduce:animate-none"
          >
            <OpenedByFocus.Provider value={byFocus}>{card}</OpenedByFocus.Provider>
          </div>,
          document.body,
        )}
    </Tag>
  );
}

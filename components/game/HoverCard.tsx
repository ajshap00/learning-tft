"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { calm, EASE_SNAP, MOTION, play } from "./motion";
import { movedEnough } from "@/lib/game/drag";

/** One fixed width, so the card does not jump between units. */
const CARD_WIDTH = 304;
const EDGE = 8;
/** Room a card usually needs below its trigger before it flips above. */
const ROOM_BELOW = 320;
/** Pause before a card opens, so sweeping the pointer across a row does not flash cards. */
const OPEN_DELAY = 150;
/** Time to move the pointer from the trigger onto the card (to scroll a tall one) before it closes. */
const CLOSE_DELAY = 120;

/** True inside a card opened by keyboard focus: it cannot be scrolled, so nothing in it should be clipped. */
const OpenedByFocus = createContext(false);

/**
 * Where an element sits relative to hover cards: "none" (free), "trigger"
 * (inside something that already opens a card) or "card" (inside an open
 * card). Shared parts (unit portraits, item icons, trait badges) open their
 * own card only where it makes sense: never inside a card (no cards in
 * cards: they show their name as a plain tooltip instead), and portraits and
 * badges not inside a trigger that already opens the same card.
 */
export type HoverScope = "none" | "trigger" | "card";
const Scope = createContext<HoverScope>("none");
export function useHoverScope(): HoverScope {
  return useContext(Scope);
}

/**
 * Long text inside a card, clipped to about `lines` lines with a fade, and
 * scrollable by wheel or touch. Shown in full when the card was opened by
 * keyboard focus. Screen readers always get it all. While it scrolls it is a
 * Tab stop named `label`, so the keyboard can scroll it too.
 */
export function CardClamp({ lines = 6, label = "Full text", children }: { lines?: number; label?: string; children: ReactNode }) {
  const byFocus = useContext(OpenedByFocus);
  const box = useRef<HTMLDivElement | null>(null);
  const [clipped, setClipped] = useState(false);
  const [scrolls, setScrolls] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    const over = el ? el.scrollHeight > el.clientHeight + 1 : false;
    setClipped(over);
    setScrolls(over);
  }, [byFocus]);
  if (byFocus) return <>{children}</>;
  return (
    <div
      ref={box}
      // A box that scrolls can take focus, so the arrow keys scroll it too.
      tabIndex={scrolls ? 0 : undefined}
      role={scrolls ? "group" : undefined}
      aria-label={scrolls ? label : undefined}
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

/*
 * One card open at a time across the page. Triggers the pointer is over are
 * kept in the order it entered them (a trigger inside another, like an item
 * on a unit's space, comes after its outer one), and the card belongs to the
 * last of them: leaving an inner trigger hands the card back to the outer
 * one. The first card opens after OPEN_DELAY; while one is open, moving to a
 * neighbour switches at once.
 *
 * A trigger counts only once the pointer has really moved. When the page
 * changes under a resting pointer (a lesson step opens where its Next button
 * was, the page scrolls), the browser reports the pointer entering whatever is
 * now under it, with no movement: that must not open a card. So a trigger
 * entered is "armed" by the next pointer move to a new spot (a real entry is
 * always followed by one), and only armed triggers own the card.
 */
/** `quiet`: another card was open a moment ago (the pointer moved to a neighbour), so this one switches in without a fade. `instant`: it is being replaced, so it goes at once. */
type Entry = { show: (byFocus: boolean, quiet: boolean) => void; hide: (instant: boolean) => void };
const hovered: Entry[] = [];
/** Hovered triggers the pointer has moved over since entering them (see above). */
const armed = new Set<Entry>();
let active: Entry | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
/** Where the mouse last moved to, so a move event that goes nowhere does not arm a trigger. */
let lastMove: { x: number; y: number } | null = null;
/** HoverCards on the page, so the one pointer listener is added with the first and removed with the last. */
let mounted = 0;

function onMove(event: PointerEvent) {
  if (event.pointerType !== "mouse") return;
  if (lastMove && lastMove.x === event.clientX && lastMove.y === event.clientY) return;
  lastMove = { x: event.clientX, y: event.clientY };
  const fresh = hovered.filter((entry) => !armed.has(entry));
  if (fresh.length === 0) return;
  fresh.forEach((entry) => armed.add(entry));
  settle(active ? 0 : OPEN_DELAY);
}
function listen() {
  if (mounted++ === 0) document.addEventListener("pointermove", onMove, { capture: true, passive: true });
}
function unlisten() {
  if (--mounted === 0) document.removeEventListener("pointermove", onMove, { capture: true });
}

function clearTimer() {
  if (timer) clearTimeout(timer);
  timer = null;
}
function activate(entry: Entry | null, byFocus = false) {
  clearTimer();
  // Moving from one card to a neighbour swaps them at once; only a true close fades out.
  const switching = active !== null && active !== entry && entry !== null;
  if (active && active !== entry) active.hide(switching);
  active = entry;
  entry?.show(byFocus, switching);
}
function settle(delay: number) {
  clearTimer();
  timer = setTimeout(() => {
    timer = null;
    const top = hovered.findLast((entry) => armed.has(entry)) ?? null;
    if (top !== active) activate(top);
  }, delay);
}
const store = {
  /** Kept in order but not armed: the pointer move that follows a real entry arms it (onMove). */
  enter(entry: Entry) {
    if (!hovered.includes(entry)) hovered.push(entry);
  },
  leave(entry: Entry) {
    const at = hovered.indexOf(entry);
    if (at >= 0) hovered.splice(at, 1);
    armed.delete(entry);
    settle(CLOSE_DELAY);
  },
  /** The pointer reached the open card: keep it. */
  holdCard() {
    clearTimer();
  },
  open(entry: Entry, byFocus: boolean) {
    activate(entry, byFocus);
  },
  close(entry: Entry) {
    const at = hovered.indexOf(entry);
    if (at >= 0) hovered.splice(at, 1);
    armed.delete(entry);
    if (active === entry) activate(null);
  },
  closeAll() {
    hovered.length = 0;
    armed.clear();
    activate(null);
  },
  isActive(entry: Entry) {
    return active === entry;
  },
};

/**
 * Shows an information card beside whatever it wraps, the way the game
 * explains a unit, trait or item: when the pointer rests on it (after a
 * short pause, so sweeping across a row does not flash cards), on keyboard
 * focus with `focusable`, and on a tap on touch screens (a second tap or a
 * tap elsewhere closes it). One card is open at a time. The card is placed
 * against the window and drawn at the end of the page, never runs off
 * screen (a tall card scrolls inside; opened by keyboard, the arrow and page
 * keys scroll it), and closes on Escape or page scroll.
 * `card` can be a function so its content is only built while it is open
 * (pages with hundreds of units would otherwise carry hundreds of cards).
 */
export function HoverCard({
  card,
  children,
  className = "",
  focusable = false,
  label,
  as: Tag = "div",
  hover = true,
  title,
  shy = false,
  touch = "tap",
}: {
  card: ReactNode | (() => ReactNode);
  children: ReactNode;
  className?: string;
  /** Opens on keyboard focus. "auto": only when not inside a button or link (which already takes focus). */
  focusable?: boolean | "auto";
  /** Spoken name of the trigger when it can take focus. */
  label?: string;
  /** "span" inside a button or a line of text, where a div is not allowed. */
  as?: "div" | "span";
  /** False: only keyboard focus opens it. */
  hover?: boolean;
  /** Plain tooltip text (used where a card cannot open, see useHoverScope). */
  title?: string;
  /**
   * For cards added automatically (a portrait or badge that opens its own
   * card): stay off inside a button or link, which has a job of its own, and
   * inside anything marked `data-no-cards` (a quiz answer must not show the
   * answer).
   */
  shy?: boolean;
  /**
   * How a finger opens it: "tap" (a tap toggles it) or "hold" (a press held still for a moment), for a trigger
   * whose tap has a job of its own (a practice-round bench unit is picked up by a tap; a card opened by the tap
   * could cover the slot and take the click). The mouse is the same either way.
   */
  touch?: "tap" | "hold";
}) {
  const ref = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const id = useId();
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const [byFocus, setByFocus] = useState(false);
  const [canFocus, setCanFocus] = useState(focusable === true);
  const [blocked, setBlocked] = useState(false);
  // The card fades and grows in when it opens, and fades out when it closes (none under reduced motion).
  const entering = useRef(false);
  const leaving = useRef<Animation | null>(null);
  // This trigger's handle in the page-wide store (made once; the callbacks only read refs and set state).
  const [me] = useState<Entry>(() => ({
    show: (focused, quiet) => {
      const next = placeFor(ref.current);
      if (!next) return;
      const wasLeaving = leaving.current;
      leaving.current = null;
      wasLeaving?.cancel();
      entering.current = !quiet && !wasLeaving;
      setByFocus(focused);
      setPlace(next);
    },
    hide: (instant) => {
      const el = cardRef.current;
      if (instant || !el || calm() || leaving.current) {
        if (instant || !el || calm()) setPlace(null);
        return;
      }
      const out = el.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.97)" }], {
        duration: MOTION.quick,
        easing: EASE_SNAP,
        fill: "forwards",
      });
      out.id = "card-out";
      leaving.current = out;
      out.addEventListener("finish", () => {
        if (leaving.current !== out) return;
        leaving.current = null;
        setPlace(null);
      });
    },
  }));

  // "auto": take focus only where no button or link around it already does. `shy`: no card at all there.
  useEffect(() => {
    const around = ref.current?.parentElement;
    const off = shy && Boolean(around?.closest("button, a, [data-no-cards]"));
    setBlocked(off);
    if (off) setCanFocus(false);
    else if (focusable === "auto") setCanFocus(!around?.closest("button, a[href], [tabindex]:not([tabindex=\"-1\"])"));
    else setCanFocus(focusable);
  }, [focusable, shy]);
  const pointing = hover && !blocked;
  // Switched off (a unit picked up on the board): a card it opened closes.
  useEffect(() => {
    if (!pointing) store.close(me);
  }, [pointing, me]);

  // Once the card's height is known, keep it inside the window: below the trigger if it fits,
  // else above it, else pinned to the window's edge (covering the trigger rather than running off).
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (place && card && entering.current) {
      entering.current = false;
      // Grows from the side that faces its trigger.
      card.style.transformOrigin = place.bottom !== undefined ? "50% 100%" : "50% 0";
      play(card, [{ opacity: 0, transform: `translateY(${place.bottom !== undefined ? 4 : -4}px) scale(0.96)` }, { opacity: 1, transform: "none" }], {
        speed: "quick",
        id: "card-in",
      });
    }
    const shown = card?.getBoundingClientRect();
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
      if (event.key === "Escape") store.closeAll();
    };
    // Where the trigger was when the card was placed: the card follows it, and only a scroll that moves it counts.
    const spot = () => {
      const box = ref.current?.getBoundingClientRect();
      return box ? `${box.left} ${box.top}` : undefined;
    };
    let lastSpot = spot();
    // Scrolling the page closes the card, except while the trigger has keyboard focus (focusing
    // it may scroll it into view): then the card follows it. Scrolling inside a tall card does neither,
    // and nor does a scroll that leaves the trigger where it was: a box that does not hold it (on a phone,
    // a press on a game picture picks its part, and the row of part names above slides sideways to that
    // name), or the browser keeping the page still while the content above grows.
    const onScroll = (event: Event) => {
      const target = event.target as Node;
      if (cardRef.current?.contains(target)) return;
      if (target !== document && ref.current && !target.contains(ref.current)) return;
      if (spot() === lastSpot) return;
      if (ref.current && document.activeElement === ref.current) setPlace(placeFor(ref.current));
      else store.close(me);
    };
    // A tap or click anywhere outside the trigger and the card closes it.
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!ref.current?.contains(target) && !cardRef.current?.contains(target)) store.close(me);
    };
    // The page above the trigger can change height while the card is open (a press on a game picture
    // shows that part's explanation above it): the card moves with its trigger.
    const moved = new ResizeObserver(() => {
      const now = spot();
      if (now === undefined || now === lastSpot) return;
      lastSpot = now;
      setPlace(placeFor(ref.current));
    });
    moved.observe(document.body);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    document.addEventListener("pointerdown", onDown);
    return () => {
      moved.disconnect();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [place, me]);

  useEffect(() => {
    listen();
    return () => {
      unlisten();
      store.close(me);
    };
  }, [me]);

  const content = place ? (typeof card === "function" ? card() : card) : null;
  return (
    <Tag
      ref={ref as never}
      className={className}
      title={title}
      // Mouse only: on touch, the compatibility mouse events after a tap would close the card the tap opened.
      onPointerEnter={pointing ? (event: ReactPointerEvent) => event.pointerType === "mouse" && store.enter(me) : undefined}
      onPointerLeave={pointing ? (event: ReactPointerEvent) => event.pointerType === "mouse" && store.leave(me) : undefined}
      onPointerDown={
        pointing
          ? (event: ReactPointerEvent) => {
              if (event.pointerType === "mouse" || cardRef.current?.contains(event.target as Node)) return;
              if (touch === "hold") {
                holdToOpen(event, me);
                return;
              }
              // Touch: a tap toggles this card; an inner trigger's tap wins over its outer one.
              event.stopPropagation();
              if (store.isActive(me)) store.close(me);
              else store.open(me, false);
            }
          : undefined
      }
      onFocus={canFocus ? (event: FocusEvent) => event.target === event.currentTarget && store.open(me, true) : undefined}
      onKeyDown={
        canFocus && place && byFocus
          ? (event: ReactKeyboardEvent) => {
              // A card opened by keyboard shows all its text; when that runs past the window, the arrow and page keys scroll it.
              const el = cardRef.current;
              const step = { ArrowDown: 40, ArrowUp: -40, PageDown: 0.9, PageUp: -0.9 }[event.key];
              if (!el || step === undefined || el.scrollHeight <= el.clientHeight + 1) return;
              event.preventDefault();
              el.scrollBy({ top: Math.abs(step) < 1 ? step * el.clientHeight : step });
            }
          : undefined
      }
      onBlur={
        canFocus
          ? (event: FocusEvent) =>
              event.target === event.currentTarget && !cardRef.current?.contains(event.relatedTarget as Node | null) && store.close(me)
          : undefined
      }
      tabIndex={canFocus ? 0 : undefined}
      role={canFocus ? "group" : undefined}
      aria-label={canFocus ? label : undefined}
      aria-describedby={place ? id : undefined}
    >
      <Scope.Provider value="trigger">{children}</Scope.Provider>
      {place &&
        createPortal(
          <div
            ref={cardRef}
            id={id}
            role="tooltip"
            style={{ position: "fixed", ...place }}
            onPointerEnter={(event) => event.pointerType === "mouse" && store.holdCard()}
            onPointerLeave={(event) => event.pointerType === "mouse" && store.leave(me)}
            className="z-50 overflow-y-auto overscroll-contain rounded-card bg-paper p-4 text-left text-sm leading-snug text-ink shadow-lift ring-1 ring-line-strong"
          >
            <Scope.Provider value="card">
              <OpenedByFocus.Provider value={byFocus}>{content}</OpenedByFocus.Provider>
            </Scope.Provider>
          </div>,
          document.body,
        )}
    </Tag>
  );
}

/** How long a finger rests on a "hold" trigger before its card opens, in ms. */
const HOLD_MS = 450;

/**
 * A "hold" trigger's press: the card opens once the finger has rested still for `HOLD_MS` (a move past the drag
 * threshold, a lift or a cancel first leaves it shut, so the tap or drag does its own job). The click that ends
 * a hold that opened the card is swallowed, so it never also picks the unit up.
 */
function holdToOpen(event: ReactPointerEvent, me: Entry) {
  const from = { x: event.clientX, y: event.clientY };
  const id = event.pointerId;
  let opened = false;
  const timer = window.setTimeout(() => {
    opened = true;
    store.open(me, false);
  }, HOLD_MS);
  const move = (e: PointerEvent) => {
    if (e.pointerId === id && movedEnough(from, { x: e.clientX, y: e.clientY })) end();
  };
  const lift = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    end();
    if (!opened) return;
    const swallow = (c: Event) => {
      c.stopPropagation();
      c.preventDefault();
    };
    window.addEventListener("click", swallow, { capture: true, once: true });
    // A finger's click comes a little after the lift (not in the same task, as a mouse's does).
    window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 350);
  };
  function end() {
    window.clearTimeout(timer);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", lift);
    window.removeEventListener("pointercancel", end);
  }
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", lift);
  window.addEventListener("pointercancel", end);
}

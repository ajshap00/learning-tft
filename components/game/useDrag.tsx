"use client";

import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { movedEnough } from "@/lib/game/drag";

/** Stops the next click (the one a drag's release sends) if it comes within `ms`; after that clicks go through again. */
export function swallowNextClick(ms: number) {
  const swallow = (c: Event) => {
    c.stopPropagation();
    c.preventDefault();
  };
  window.addEventListener("click", swallow, { capture: true, once: true });
  window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), ms);
}

/** A drag in progress: what is being carried, where the pointer is, and the `data-drop` target under it. */
type DragState<S> = { source: S; x: number; y: number; over: string | null };

/**
 * Props to spread on a draggable button. `touchAction: none` lets a finger drag it instead of scrolling the
 * page; stopping `dragstart` keeps the browser's own picture drag (which would cancel the pointer) out of it.
 */
type DragHandlers = {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onDragStart: (event: DragEvent<HTMLElement>) => void;
  style: CSSProperties;
};

/**
 * Drag and drop with pointer events, so a mouse and a finger work the same
 * (no HTML drag API, no library). Spread `bind(source)` on each draggable
 * button and mark each place it can land with a `data-drop` id inside
 * `root`. A press that moves less than the threshold stays a plain click
 * (pick-then-place, the keyboard path, keeps working); a longer move is a
 * drag: `onStart` runs, `drag` follows the pointer, and on release `onDrop`
 * gets the source and the `data-drop` id under the pointer (null outside any
 * target, which the caller treats as "put it back"). The click that follows
 * a drag is swallowed. The pointer is captured on the button, and its moves
 * are followed on the window, so a button that redraws mid-drag does not
 * lose it. While a drag runs, the page carries `data-dragging` (hover cards
 * stay hidden, see globals.css).
 */
export function useDrag<S>({
  root,
  onStart,
  onDrop,
}: {
  root: RefObject<HTMLElement | null>;
  onStart?: (source: S) => void;
  /** `at`: where the pointer was let go (a caller can slide the unit from there). */
  onDrop: (source: S, target: string | null, at: { x: number; y: number }) => void;
}) {
  const [drag, setDrag] = useState<DragState<S> | null>(null);
  const handlers = useRef({ onStart, onDrop });
  useEffect(() => {
    handlers.current = { onStart, onDrop };
  });
  // Stops following the pointer (also when the component goes away mid-press).
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    document.documentElement.dataset.dragging = "";
    return () => {
      delete document.documentElement.dataset.dragging;
    };
  }, [dragging]);

  function targetAt(x: number, y: number): string | null {
    const el = document.elementFromPoint(x, y)?.closest("[data-drop]");
    return el && root.current?.contains(el) ? el.getAttribute("data-drop") : null;
  }

  function bind(source: S): DragHandlers {
    return {
      onPointerDown(event) {
        if (!event.isPrimary || event.button !== 0) return;
        stop.current?.();
        const from = { x: event.clientX, y: event.clientY };
        const id = event.pointerId;
        let moving = false;
        try {
          event.currentTarget.setPointerCapture(id);
        } catch {
          // Capture is a nicety: the window listeners below follow the pointer either way.
        }
        const move = (e: globalThis.PointerEvent) => {
          if (e.pointerId !== id) return;
          const at = { x: e.clientX, y: e.clientY };
          if (!moving) {
            if (!movedEnough(from, at)) return;
            moving = true;
            handlers.current.onStart?.(source);
          }
          setDrag({ source, ...at, over: targetAt(at.x, at.y) });
        };
        const up = (e: globalThis.PointerEvent) => {
          if (e.pointerId !== id) return;
          finish();
          if (!moving) return;
          // The click this release would send is not a "pick up".
          swallowNextClick(0);
          handlers.current.onDrop(source, targetAt(e.clientX, e.clientY), { x: e.clientX, y: e.clientY });
        };
        const cancel = (e: globalThis.PointerEvent) => {
          if (e.pointerId === id) finish();
        };
        function finish() {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("pointercancel", cancel);
          stop.current = null;
          setDrag(null);
        }
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", cancel);
        stop.current = finish;
      },
      onDragStart: (event) => event.preventDefault(),
      style: { touchAction: "none" },
    };
  }

  return { drag, bind };
}

/** The copy of a dragged unit or item that follows the pointer, drawn above the page. */
export function DragGhost({ at, children }: { at: { x: number; y: number } | null; children: ReactNode }) {
  if (!at || typeof document === "undefined") return null;
  return createPortal(
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-50 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_8px_12px_rgb(0_0_0/0.6)]"
      // Moved with a transform, not left/top, so following the pointer never re-lays out the page.
      style={{ transform: `translate3d(${at.x}px, ${at.y}px, 0)` }}
    >
      {children}
    </div>,
    document.body,
  );
}

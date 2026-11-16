"use client";

import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";

/**
 * The header's drop-down panels (the phone Menu and the Account menu) behave
 * alike: the panel is open for the address it was opened on, so moving to
 * another page closes it; a tap outside the panel and its button closes it
 * (the tap still reaches what it hit); Escape closes it and returns focus to
 * the button; and tabbing out of the wrapper closes it without moving focus.
 * The panel stays drawn with data-state="open" or "closed" and `inert` while
 * closed, so it fades in and out (`motion-pop` in globals.css).
 */
/**
 * A panel row for the page you are on: a lit row with a thin yellow marker at
 * its left edge (plus "You are here" in words), not a solid yellow fill,
 * which means "the next step" (docs/design-system.md). Not a yellow ring
 * either: that is the keyboard focus ring.
 */
export const PANEL_ITEM_CURRENT = "bg-raised text-ink shadow-[inset_4px_0_0_0_var(--color-accent)]";

export function useDropPanel(pathname: string | null) {
  const [openOn, setOpenOn] = useState<string | null | undefined>(undefined);
  const open = openOn !== undefined && openOn === pathname;
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (target && (panel.current?.contains(target) || button.current?.contains(target))) return;
      setOpenOn(undefined);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close(refocus: boolean) {
    setOpenOn(undefined);
    if (refocus) button.current?.focus();
  }

  return {
    open,
    button,
    panel,
    panelId,
    close,
    toggle: () => (open ? close(false) : setOpenOn(pathname)),
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      if (event.key === "Escape" && open) {
        event.stopPropagation();
        close(true);
      }
    },
    /** On the wrapper around the button and panel: focus moving somewhere outside it closes the panel. */
    onBlur(event: FocusEvent<HTMLElement>) {
      const next = event.relatedTarget as Node | null;
      if (open && next && !event.currentTarget.contains(next)) setOpenOn(undefined);
    },
  };
}

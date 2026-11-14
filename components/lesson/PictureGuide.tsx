"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { guideCss } from "@/lib/lessons/focus-regions";
import { ArrowDownIcon } from "./icons";

/** The part of the picture the open card points at, with its words ("the damage checklist"). */
export type PictureFocus = { region: string; label: string };

const STORE_KEY = "ltft.picture-guide";

/** The two quiet controls above the picture: underlined words, a 44px row, lit on hover. */
const CONTROL =
  "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-control bg-transparent px-3 text-sm font-bold text-ink-muted underline underline-offset-4 hover:bg-surface hover:text-ink";

const RegionContext = createContext<string | null>(null);

/**
 * For a picture that has its own way to point at a part (the game screen's picked part): the part the open card
 * points at while the guide is on, or null.
 */
export function useFocusedRegion(): string | null {
  return useContext(RegionContext);
}

/** The reader's choice to see the whole picture undimmed, remembered on this device (never needed to work). */
function readShowAll(): boolean {
  try {
    return window.localStorage.getItem(STORE_KEY) === "all";
  } catch {
    return false;
  }
}

function writeShowAll(all: boolean) {
  try {
    if (all) window.localStorage.setItem(STORE_KEY, "all");
    else window.localStorage.removeItem(STORE_KEY);
  } catch {
    // Storage blocked: the choice lasts until the page is left.
  }
}

/**
 * The lesson picture with a guide for the eye. When the open card points at a
 * part of the picture (a section's `focus`), that part gets a dashed cream
 * outline and the other marked parts (`focusRegion` in lib/lessons/focus-regions)
 * are dimmed (`guideCss`): still visible, still usable, and lit again under the
 * pointer or keyboard focus. Above the picture, "Look here first: ..." on the
 * first card and "In the picture: ..." after it with two quiet controls on the
 * same line, then the picture's task in quieter type. The controls: "Show me" while the part is out of the
 * window (scrolls to it and moves focus there) and "Show everything" to turn
 * the dimming off (remembered on this device; "Guide me" turns it back on). A
 * card that points at nothing shows the picture as it is, under the "Play with
 * the picture." line.
 *
 * Only looks change: nothing is hidden from screen readers or the keyboard, and
 * the dim fades (instant under reduced motion, by the global rule).
 */
export function PictureGuide({
  focus,
  number,
  task,
  children,
}: {
  /** The open card's part of the picture, or null. */
  focus: PictureFocus | null;
  /** The open card's number (1 on the first card), or null when no card is open (a replay's folded refresher). */
  number: number | null;
  /** The lesson's one line saying what to do with the picture. */
  task: string;
  children: ReactNode;
}) {
  const scope = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [showAll, setShowAll] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const guided = Boolean(focus) && !showAll;
  const region = guided && focus ? focus.region : null;

  useEffect(() => {
    // Read once after the first paint; the server and the first paint always start guided.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (readShowAll()) setShowAll(true);
  }, []);

  // When the lit part is wholly out of the window (a tall picture, or a phone), offer to bring it into view. The
  // part is looked up afresh on each check, because a picture may redraw it (a new fight, a new question).
  useEffect(() => {
    if (!region) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOffscreen(false);
      return;
    }
    let frame = 0;
    const check = () => {
      frame = 0;
      const parts = Array.from(boxRef.current?.querySelectorAll<HTMLElement>(`[data-focus-region="${region}"]`) ?? []);
      const seen = parts.some((part) => {
        const box = part.getBoundingClientRect();
        return box.height > 0 && box.bottom > 0 && box.top < window.innerHeight;
      });
      setOffscreen(parts.length > 0 && !seen);
    };
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    const resize = new ResizeObserver(soon);
    if (boxRef.current) resize.observe(boxRef.current);
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
    };
  }, [region]);

  function toggle() {
    const next = !showAll;
    setShowAll(next);
    writeShowAll(next);
  }

  function bringIntoView() {
    const el = region ? boxRef.current?.querySelector<HTMLElement>(`[data-focus-region="${region}"]`) : null;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    // The button goes once the part is in view, so focus moves to the part itself instead of falling to the page.
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  }

  const css = guideCss(scope, region);

  const lead = number === 1 ? "Look here first:" : "In the picture:";

  return (
    <div ref={boxRef} data-guide={scope}>
      <style>{css}</style>
      {/* The lead and the two quiet controls share one line (they wrap under it in a narrow column), then the task,
          so the picture and its first control start as high as they can. */}
      <div className="mb-3">
        <div className="flex flex-wrap items-center gap-x-4">
          {guided && focus ? (
            <p className="m-0 text-lg leading-snug font-bold">
              {lead} <span className="text-accent">{focus.label}</span>
            </p>
          ) : (
            <p className="m-0 max-w-prose text-lg leading-snug">
              <span className="font-bold text-accent">Play with the picture.</span> {task}
            </p>
          )}
          {focus && (
            <div className="-mx-3 flex flex-wrap items-center">
              {guided && offscreen && (
                <button type="button" onClick={bringIntoView} className={CONTROL}>
                  <ArrowDownIcon size={16} />
                  Show me
                </button>
              )}
              <button type="button" onClick={toggle} className={CONTROL}>
                {showAll ? "Guide me" : "Show everything"}
              </button>
            </div>
          )}
        </div>
        {guided && focus && <p className="m-0 max-w-prose text-base leading-snug text-ink-muted">{task}</p>}
      </div>
      <RegionContext.Provider value={region}>{children}</RegionContext.Provider>
    </div>
  );
}

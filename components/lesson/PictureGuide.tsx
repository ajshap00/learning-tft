"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowDownIcon } from "./icons";

/** The part of the picture the open card points at, with its words ("the damage checklist"). */
export type PictureFocus = { region: string; label: string };

const STORE_KEY = "ltft.picture-guide";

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
 * part of the picture (a section's `focus`), that part is lit with a yellow
 * ring and the other marked parts (`focusRegion` in lib/lessons/focus-regions)
 * are dimmed: still visible, still usable, and lit again under the pointer or
 * keyboard focus. Above the picture, the card's number and "Look here first:
 * ..." on the first card, "In the picture: ..." after it, then the picture's
 * task in quieter type. "Show everything" turns the dimming off (remembered on
 * this device); "Guide me" turns it back on. A card that points at nothing
 * shows the picture as it is, under the "Play with the picture." line.
 *
 * Only looks change: nothing is hidden from screen readers or the keyboard, and
 * the dim and ring fade (instant under reduced motion, by the global rule).
 */
export function PictureGuide({
  focus,
  number,
  task,
  children,
}: {
  /** The open card's part of the picture, or null. */
  focus: PictureFocus | null;
  /** The open card's number (1 on the first card), or null on the New words card. */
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

  // When the lit part is out of the window (a tall picture, or a phone), offer to bring it into view.
  useEffect(() => {
    const el = region ? boxRef.current?.querySelector(`[data-focus-region="${region}"]`) : null;
    if (!el || typeof IntersectionObserver === "undefined") {
      setOffscreen(false);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setOffscreen(!entry.isIntersecting), { threshold: 0.25 });
    observer.observe(el);
    return () => observer.disconnect();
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
  }

  const box = `[data-guide="${scope}"]`;
  // Region names are checked by the lesson loader (lowercase words and hyphens), so they are safe in a selector.
  const css = region
    ? `${box} [data-focus-region]{transition:opacity 320ms var(--ease-snap),filter 320ms var(--ease-snap),box-shadow 320ms var(--ease-snap)}
${box} [data-focus-region]:not([data-focus-region="${region}"]):not(:has([data-focus-region="${region}"])):not([data-focus-region="${region}"] *){opacity:.42;filter:saturate(.35)}
${box} [data-focus-region]:not([data-focus-region="${region}"]):is(:hover,:focus-within){opacity:1;filter:none}
${box} [data-focus-region="${region}"]{box-shadow:0 0 0 2px var(--color-accent),0 0 28px 2px rgb(255 202 44 / 0.2)}`
    : `${box} [data-focus-region]{transition:opacity 320ms var(--ease-snap),filter 320ms var(--ease-snap),box-shadow 320ms var(--ease-snap)}`;

  const lead = number === 1 ? "Look here first:" : "In the picture:";

  return (
    <div ref={boxRef} data-guide={scope}>
      <style>{css}</style>
      <div className="mb-3 flex items-start gap-3">
        {guided && number !== null && (
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent font-display text-base leading-none text-on-accent"
          >
            {number}
          </span>
        )}
        <div className="min-w-0 flex-1">
          {/* The line that says where to look, with the two quiet controls at its end (under it when there is no room). */}
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            {guided && focus ? (
              <p className="m-0 min-w-0 flex-1 basis-56 py-1 text-lg leading-snug font-bold">
                {lead} <span className="text-accent">{focus.label}</span>
              </p>
            ) : (
              <p className="m-0 min-w-0 flex-1 basis-56 py-1 text-lg leading-snug">
                <span className="font-bold text-accent">Play with the picture.</span>
                {focus ? "" : ` ${task}`}
              </p>
            )}
            {focus && (
              <div className="-mx-3 flex shrink-0 items-center sm:mx-0">
                {guided && offscreen && (
                  <button
                    type="button"
                    onClick={bringIntoView}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-control bg-transparent px-3 text-sm font-bold text-ink hover:bg-surface"
                  >
                    <ArrowDownIcon size={16} />
                    Show me
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggle}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-control bg-transparent px-3 text-sm font-bold text-ink-muted underline underline-offset-4 hover:bg-surface hover:text-ink"
                >
                  {showAll ? "Guide me" : "Show everything"}
                </button>
              </div>
            )}
          </div>
          {focus && <p className={`m-0 max-w-prose text-base leading-snug ${guided ? "text-ink-muted" : "text-ink"}`}>{task}</p>}
        </div>
      </div>
      <RegionContext.Provider value={region}>{children}</RegionContext.Provider>
    </div>
  );
}

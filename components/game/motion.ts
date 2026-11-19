import { useEffect, useRef, type RefObject } from "react";

/*
 * Motion for the game-screen picture (components/game/*, the cheat sheet's
 * mode switch): one place for the timing tokens and the reduced-motion check.
 *
 * Every animation that answers a change in the practice round (a unit moving,
 * the buy flight, a star-up, the dealt shop, a number ticking, a trait
 * switching on, hover cards, the mode switch, the part-button indicator) is a
 * Web Animation played through `play`, which does nothing when the player
 * asked for less motion (the global reduced-motion rule in globals.css only
 * reaches CSS animations and transitions). Keeping these keyframes in code
 * rather than in globals.css also means they reach the browser with the
 * component: a running dev server keeps serving the globals.css it started
 * with (Turbopack, seen 2026-11-13), so keyframes added there stayed invisible
 * until a restart. Hover and press transitions use Tailwind's
 * `duration-fast` (the `quick` token) with `ease-snap`.
 *
 * Only transform and opacity are animated, once per real change: nothing loops.
 */

/**
 * Durations in ms, the site's three (--dur-fast / --dur-base / --dur-slow in globals.css, 2026-11-18): quick for
 * hover, press and small cues; base for cards, ticks and fades; move for units travelling, the dealt shop and
 * celebrations.
 */
export const MOTION = { quick: 120, base: 200, move: 320 } as const;
export type MotionSpeed = keyof typeof MOTION;

export function duration(speed: MotionSpeed): number {
  return MOTION[speed];
}

/** The site's one curve (the same as --ease in globals.css). */
export const EASE_SNAP = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/** True when the player asked for less motion: scripted animations are skipped. */
export function calm(): boolean {
  return typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Plays a Web Animation unless reduced motion is on. `id` names it, so
 * `document.getAnimations()` shows what ran (flip, buy-flight, star-up ...).
 */
export function play(
  el: Element | null | undefined,
  keyframes: Keyframe[],
  {
    speed = "base",
    ms,
    id,
    delay = 0,
    easing = EASE_SNAP,
  }: { speed?: MotionSpeed; /** A longer one-off (a pulse that fades out), instead of a token. */ ms?: number; id: string; delay?: number; easing?: string },
): Animation | null {
  if (!el || calm() || typeof el.animate !== "function") return null;
  // "backwards": the first frame holds through any delay; when it ends nothing lingers (no fill left in getAnimations).
  const animation = el.animate(keyframes, { duration: ms ?? duration(speed), delay, easing, fill: "backwards" });
  animation.id = id;
  return animation;
}

/** A rectangle's middle. */
export function middle(rect: { left: number; top: number; width: number; height: number }) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/**
 * FLIP: an element that has just moved slides from where it was (`from`, a
 * rectangle measured before the change) to where it is now, scaling between
 * the two sizes (a board space and a bench slot differ). It is lifted above
 * its neighbours while it travels.
 */
export function flipFrom(el: HTMLElement, from: DOMRect | { left: number; top: number; width: number; height: number }, id = "flip", speed: MotionSpeed = "move"): Animation | null {
  const to = el.getBoundingClientRect();
  if (to.width === 0 || from.width === 0) return null;
  const a = middle(from);
  const b = middle(to);
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const scale = from.width / to.width;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(scale - 1) < 0.02) return null;
  const animation = play(el, [{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: "none" }], { speed, id });
  if (!animation) return null;
  const before = el.style.zIndex;
  el.style.zIndex = "30";
  const reset = () => {
    el.style.zIndex = before;
  };
  animation.addEventListener("finish", reset);
  animation.addEventListener("cancel", reset);
  return animation;
}

type PlayOptions = Parameters<typeof play>[2];

/**
 * A ref for an element that plays `keyframes` each time `value` changes
 * (never on the first render): a number ticking, a trait switching on.
 * `keyframes` may depend on the old and new value (gold going up or down).
 */
export function usePlayOnChange<T extends Element, V>(
  value: V,
  keyframes: Keyframe[] | ((before: V, now: V) => Keyframe[] | null),
  options: PlayOptions,
): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const last = useRef(value);
  const config = useRef({ keyframes, options });
  useEffect(() => {
    config.current = { keyframes, options };
  });
  useEffect(() => {
    if (Object.is(last.current, value)) return;
    const before = last.current;
    last.current = value;
    const { keyframes: frames, options: opts } = config.current;
    const list = typeof frames === "function" ? frames(before, value) : frames;
    if (list) play(ref.current, list, opts);
  }, [value]);
  return ref;
}

/** A ref for an element that plays `keyframes` once when it first appears (when `when` is true). */
export function usePlayOnMount<T extends Element>(keyframes: Keyframe[], options: PlayOptions, when = true): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const config = useRef({ keyframes, options, when });
  useEffect(() => {
    const { keyframes: frames, options: opts, when: on } = config.current;
    if (on) play(ref.current, frames, opts);
  }, []);
  return ref;
}

/** Shared keyframes. */
export const FRAMES = {
  /** A number changing: a quick lift and swell. */
  tick: [{ transform: "none" }, { transform: "translateY(-8%) scale(1.24)", offset: 0.35 }, { transform: "none" }],
  /** Something appearing in place: a bought slot, the sell zone. */
  pop: [{ opacity: 0, transform: "scale(0.88)" }, { opacity: 1, transform: "none" }],
  /** A shop card dealt after a reroll. */
  deal: [{ opacity: 0, transform: "translateY(-18px) scale(0.92)" }, { opacity: 1, offset: 0.55 }, { opacity: 1, transform: "none" }],
  /** A line of text or a panel fading in. */
  fadeUp: [{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }],
} satisfies Record<string, Keyframe[]>;

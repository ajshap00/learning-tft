"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { flipFrom, play } from "@/components/game/motion";

/**
 * Slides the things in a lesson picture that moved to their new place (FLIP):
 * every element under `root` carrying `attr` (a stable name as its value) is
 * measured after each change of `trigger`; one whose place changed since the
 * last change slides from where it was. Places are kept relative to `root`, so
 * scrolling the page between presses moves nothing. With `enter`, an element
 * that was not there before grows in where it lands (a unit added at a new
 * level). Played through
 * components/game/motion `flipFrom`: transform only, none under reduced motion.
 */
export function useFlip(root: RefObject<HTMLElement | null>, attr: string, trigger: unknown, {
    enter = false,
    skip,
    speed = "move",
  }: {
    /** New arrivals grow in where they land. */
    enter?: boolean;
    /** How long the slides and arrivals take (a motion token; units travelling by default). */
    speed?: "base" | "move";
    /** Asked after each change: true when this change should not slide (a unit dropped from the pointer is already where it lands). */
    skip?: () => boolean;
  } = {},
) {
  const places = useRef(new Map<string, { left: number; top: number; width: number; height: number }>());
  const ran = useRef(false);
  const skipRef = useRef(skip);
  useEffect(() => {
    skipRef.current = skip;
  });
  useLayoutEffect(() => {
    const box = root.current;
    if (!box) return;
    const origin = box.getBoundingClientRect();
    const els = Array.from(box.querySelectorAll<HTMLElement>(`[${attr}]`));
    const next = new Map<string, { left: number; top: number; width: number; height: number }>();
    const moves: [HTMLElement, { left: number; top: number; width: number; height: number }][] = [];
    const arrivals: HTMLElement[] = [];
    const first = !ran.current;
    ran.current = true;
    for (const el of els) {
      const key = el.getAttribute(attr)!;
      const rect = el.getBoundingClientRect();
      next.set(key, { left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width, height: rect.height });
      const was = places.current.get(key);
      if (was) moves.push([el, { ...was, left: was.left + origin.left, top: was.top + origin.top }]);
      else if (enter && !first) arrivals.push(el);
    }
    places.current = next;
    if (skipRef.current?.()) return;
    for (const [el, from] of moves) flipFrom(el, from, "lesson-flip", speed);
    for (const el of arrivals) play(el, [{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "none" }], { speed, id: "lesson-enter" });
    // `trigger` is the only input: the picture's state after a press.
  }, [root, attr, trigger, enter, speed]);
}

import type { CSSProperties } from "react";
import focus from "@/data/sets/art-focus.json";

/**
 * Where the unit is in its pictures (data/sets/art-focus.json, keyed by unit
 * id, so one entry fixes the crop everywhere that picture appears: board
 * tiles, the board details, lesson and quiz pictures, the cheat sheet, the
 * shop picture and the home page). Owner, 2026-11-15: centre the unit itself,
 * not the picture's middle, and never clip a face. Pure; safe for client
 * components (the file holds a few numbers per unit).
 */

export type Focus = { x: number; y: number; zoom?: number };
type Kind = "splash" | "portrait";

const UNITS = (focus as { units: Record<string, Partial<Record<Kind, Focus>>> }).units;

/** A unit's saved focus for one kind of picture, or null (the default crop). */
export function artFocus(id: string | undefined, kind: Kind): Focus | null {
  return (id && UNITS[id]?.[kind]) || null;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;

/**
 * The CSS that puts a picture's focus point in a box with `object-fit:
 * cover`: `object-position` slides the overflowing side so the focus sits as
 * near `target` as the picture allows (never showing past its edge), then an
 * optional zoom scales around an origin chosen so the focus moves toward
 * `target` while the picture still covers the box. `imageAspect` and
 * `boxAspect` are width / height (the splash is 2, a portrait 1). Without a
 * focus it returns `fallback` as the position.
 */
export function focusStyle(
  f: Focus | null,
  { imageAspect, boxAspect = 1, target = { x: 0.5, y: 0.5 }, fallback = "50% 50%" }: { imageAspect: number; boxAspect?: number; target?: { x: number; y: number }; fallback?: string },
): CSSProperties {
  if (!f) return { objectPosition: fallback };
  // The drawn picture's size in box units (the box is 1 by 1).
  const wide = imageAspect >= boxAspect;
  const iw = wide ? imageAspect / boxAspect : 1;
  const ih = wide ? 1 : boxAspect / imageAspect;
  const px = iw > 1 ? clamp((f.x * iw - target.x) / (iw - 1)) : 0.5;
  const py = ih > 1 ? clamp((f.y * ih - target.y) / (ih - 1)) : 0.5;
  // Where the focus lands in the box after the slide.
  const bx = f.x * iw - px * (iw - 1);
  const by = f.y * ih - py * (ih - 1);
  const style: CSSProperties = { objectPosition: `${pct(px)} ${pct(py)}` };
  const z = f.zoom ?? 1;
  if (z > 1) {
    const ox = clamp((z * bx - target.x) / (z - 1));
    const oy = clamp((z * by - target.y) / (z - 1));
    style.transform = `scale(${z})`;
    style.transformOrigin = `${pct(ox)} ${pct(oy)}`;
  }
  return style;
}

/** A picture's focus as a plain focal point for boxes of any shape (`object-position: x y`), or `fallback`. */
export function focalPosition(f: Focus | null, fallback: string): string {
  return f ? `${pct(f.x)} ${pct(f.y)}` : fallback;
}

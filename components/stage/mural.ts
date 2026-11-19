import type { Focus } from "@/lib/sets/art-focus";

/**
 * The home hero's champion mural (stage/HeroMural), as data: where each
 * picture sits for each screen size, which picture goes where, and how to
 * crop it around the unit. Pure, so it is tested without a browser.
 *
 * x and w are fractions of the canvas width; y and h are fractions of the
 * same unit, capped at 1.5 times the canvas height, so on a very wide screen
 * the bands do not grow tall enough to reach the text. `from: "bottom"`
 * measures y up from the bottom edge. `near` pictures are drawn sharp and brighter, `far` ones at
 * half resolution and dimmer behind them, for depth. Slots are listed by
 * importance: with fewer pictures than slots the last ones stay empty.
 */

export type HeroArt = { src: string; focus: Focus | null };
export type Depth = "near" | "far";
export type Slot = { x: number; y: number; w: number; h: number; depth: Depth; from?: "top" | "bottom" };
export type LayoutId = "phone" | "tablet" | "wide";

/** How strong each depth is drawn (canvas alpha over the near-black ground). */
export const DEPTH_ALPHA: Record<Depth, number> = { near: 0.7, far: 0.5 };

/** The phone's crown sits in a band with no text in it, so it is drawn brighter there. */
export const LAYOUT_ALPHA: Record<LayoutId, number> = { wide: 1, tablet: 1, phone: 1.35 };

/**
 * Wide (1024px and up): text on the left, the round's card on the right. A
 * frieze of champions across the top and bottom bands, tall crops in the
 * right gutter beyond the card, a faint layer filling everything between
 * (the text sits in its own dark pool, Hero.tsx).
 */
const WIDE: Slot[] = [
  { x: -0.03, y: 0.02, w: 0.36, h: 0.2, depth: "near" },
  { x: 0.84, y: 0.03, w: 0.2, h: 0.3, depth: "near" },
  { x: -0.03, y: 0.0, w: 0.34, h: 0.2, depth: "near", from: "bottom" },
  { x: 0.28, y: 0.0, w: 0.32, h: 0.19, depth: "near" },
  { x: 0.84, y: 0.0, w: 0.2, h: 0.28, depth: "near", from: "bottom" },
  { x: 0.27, y: -0.01, w: 0.32, h: 0.18, depth: "near", from: "bottom" },
  { x: 0.56, y: -0.02, w: 0.34, h: 0.19, depth: "far" },
  { x: -0.07, y: 0.2, w: 0.22, h: 0.3, depth: "far" },
  { x: 0.42, y: 0.0, w: 0.2, h: 0.2, depth: "far" },
  { x: 0.86, y: 0.26, w: 0.18, h: 0.22, depth: "far" },
  { x: 0.52, y: -0.02, w: 0.4, h: 0.2, depth: "far", from: "bottom" },
];

/**
 * Tablet (480 to 1023px): text centred on top, the card centred under it.
 * Champions crown the two top corners and stack in the side columns beside
 * the card; a faint layer at the top centre, between the side stacks and
 * along the bottom.
 */
const TABLET: Slot[] = [
  { x: -0.14, y: 0.0, w: 0.5, h: 0.4, depth: "near" },
  { x: 0.64, y: 0.0, w: 0.5, h: 0.4, depth: "near" },
  { x: -0.1, y: 0.68, w: 0.36, h: 0.44, depth: "near" },
  { x: 0.74, y: 0.86, w: 0.36, h: 0.44, depth: "near" },
  { x: -0.1, y: 0.04, w: 0.36, h: 0.42, depth: "near", from: "bottom" },
  { x: 0.74, y: 0.0, w: 0.36, h: 0.4, depth: "near", from: "bottom" },
  { x: 0.25, y: -0.04, w: 0.5, h: 0.28, depth: "far" },
  { x: 0.78, y: 0.46, w: 0.34, h: 0.42, depth: "far" },
  { x: -0.12, y: 1.06, w: 0.34, h: 0.42, depth: "far" },
  { x: 0.2, y: -0.02, w: 0.6, h: 0.3, depth: "far", from: "bottom" },
];

/**
 * Phone (under 480px): text full width on top, the card under it edge to
 * edge, so the only free space is the band over the wordmark and above the
 * headline. Its own picture, not a crop of the wide one: a crown of four
 * champions across that band, two near and two far. Its heights stop
 * growing past 400px wide (UNIT_CAP), since the headline does not move down
 * as the screen widens.
 */
const PHONE: Slot[] = [
  { x: -0.3, y: -0.04, w: 0.84, h: 0.6, depth: "near" },
  { x: 0.46, y: -0.02, w: 0.84, h: 0.6, depth: "near" },
  { x: 0.02, y: 0.02, w: 0.5, h: 0.42, depth: "far" },
  { x: 0.48, y: 0.02, w: 0.5, h: 0.42, depth: "far" },
];

export const LAYOUTS: Record<LayoutId, Slot[]> = { wide: WIDE, tablet: TABLET, phone: PHONE };

/** The most a layout's y and h unit may grow to, in px (phone only; see PHONE). */
export const UNIT_CAP: Record<LayoutId, number> = { wide: Infinity, tablet: Infinity, phone: 400 };

/** The layout for a canvas this wide (lg is the site's breakpoint for the two-column hero). */
export function layoutFor(width: number): LayoutId {
  if (width >= 1024) return "wide";
  return width >= 480 ? "tablet" : "phone";
}

/** The largest number of pictures any layout uses: what the page asks for. */
export const MURAL_SIZE = Math.max(...Object.values(LAYOUTS).map((s) => s.length));

/**
 * Which picture goes in which slot: pictures with a saved focus (the face is
 * known) take the near slots first, the rest fill the far ones, each list
 * keeping the order it came in. With fewer pictures than slots the
 * least important slots stay empty.
 */
export function place(slots: readonly Slot[], art: readonly HeroArt[]): { slot: Slot; art: HeroArt }[] {
  const queue = [...art.filter((a) => a.focus), ...art.filter((a) => !a.focus)];
  const out: { slot: Slot; art: HeroArt }[] = [];
  for (const depth of ["near", "far"] as const) {
    for (const slot of slots) {
      if (slot.depth !== depth) continue;
      const next = queue.shift();
      if (!next) return out;
      out.push({ slot, art: next });
    }
  }
  return out;
}

/** A slot in canvas pixels for a canvas `width` by `height`, its y and h unit capped at `cap` px. */
export function slotRect(slot: Slot, width: number, height: number, cap = Infinity) {
  const unit = Math.min(width, height * 1.5, cap);
  const w = slot.w * width;
  const h = slot.h * unit;
  const y = slot.from === "bottom" ? height - slot.y * unit - h : slot.y * unit;
  return { x: slot.x * width, y, w, h };
}

/** Default focus for a picture without one: splash art centres its unit, a little above the middle. */
const CENTRE: Focus = { x: 0.5, y: 0.4 };

/**
 * The part of a `imgW` by `imgH` picture to draw into a box of `boxAspect`
 * (width / height): it covers the box, centred on the focus as far as the
 * picture allows, enlarged by the focus's zoom.
 */
export function cropRect(imgW: number, imgH: number, focus: Focus | null, boxAspect: number) {
  const f = focus ?? CENTRE;
  const zoom = Math.max(1, f.zoom ?? 1);
  const wide = boxAspect >= imgW / imgH;
  const sw = (wide ? imgW : imgH * boxAspect) / zoom;
  const sh = (wide ? imgW / boxAspect : imgH) / zoom;
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), Math.max(max, 0));
  return { sx: clamp(f.x * imgW - sw / 2, imgW - sw), sy: clamp(f.y * imgH - sh / 2, imgH - sh), sw, sh };
}

/**
 * How wide (CSS px) the whole picture should be fetched for a slot drawn
 * `boxW` px wide: enough that the cropped part is drawn at about its own
 * size, half that for far slots (they are drawn soft on purpose).
 */
export function fetchWidth(boxW: number, boxAspect: number, focus: Focus | null, depth: Depth, imageAspect = 2): number {
  const zoom = Math.max(1, focus?.zoom ?? 1);
  const full = boxW * Math.max(1, imageAspect / boxAspect) * zoom;
  return Math.round(depth === "far" ? full / 2 : full);
}

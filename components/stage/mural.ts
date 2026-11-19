import type { Focus } from "@/lib/sets/art-focus";

/**
 * The home hero's champion mural (stage/HeroMural), as data: where each
 * picture sits for each screen size, which picture goes where, how to crop it
 * around the unit and how its edges fade. Pure, so it is tested without a
 * browser (tests/hero-mural.test.ts checks that every point of the hero is
 * covered at each layout's widths and that no champion repeats).
 *
 * x and w are fractions of the canvas width. y and h are fractions of the
 * same unit, capped at 1.5 times the canvas height (so on a very wide screen
 * bands do not grow tall enough to reach the text), or, with `v: "h"`, plain
 * fractions of the canvas height (the far layer's fill, which has to reach
 * from top to bottom however tall the hero is). `from: "bottom"` measures y
 * up from the bottom edge.
 *
 * Three depths: `far` pictures fill the whole hero, drawn at low resolution
 * (soft) and dim, including under the text's dark pool, so no gap ever shows;
 * `mid` and `near` pictures sit sharper and brighter toward the outer parts,
 * where the art stays most visible. Slots are listed by importance within a
 * depth: with fewer pictures than slots the last ones stay empty.
 */

/**
 * A picture: `src` is a file (the atlas, or one splash picture when the set
 * has no atlas yet); `rect` is the tile inside it, as [x, y, w, h] in the
 * file's pixels (none: the whole file). `focus` is relative to the tile.
 * `id` names the champion, so a layout can check none repeats. An atlas tile
 * also carries `file`, the atlas's size in pixels (a decoded file of any other
 * size is not trusted), and `fallback`, the champion's own splash file and
 * focus, used when the atlas cannot be loaded.
 */
export type HeroArt = {
  id: string;
  src: string;
  focus: Focus | null;
  rect?: readonly [number, number, number, number];
  file?: readonly [number, number];
  fallback?: { src: string; focus: Focus | null };
};
export type Depth = "near" | "mid" | "far";
export type Slot = { x: number; y: number; w: number; h: number; depth: Depth; from?: "top" | "bottom"; v?: "h" };
export type LayoutId = "phone" | "tablet" | "laptop" | "wide";

/** How strong each depth is drawn (canvas alpha over the near-black ground). */
export const DEPTH_ALPHA: Record<Depth, number> = { near: 0.78, mid: 0.58, far: 0.38 };

/** How far in from each edge a picture fades, as a fraction of its width or height. */
export const FEATHER = 0.3;

/**
 * The far layer's fill: `cols` by `rows` pictures over the whole canvas,
 * each overlapping its neighbours, every other column nudged half a step
 * down so the seams do not line up into a grid.
 */
function fill(cols: number, rows: number, { overlap = 0.35, stagger = 0.5 } = {}): Slot[] {
  // The outer pictures run past the canvas edge by most of their fade, so the edges stay covered.
  const margin = 0.85 * FEATHER;
  const w = 1 / (cols - (cols - 1) * overlap - 2 * margin);
  const h = 1 / (rows - (rows - 1) * overlap - 2 * margin);
  const out: Slot[] = [];
  for (let c = 0; c < cols; c++) {
    const shift = c % 2 ? stagger * h * (1 - overlap) : 0;
    for (let r = 0; r < rows + (c % 2 && stagger ? 1 : 0); r++) {
      out.push({ x: -margin * w + c * w * (1 - overlap), y: -margin * h + r * h * (1 - overlap) - shift, w, h, depth: "far", v: "h" });
    }
  }
  return out;
}

/**
 * Wide (1440px and up; the hero is about 960px tall): text on the left, the
 * round's card on the right. A large anchor picture in each top corner, a
 * frieze across the top band behind the header, pictures down both side
 * gutters, a bottom row, and the far fill under everything. Sizes vary on purpose and the outer
 * ones run off the edge.
 */
const WIDE: Slot[] = [
  // Near: the corners and gutters, where the art stays brightest.
  // One large anchor per side, cropped hard by the edge, so the scene has a foreground scale.
  { x: -0.09, y: 0.0, w: 0.27, h: 0.42, depth: "near" },
  { x: 0.82, y: 0.0, w: 0.27, h: 0.42, depth: "near" },
  { x: -0.06, y: 0.0, w: 0.19, h: 0.28, depth: "near", from: "bottom" },
  { x: 0.87, y: 0.0, w: 0.18, h: 0.27, depth: "near", from: "bottom" },
  { x: 0.62, y: -0.03, w: 0.15, h: 0.2, depth: "near" },
  { x: 0.34, y: -0.02, w: 0.17, h: 0.17, depth: "near", from: "bottom" },
  { x: 0.9, y: 0.3, w: 0.14, h: 0.2, depth: "near" },
  // Mid: between the near ones, a little dimmer (the top centre stays mid, so no bright face sits between the menu and the headline).
  { x: 0.3, y: -0.02, w: 0.17, h: 0.21, depth: "mid" },
  { x: 0.13, y: -0.04, w: 0.2, h: 0.23, depth: "mid" },
  { x: 0.45, y: -0.05, w: 0.19, h: 0.19, depth: "mid" },
  { x: 0.74, y: -0.04, w: 0.16, h: 0.24, depth: "mid" },
  { x: 0.13, y: -0.03, w: 0.23, h: 0.18, depth: "mid", from: "bottom" },
  { x: 0.5, y: -0.04, w: 0.2, h: 0.17, depth: "mid", from: "bottom" },
  { x: 0.7, y: -0.04, w: 0.2, h: 0.2, depth: "mid", from: "bottom" },
  { x: 0.84, y: 0.2, w: 0.12, h: 0.24, depth: "mid" },
  { x: 0.02, y: 0.13, w: 0.12, h: 0.2, depth: "mid", from: "bottom" },
  { x: 0.85, y: 0.15, w: 0.12, h: 0.2, depth: "mid", from: "bottom" },
  // Far: the whole hero, under the rest.
  ...fill(5, 2),
];

/**
 * Laptop (1024 to 1439px): the same two columns, with less room in the
 * gutters, so the frieze takes fewer, wider pictures and the side gutters
 * one column each. Its own composition, not a crop of the wide one.
 */
const LAPTOP: Slot[] = [
  { x: -0.06, y: 0.0, w: 0.24, h: 0.27, depth: "near" },
  { x: 0.83, y: 0.01, w: 0.23, h: 0.29, depth: "near" },
  { x: -0.07, y: 0.0, w: 0.23, h: 0.27, depth: "near", from: "bottom" },
  { x: 0.84, y: 0.0, w: 0.22, h: 0.27, depth: "near", from: "bottom" },
  { x: 0.36, y: -0.02, w: 0.2, h: 0.17, depth: "near", from: "bottom" },
  { x: -0.08, y: 0.24, w: 0.16, h: 0.22, depth: "near" },
  { x: 0.33, y: -0.03, w: 0.2, h: 0.2, depth: "mid" },
  { x: 0.15, y: -0.04, w: 0.21, h: 0.22, depth: "mid" },
  { x: 0.52, y: -0.05, w: 0.2, h: 0.19, depth: "mid" },
  { x: 0.7, y: -0.04, w: 0.17, h: 0.24, depth: "mid" },
  { x: 0.15, y: -0.03, w: 0.23, h: 0.18, depth: "mid", from: "bottom" },
  { x: 0.55, y: -0.04, w: 0.21, h: 0.17, depth: "mid", from: "bottom" },
  { x: 0.9, y: 0.25, w: 0.14, h: 0.22, depth: "mid" },
  { x: 0.9, y: 0.16, w: 0.14, h: 0.2, depth: "mid", from: "bottom" },
  ...fill(4, 2),
];

/**
 * Tablet (480 to 1023px; the hero is about 1220px tall): text centred on
 * top, the card centred under it. A crown across the top corners, stacks
 * down both side columns beside the card, a row along the bottom, the far
 * fill behind.
 */
const TABLET: Slot[] = [
  { x: -0.12, y: -0.02, w: 0.42, h: 0.36, depth: "near" },
  { x: 0.7, y: -0.02, w: 0.42, h: 0.36, depth: "near" },
  { x: -0.14, y: 0.66, w: 0.34, h: 0.38, depth: "near" },
  { x: 0.8, y: 0.62, w: 0.34, h: 0.38, depth: "near" },
  { x: -0.12, y: 0.0, w: 0.36, h: 0.34, depth: "near", from: "bottom" },
  { x: 0.76, y: 0.0, w: 0.36, h: 0.34, depth: "near", from: "bottom" },
  { x: 0.28, y: -0.06, w: 0.44, h: 0.24, depth: "mid" },
  { x: -0.12, y: 0.42, w: 0.3, h: 0.36, depth: "mid" },
  { x: 0.82, y: 0.42, w: 0.3, h: 0.36, depth: "mid" },
  { x: 0.82, y: 0.3, w: 0.3, h: 0.34, depth: "mid", from: "bottom" },
  { x: -0.12, y: 0.32, w: 0.3, h: 0.34, depth: "mid", from: "bottom" },
  { x: 0.24, y: -0.04, w: 0.52, h: 0.24, depth: "mid", from: "bottom" },
  ...fill(2, 3),
];

/**
 * Phone (under 480px): text full width on top, the card under it edge to
 * edge, so the free space is the band over the wordmark and above the
 * headline, and the edges where the text ends and the card begins. A crown
 * of three over the headline, two half-cropped pictures at the sides around
 * the card's top corners, the far fill behind. Heights stop growing past 400px wide (UNIT_CAP),
 * since the headline does not move down as the screen widens.
 */
const PHONE: Slot[] = [
  { x: -0.28, y: -0.04, w: 0.78, h: 0.56, depth: "near" },
  { x: 0.5, y: -0.03, w: 0.78, h: 0.56, depth: "near" },
  { x: 0.18, y: -0.06, w: 0.64, h: 0.4, depth: "mid" },
  { x: -0.34, y: 1.2, w: 0.64, h: 0.56, depth: "mid" },
  { x: 0.7, y: 1.1, w: 0.64, h: 0.56, depth: "mid" },
  ...fill(1, 4),
];

export const LAYOUTS: Record<LayoutId, Slot[]> = { wide: WIDE, laptop: LAPTOP, tablet: TABLET, phone: PHONE };

/** The most a layout's y and h unit may grow to, in px (phone only; see PHONE). */
export const UNIT_CAP: Record<LayoutId, number> = { wide: Infinity, laptop: Infinity, tablet: Infinity, phone: 400 };

/** The layout for a canvas this wide (lg, 1024px, is the site's breakpoint for the two-column hero). */
export function layoutFor(width: number): LayoutId {
  if (width >= 1440) return "wide";
  if (width >= 1024) return "laptop";
  return width >= 480 ? "tablet" : "phone";
}

/** The largest number of pictures any layout uses: what the page asks for when the set has an atlas. */
export const MURAL_SIZE = Math.max(...Object.values(LAYOUTS).map((s) => s.length));

/** The largest number of near and mid pictures any layout uses: the atlas stores these at full size. */
export const SHARP_SIZE = Math.max(...Object.values(LAYOUTS).map((s) => s.filter((slot) => slot.depth !== "far").length));

/**
 * Without an atlas (a new set before `npm run build-hero-atlas` has run),
 * each picture is its own full-size download, so the page asks for only this
 * many: the near slots and a few mid ones fill, the far fill stays empty.
 */
export const FALLBACK_SIZE = 11;

/**
 * The pictures to draw when the atlas fails to load (a network error, a bad
 * file): each tile's own splash file, at most FALLBACK_SIZE of them, since
 * each is a full-size download.
 */
export function fallbackArt(art: readonly HeroArt[]): HeroArt[] {
  return art
    .filter((a) => a.fallback)
    .slice(0, FALLBACK_SIZE)
    .map((a) => ({ id: a.id, src: a.fallback!.src, focus: a.fallback!.focus }));
}

/** Pictures with a saved focus (the face is known) first, each list keeping its order: the order slots are filled in. */
export function placementOrder<T extends { focus: Focus | null }>(art: readonly T[]): T[] {
  return [...art.filter((a) => a.focus), ...art.filter((a) => !a.focus)];
}

/**
 * Which picture goes in which slot: in placement order, near slots first,
 * then mid, then far. With fewer pictures than slots the least important
 * slots stay empty; each picture is used once.
 */
export function place(slots: readonly Slot[], art: readonly HeroArt[]): { slot: Slot; art: HeroArt }[] {
  const queue = placementOrder(art);
  const out: { slot: Slot; art: HeroArt }[] = [];
  for (const depth of ["near", "mid", "far"] as const) {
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
  const unit = slot.v === "h" ? height : Math.min(width, height * 1.5, cap);
  const w = slot.w * width;
  const h = slot.h * unit;
  const y = slot.from === "bottom" ? height - slot.y * unit - h : slot.y * unit;
  return { x: slot.x * width, y, w, h };
}

/** How solid a picture is at `t` (0 to 1) across one axis: gone at both edges, solid between the feathers. */
export function featherAt(t: number, feather = FEATHER): number {
  if (t <= 0 || t >= 1) return 0;
  const e = Math.min(1, Math.min(t, 1 - t) / feather);
  return e * e * (3 - 2 * e);
}

/** How solid a picture is at (u, v) inside its box (both 0 to 1): the two axes multiplied, so corners round off softly. */
export function featherAlpha(u: number, v: number, feather = FEATHER): number {
  return featherAt(u, feather) * featherAt(v, feather);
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

/** The same crop inside a tile of a larger file (`rect`, or the whole `fileW` by `fileH` file), in the file's pixels. */
export function tileCrop(art: HeroArt, fileW: number, fileH: number, boxAspect: number) {
  const [x, y, w, h] = art.rect ?? [0, 0, fileW, fileH];
  const c = cropRect(w, h, art.focus, boxAspect);
  return { sx: x + c.sx, sy: y + c.sy, sw: c.sw, sh: c.sh };
}

/**
 * How wide (CSS px) a whole splash picture should be fetched for a slot drawn
 * `boxW` px wide (the no-atlas path): enough that the cropped part is drawn
 * at about its own size, half that for far slots (they are drawn soft on
 * purpose).
 */
export function fetchWidth(boxW: number, boxAspect: number, focus: Focus | null, depth: Depth, imageAspect = 2): number {
  const zoom = Math.max(1, focus?.zoom ?? 1);
  const full = boxW * Math.max(1, imageAspect / boxAspect) * zoom;
  return Math.round(depth === "far" ? full / 2 : full);
}

/**
 * How covered the point (px, py) is on a `width` by `height` canvas: the
 * share of the dark ground hidden by the pictures' faded shapes stacked on
 * top of each other (1 is fully covered, 0 bare). Used by the tests to prove
 * the mural has no gaps; the brightness of each depth is left out.
 */
export function coverageAt(slots: readonly Slot[], width: number, height: number, cap: number, px: number, py: number): number {
  let bare = 1;
  for (const slot of slots) {
    const r = slotRect(slot, width, height, cap);
    bare *= 1 - featherAlpha((px - r.x) / r.w, (py - r.y) / r.h);
  }
  return 1 - bare;
}

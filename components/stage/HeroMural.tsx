"use client";

import { getImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import { DEPTH_ALPHA, FEATHER, fallbackArt, type Depth, type HeroArt, LAYOUTS, UNIT_CAP, featherAt, fetchWidth, layoutFor, place, slotRect, tileCrop } from "./mural";

/** Stops along one axis of a picture's faded edge, from the same curve the tests check coverage with. */
const EDGE_STOPS = [0, 0.25, 0.5, 0.75, 1].map((k) => k * FEATHER);

/** A decoded picture to draw from, with its size in pixels. */
type Picture = { source: CanvasImageSource; width: number; height: number };

/**
 * The atlas: one file for every picture, fetched as it is and decoded off the
 * main thread (createImageBitmap on the file), so its decode never blocks the
 * page; an <img> decode where that is not supported.
 */
async function loadAtlas(src: string): Promise<Picture | null> {
  try {
    const response = await fetch(src);
    if (!response.ok) return null;
    const bitmap = await createImageBitmap(await response.blob());
    return { source: bitmap, width: bitmap.width, height: bitmap.height };
  } catch {
    return loadImage(src);
  }
}

/** One splash file (no atlas yet), at the width its slot needs: never more than the picture's own 1024px (the browser multiplies `sizes` by the pixel density). */
function loadSplash(src: string, width: number): Promise<Picture | null> {
  const css = Math.round(Math.min(width, 1024 / (window.devicePixelRatio || 1)));
  const { props } = getImageProps({ src, alt: "", width: 1024, height: 512, sizes: `${css}px` });
  return loadImage(props.src, props.srcSet, props.sizes);
}

function loadImage(src: string, srcSet?: string, sizes?: string): Promise<Picture | null> {
  const img = new window.Image();
  img.decoding = "async";
  if (sizes) img.sizes = sizes;
  if (srcSet) img.srcset = srcSet;
  img.src = src;
  return img.decode().then(
    () => ({ source: img, width: img.naturalWidth, height: img.naturalHeight }),
    () => null,
  );
}

/**
 * The home hero's champion mural (2026-11-19, reworked the same day for the
 * owner's brief: a full, cohesive environment of champion art, edge to
 * edge). Official champion pictures from the current set in three depths,
 * each faded out toward its edges so neighbours melt into one picture
 * (stage/mural holds the per-screen compositions and the fade curve). The far
 * layer fills the whole hero on its own canvas at low resolution, soft
 * because the browser enlarges it, and dim; the mid and near layers are
 * sharp, brighter, toward the outer parts, and rise in a little after it.
 *
 * All pictures come from one file: the set's atlas (`npm run build-hero-atlas`,
 * public/hero/<set>/atlas.webp), each a tile in it. A set without an atlas
 * yet falls back to one splash file per picture (fewer of them; stage/mural
 * FALLBACK_SIZE).
 *
 * Drawn on canvases once the page has loaded and the browser is idle, never
 * as <img>: big pictures would become the page's largest paint (LCP) and
 * cost mobile Lighthouse points (measured 2026-11-18); a canvas never counts.
 * Under reduced motion it simply appears. Decoration: hidden from screen
 * readers.
 */
export function HeroMural({ art }: { art: HeroArt[] }) {
  const near = useRef<HTMLCanvasElement>(null);
  const far = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const nearEl = near.current;
    const farEl = far.current;
    const host = nearEl?.parentElement;
    if (!nearEl || !farEl || !host || art.length === 0) return;
    let live = true;
    let drawn = "";
    // The atlas tiles, or each champion's own splash file once the atlas has failed to load.
    let pieces = art;
    const pictures = new Map<string, Promise<Picture | null>>();

    const load = (a: HeroArt, width: number) => {
      const known = pictures.get(a.src);
      if (known) return known;
      const ready = a.rect ? loadAtlas(a.src) : loadSplash(a.src, width);
      pictures.set(a.src, ready);
      return ready;
    };

    const draw = async () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      const key = `${width}x${height}`;
      if (!width || !height || key === drawn) return;
      drawn = key;
      const layout = layoutFor(width);
      // Without an atlas each picture is its own download, so the far fill stays empty (only near and mid slots).
      const placed = place(LAYOUTS[layout], pieces)
        .filter(({ slot, art: a }) => a.rect || slot.depth !== "far")
        .map(({ slot, art: a }) => {
          const box = slotRect(slot, width, height, UNIT_CAP[layout]);
          return { slot, art: a, box, picture: load(a, fetchWidth(box.w, box.w / box.h, a.focus, slot.depth)) };
        });
      const pictureOf = await Promise.all(placed.map((p) => p.picture));
      if (!live || drawn !== key) return;
      // A failed atlas (network error, bad file, a size other than its manifest says): draw from the splash files instead.
      const atlasFailed = placed.some(({ art: a }, i) => a.file && (!pictureOf[i] || pictureOf[i]!.width !== a.file[0] || pictureOf[i]!.height !== a.file[1]));
      if (atlasFailed && pieces === art) {
        pieces = fallbackArt(art);
        drawn = "";
        return draw();
      }
      const tile = document.createElement("canvas");
      const dpr = window.devicePixelRatio || 1;
      const layers: { el: HTMLCanvasElement; depths: Depth[]; scale: number }[] = [
        // Low resolution on purpose: the browser enlarges it, which softens it like distance (no blur filter needed).
        { el: farEl, depths: ["far"], scale: 0.4 },
        { el: nearEl, depths: ["mid", "near"], scale: Math.min(dpr, 1.5) },
      ];
      for (const { el, scale } of layers) {
        el.width = Math.round(width * scale);
        el.height = Math.round(height * scale);
      }
      // One picture per task, far layer first, so no single task blocks the page for long.
      for (const { el, depths, scale } of layers) {
        const ctx = el.getContext("2d");
        if (!ctx) continue;
        for (const depth of depths) {
          ctx.globalAlpha = DEPTH_ALPHA[depth];
          for (const [i, { slot, art: a, box }] of placed.entries()) {
            const img = pictureOf[i];
            if (slot.depth !== depth || !img) continue;
            await new Promise((next) => setTimeout(next, 0));
            if (!live || drawn !== key) return;
            const w = Math.round(box.w * scale);
            const h = Math.round(box.h * scale);
            if (w < 2 || h < 2) continue;
            tile.width = w;
            tile.height = h;
            const t = tile.getContext("2d");
            if (!t) continue;
            const { sx, sy, sw, sh } = tileCrop(a, img.width, img.height, w / h);
            t.drawImage(img.source, sx, sy, sw, sh, 0, 0, w, h);
            // Faded edges (stage/mural featherAt), across then down: solid in the middle, gone at the rim, no hard corner.
            t.globalCompositeOperation = "destination-in";
            for (const gradient of [t.createLinearGradient(0, 0, w, 0), t.createLinearGradient(0, 0, 0, h)]) {
              for (const at of EDGE_STOPS) {
                const alpha = `rgba(0,0,0,${featherAt(Math.max(at, 1e-6)).toFixed(3)})`;
                gradient.addColorStop(at, alpha);
                gradient.addColorStop(1 - at, alpha);
              }
              t.fillStyle = gradient;
              t.fillRect(0, 0, w, h);
            }
            ctx.drawImage(tile, Math.round(box.x * scale), Math.round(box.y * scale));
          }
        }
      }
      setShown(true);
    };

    // After load, when the browser is idle: never on the page's critical path.
    let cancelIdle = () => {};
    const kick = () => {
      if ("requestIdleCallback" in window) {
        const id = window.requestIdleCallback(() => void draw(), { timeout: 2000 });
        cancelIdle = () => window.cancelIdleCallback(id);
      } else {
        const id = setTimeout(() => void draw(), 300);
        cancelIdle = () => clearTimeout(id);
      }
    };
    if (document.readyState === "complete") kick();
    else window.addEventListener("load", kick, { once: true });

    let resize = 0;
    const watch = new ResizeObserver(() => {
      if (!drawn) return;
      window.clearTimeout(resize);
      resize = window.setTimeout(() => void draw(), 200);
    });
    watch.observe(host);

    return () => {
      live = false;
      window.removeEventListener("load", kick);
      cancelIdle();
      window.clearTimeout(resize);
      watch.disconnect();
    };
  }, [art]);

  const base = "absolute inset-0 size-full transition-[opacity,translate] ease-snap motion-reduce:transition-none";
  return (
    <>
      <canvas ref={far} data-mural={shown ? "shown" : undefined} className={`${base} duration-slow saturate-[0.7] ${shown ? "opacity-100" : "opacity-0"}`} />
      <canvas
        ref={near}
        className={`${base} saturate-[0.95] [transition-duration:calc(var(--dur-slow)*2)] ${shown ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}
      />
    </>
  );
}

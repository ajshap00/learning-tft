"use client";

import { getImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import { DEPTH_ALPHA, LAYOUT_ALPHA, type Depth, type HeroArt, LAYOUTS, UNIT_CAP, cropRect, fetchWidth, layoutFor, place, slotRect } from "./mural";

/**
 * The home hero's champion mural (2026-11-19): many official champion
 * pictures from the current set, layered across the whole hero in two
 * depths, each faded into the next by a soft oval edge so they read as one
 * picture. Each screen size has its own composition (stage/mural). The far
 * layer is drawn at half resolution (soft) and dimmer; the near layer sharp
 * and rises in a little after it.
 *
 * Drawn on canvases once the page has loaded and the browser is idle, never
 * as <img>: big pictures would become the page's largest paint (LCP) and
 * cost mobile Lighthouse points (measured 2026-11-18); a canvas never counts.
 * Each file is the optimised next/image one at the width its slot needs.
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
    const pictures = new Map<string, Promise<HTMLImageElement | null>>();

    const load = (src: string, width: number) => {
      const known = pictures.get(src);
      if (known) return known;
      // Never ask for more than the picture's own 1024px (the browser multiplies `sizes` by the pixel density).
      const css = Math.round(Math.min(width, 1024 / (window.devicePixelRatio || 1)));
      const { props } = getImageProps({ src, alt: "", width: 1024, height: 512, sizes: `${css}px` });
      const img = new window.Image();
      img.decoding = "async";
      if (props.sizes) img.sizes = props.sizes;
      if (props.srcSet) img.srcset = props.srcSet;
      img.src = props.src;
      const ready = img.decode().then(
        () => img,
        () => null,
      );
      pictures.set(src, ready);
      return ready;
    };

    const draw = async () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      const key = `${width}x${height}`;
      if (!width || !height || key === drawn) return;
      drawn = key;
      const layout = layoutFor(width);
      const placed = place(LAYOUTS[layout], art).map(({ slot, art: a }) => {
        const box = slotRect(slot, width, height, UNIT_CAP[layout]);
        return { slot, art: a, box, picture: load(a.src, fetchWidth(box.w, box.w / box.h, a.focus, slot.depth)) };
      });
      const pictureOf = await Promise.all(placed.map((p) => p.picture));
      if (!live || drawn !== key) return;
      const tile = document.createElement("canvas");
      const layers = [
        { el: farEl, depth: "far" as Depth, scale: 0.5 },
        { el: nearEl, depth: "near" as Depth, scale: Math.min(window.devicePixelRatio || 1, 1.5) },
      ];
      for (const { el, scale } of layers) {
        el.width = Math.round(width * scale);
        el.height = Math.round(height * scale);
      }
      // One picture per task, far layer first, so no single task blocks the page for long.
      for (const { el, depth, scale } of layers) {
        const ctx = el.getContext("2d");
        if (!ctx) continue;
        ctx.globalAlpha = Math.min(1, DEPTH_ALPHA[depth] * LAYOUT_ALPHA[layout]);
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
          const { sx, sy, sw, sh } = cropRect(img.naturalWidth, img.naturalHeight, a.focus, w / h);
          t.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
          // A soft oval edge: solid in the middle, gone at the rim, so neighbours melt together.
          t.globalCompositeOperation = "destination-in";
          t.translate(w / 2, h / 2);
          t.scale(w / 2, h / 2);
          const edge = t.createRadialGradient(0, 0, 0, 0, 0, 1);
          edge.addColorStop(0, "#000");
          edge.addColorStop(0.35, "rgba(0,0,0,0.85)");
          edge.addColorStop(0.7, "rgba(0,0,0,0.35)");
          edge.addColorStop(1, "rgba(0,0,0,0)");
          t.fillStyle = edge;
          t.fillRect(-1, -1, 2, 2);
          ctx.drawImage(tile, Math.round(box.x * scale), Math.round(box.y * scale));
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
      <canvas ref={far} className={`${base} duration-slow saturate-[0.7] ${shown ? "opacity-100" : "opacity-0"}`} />
      <canvas
        ref={near}
        className={`${base} saturate-[0.85] [transition-duration:calc(var(--dur-slow)*2)] ${shown ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}
      />
    </>
  );
}

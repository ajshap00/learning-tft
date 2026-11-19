"use client";

import { getImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";

/**
 * A champion's official picture behind the hero headline (2026-11-18): large,
 * dark (50% and dimmed) and faded out at every edge, under the yellow and pink
 * lights, so the cream and yellow headline stays crisp (worst-pixel contrast
 * measured in docs/design-system.md).
 *
 * Drawn on a canvas once the page is up, not as an <img>: a picture this big
 * becomes the page's largest paint (LCP) and cost mobile Lighthouse about 9
 * points, desktop about 2 (measured 2026-11-18); a canvas never counts, and
 * fetching after hydration keeps it off the critical path. The file is the
 * optimised next/image one, picked by the browser from `sizes`. Fades in once
 * (slow); under reduced motion it simply appears. Decoration.
 */
export function HeadlineArt({ src }: { src: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const { props } = getImageProps({ src, alt: "", width: 704, height: 352, sizes: "(min-width: 1024px) 44rem, 100vw" });
    const picture = new window.Image();
    picture.decoding = "async";
    if (props.sizes) picture.sizes = props.sizes;
    if (props.srcSet) picture.srcset = props.srcSet;
    picture.src = props.src;
    let live = true;
    picture.onload = () => {
      if (!live) return;
      // Cover the canvas box (like object-cover), at the screen's pixel density.
      const scale = window.devicePixelRatio || 1;
      const w = Math.round(el.clientWidth * scale);
      const h = Math.round(el.clientHeight * scale);
      el.width = w;
      el.height = h;
      const fit = Math.max(w / picture.naturalWidth, h / picture.naturalHeight);
      const dw = picture.naturalWidth * fit;
      const dh = picture.naturalHeight * fit;
      el.getContext("2d")?.drawImage(picture, (w - dw) / 2, (h - dh) / 2, dw, dh);
      setShown(true);
    };
    return () => {
      live = false;
    };
  }, [src]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={`pointer-events-none absolute top-[-4rem] left-1/2 -z-10 aspect-[2/1] w-[calc(100%+4rem)] max-w-[44rem] -translate-x-1/2 brightness-[0.65] saturate-[0.85] transition-opacity duration-slow ease-snap [mask-image:radial-gradient(closest-side,black_45%,transparent)] motion-reduce:transition-none lg:top-[-6rem] lg:left-[-6rem] lg:w-[calc(100%+10rem)] lg:translate-x-0 ${shown ? "opacity-50" : "opacity-0"}`}
    />
  );
}

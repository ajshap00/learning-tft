"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { TacticianIcon } from "./icons";

/**
 * A tactician picture that fills its round frame (the caller draws the ring
 * and sizes the box, which must be positioned). With no picture, or when the
 * picture fails to load, a quiet tactician glyph fills the frame instead of
 * an empty circle (also when it failed before the page came alive).
 * Decoration only: the player's name is given in text.
 */
export function TacticianPicture({ src, sizes, grey = false }: { src: string | null; sizes: string; grey?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = img.current;
    if (src && el?.complete && el.naturalWidth === 0) setFailed(src);
  }, [src]);
  if (!src || failed === src) {
    return (
      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-ink-muted/70">
        <TacticianIcon size={Math.round(Number.parseInt(sizes, 10) * 0.55) || 16} />
      </span>
    );
  }
  return (
    <Image
      ref={img}
      src={src}
      alt=""
      fill
      sizes={sizes}
      quality={75}
      onError={() => setFailed(src)}
      className={`object-cover ${grey ? "grayscale" : ""}`}
    />
  );
}

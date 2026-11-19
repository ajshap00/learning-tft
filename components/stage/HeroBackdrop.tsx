import { HeroMural } from "./HeroMural";
import { HeroVideo } from "./HeroVideo";
import type { HeroArt } from "./mural";

/**
 * Full-bleed background for the landing hero. With a gameplay clip at
 * public/hero/gameplay.mp4 it plays that (muted, looping, paused for reduced
 * motion) under a dark veil; otherwise the champion mural (stage/HeroMural):
 * many official pictures from the current set layered across the whole
 * hero, its own composition per screen size.
 *
 * Over the art, all CSS (atmosphere layer, 2026-11-19): one colour grade
 * that pulls every picture toward the site's pink and sky so they read as
 * one piece, a coral light from above, a dark band under the header so the
 * menu stays readable, and a fade into the page at the bottom. The text
 * column brings its own dark pool (home/Hero). Purely decorative: hidden
 * from screen readers.
 */
export function HeroBackdrop({ art, videoSrc }: { art: HeroArt[]; videoSrc?: string }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 isolate overflow-hidden">
      {videoSrc ? (
        <>
          <HeroVideo src={videoSrc} />
          <div className="absolute inset-0 bg-paper/75" />
          <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_45%,rgb(18_17_19/0.85),transparent_75%)]" />
        </>
      ) : (
        <>
          <HeroMural art={art} />
          {/* The grade: pink to sky at 20%, blended as colour only (hue, never brightness), so the pictures read as one piece. Static. */}
          <div className="absolute inset-0 bg-linear-120 from-primary via-paper to-sky opacity-20 mix-blend-color" />
        </>
      )}
      <div className="absolute inset-x-0 top-0 h-24 bg-linear-to-b from-paper from-40% via-paper/80 to-transparent sm:h-32 sm:from-25% sm:via-paper/75" />
      <div className="absolute inset-0 bg-[radial-gradient(90%_50%_at_50%_-10%,rgb(255_77_115/0.16),transparent_60%)]" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-paper to-transparent" />
    </div>
  );
}

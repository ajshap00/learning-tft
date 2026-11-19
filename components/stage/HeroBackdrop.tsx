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
 * one piece, a pink light in from the left and a sky one from the right, a
 * light vignette at the edges, local dims centred on the text and on the
 * round's card (strong in the middle, gone toward the edges, so the outer
 * art stays visible), a coral light from above, a dark band under the
 * header so the menu stays readable, and a fade into the page at the bottom. The text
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
          {/* The grade: pink to sky at 15%, blended as colour only (hue, never brightness), so the pictures read as one piece. Static. */}
          <div className="absolute inset-0 bg-linear-120 from-primary via-paper to-sky opacity-15 mix-blend-color" />
          {/* Side lights: pink in from the left, sky in from the right, over the outer art only. */}
          <div className="absolute inset-0 bg-[radial-gradient(40%_70%_at_0%_60%,rgb(255_77_115/0.12),transparent_70%),radial-gradient(40%_70%_at_100%_40%,rgb(55_182_230/0.12),transparent_70%)]" />
          {/* A light vignette: the very edges sink a little so the frame reads as one scene, the outer art still shows. */}
          <div className="absolute inset-0 bg-[radial-gradient(140%_110%_at_50%_45%,transparent_55%,rgb(18_17_19/0.5))]" />
          {/*
            Local dims where the words and the round sit, strongest at their centre and gone toward the edges, instead of one flat darkening.
            Stacked: over the text (top) and the card (below). Two columns from 1024px: the text column's centre is 15.25rem left of the
            middle at every width (the container's maths), the card's 20.5rem right of it, or 15.5rem in from the edge on a narrower screen.
          */}
          <div className="absolute inset-0 bg-[radial-gradient(95%_20%_at_50%_26%,rgb(18_17_19/0.88),rgb(18_17_19/0.7)_55%,transparent),radial-gradient(70%_36%_at_50%_72%,rgb(18_17_19/0.45),transparent)] sm:bg-[radial-gradient(80%_24%_at_50%_25%,rgb(18_17_19/0.86),rgb(18_17_19/0.68)_50%,transparent),radial-gradient(70%_36%_at_50%_72%,rgb(18_17_19/0.45),transparent)] lg:bg-[radial-gradient(38rem_32rem_at_calc(50%_-_15.25rem)_52%,rgb(18_17_19/0.82),rgb(18_17_19/0.66)_45%,rgb(18_17_19/0.25)_75%,transparent),radial-gradient(26rem_34rem_at_min(calc(50%_+_20.5rem),calc(100%_-_15.5rem))_52%,rgb(18_17_19/0.45),rgb(18_17_19/0.15)_70%,transparent)]" />
        </>
      )}
      <div className="absolute inset-x-0 top-0 h-24 bg-linear-to-b from-paper from-50% via-paper/85 to-transparent sm:h-32 sm:from-40% sm:via-paper/85" />
      <div className="absolute inset-0 bg-[radial-gradient(90%_50%_at_50%_-10%,rgb(255_77_115/0.16),transparent_60%)]" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-paper to-transparent" />
    </div>
  );
}

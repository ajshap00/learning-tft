import Image from "next/image";
import { HeroVideo } from "./HeroVideo";

/**
 * Where each picture sits, like a photo pinned to the edge of the set, both
 * outside the text column (2026-11-16, visual audit): one top right, mostly
 * behind the hero card, one bottom left, under the text. Each is tilted its
 * own way and slides in a little from its own side once (the slow duration, 2026-11-18). Wide screens only: below
 * 1024px the text is centred over the whole width, so there is no free edge
 * (and phones never fetch them).
 */
const SPOTS = [
  { place: "right-[-7%] top-[5%]", tilt: "rotate-[7deg]", from: "starting:translate-x-8" },
  { place: "left-[-6%] bottom-[-4%]", tilt: "-rotate-[4deg]", from: "starting:-translate-x-8" },
];

/**
 * Full-bleed background for the landing hero. With a gameplay clip at
 * public/hero/gameplay.mp4 it plays that (muted, looping, paused for reduced
 * motion); otherwise two official pictures of different champions from
 * the current set, faint (40%), pinned at the edges. They drift in once and stop;
 * under reduced motion they are simply there. A dark veil keeps the headline
 * and buttons readable either way. Purely decorative: hidden from screen
 * readers.
 */
export function HeroBackdrop({ images, videoSrc }: { images: string[]; videoSrc?: string }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {videoSrc && <HeroVideo src={videoSrc} />}
      {/* The veil: darkest where the text sits. Over the video; under the two pictures, which sit clear of the text at 40%. */}
      <div className="absolute inset-0 bg-paper/75" />
      <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_45%,rgb(18_17_19/0.85),transparent_75%)]" />
      {!videoSrc &&
        images.slice(0, SPOTS.length).map((src, i) => {
          const spot = SPOTS[i];
          return (
            <div
              key={src}
              style={{ transitionDelay: `calc(var(--dur-fast) * ${i})` }}
              className={`absolute ${spot.place} ${spot.tilt} hidden aspect-[2/1] w-[clamp(20rem,30vw,32rem)] overflow-hidden rounded-card opacity-40 shadow-lift transition-[translate,opacity] duration-slow ease-snap starting:opacity-0 ${spot.from} lg:block`}
            >
              <Image src={src} alt="" fill sizes="30vw" className="object-cover saturate-[0.75]" />
            </div>
          );
        })}
      {/* A coral spotlight from above, and a fade into the page at the bottom. */}
      <div className="absolute inset-0 bg-[radial-gradient(90%_50%_at_50%_-10%,rgb(255_77_115/0.16),transparent_60%)]" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-paper to-transparent" />
    </div>
  );
}

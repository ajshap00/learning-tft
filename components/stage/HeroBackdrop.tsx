import Image from "next/image";
import { HeroVideo } from "./HeroVideo";

/**
 * Where each picture sits around the headline, like photos pinned to the edge
 * of the set: three down each side, each tilted its own way, drifting in from
 * its own side once and settling. The middle pair sits behind the text on a
 * phone, so phones skip them (and never fetch them).
 */
const SPOTS = [
  { place: "left-[-14%] top-[9%] sm:left-[-5%]", tilt: "-rotate-[8deg]", from: "starting:-translate-x-16", phone: true },
  { place: "right-[-14%] top-[6%] sm:right-[-6%]", tilt: "rotate-[7deg]", from: "starting:translate-x-16", phone: true },
  { place: "left-[-9%] top-[42%]", tilt: "rotate-[5deg]", from: "starting:-translate-x-16", phone: false },
  { place: "right-[-10%] top-[40%]", tilt: "-rotate-[5deg]", from: "starting:translate-x-16", phone: false },
  { place: "left-[-12%] top-[74%] sm:left-[3%]", tilt: "-rotate-[3deg]", from: "starting:-translate-x-16", phone: true },
  { place: "right-[-12%] top-[72%] sm:right-[2%]", tilt: "rotate-[4deg]", from: "starting:translate-x-16", phone: true },
];

/**
 * Full-bleed background for the landing hero. With a gameplay clip at
 * public/hero/gameplay.mp4 it plays that (muted, looping, paused for reduced
 * motion); otherwise up to six official pictures of different champions from
 * the current set, pinned around the edges. They drift in once and stop;
 * under reduced motion they are simply there. A dark veil keeps the headline
 * and buttons readable either way. Purely decorative: hidden from screen
 * readers.
 */
export function HeroBackdrop({ images, videoSrc }: { images: string[]; videoSrc?: string }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {videoSrc ? (
        <HeroVideo src={videoSrc} />
      ) : (
        images.slice(0, SPOTS.length).map((src, i) => {
          const spot = SPOTS[i];
          return (
            <div
              key={src}
              style={{ transitionDelay: `${i * 90}ms` }}
              className={`absolute ${spot.place} ${spot.tilt} ${spot.phone ? "block" : "hidden sm:block"} aspect-[2/1] w-[17rem] overflow-hidden rounded-card opacity-100 shadow-lift transition-[translate,opacity] duration-[2600ms] ease-[var(--ease-snap)] starting:opacity-0 ${spot.from} sm:w-[clamp(20rem,30vw,32rem)]`}
            >
              <Image
                src={src}
                alt=""
                fill
                sizes="(min-width: 640px) 22vw, 160px"
                className="object-cover saturate-[0.75]"
                priority={i < 2}
              />
            </div>
          );
        })
      )}
      {/* The veil: darkest where the text sits, a coral spotlight from above. */}
      <div className="absolute inset-0 bg-paper/75" />
      <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_45%,rgb(18_17_19/0.85),transparent_75%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(90%_50%_at_50%_-10%,rgb(255_77_115/0.16),transparent_60%)]" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-paper to-transparent" />
    </div>
  );
}

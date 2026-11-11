import Image from "next/image";
import { HeroVideo } from "./HeroVideo";

/**
 * Full-bleed background for the landing hero. With a gameplay clip at
 * public/hero/gameplay.mp4 it plays that (muted, looping); otherwise three
 * rows of official unit art from the current set drift slowly across. A dark
 * plum veil keeps the headline and buttons readable either way. Purely
 * decorative: hidden from screen readers.
 */
export function HeroBackdrop({ images, videoSrc }: { images: string[]; videoSrc?: string }) {
  const rows = [0, 1, 2].map((r) => images.filter((_, i) => i % 3 === r));

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {videoSrc ? (
        <HeroVideo src={videoSrc} />
      ) : (
        <div className="absolute inset-[-10%] flex -rotate-6 flex-col justify-center gap-4">
          {rows.map((row, r) => (
            <div
              key={r}
              className={`flex w-max gap-4 ${r % 2 === 0 ? "animate-drift-left" : "animate-drift-right"}`}
            >
              {/* Each row twice, so the drift loops without a seam. */}
              {[...row, ...row].map((src, i) => (
                <div key={`${src}-${i}`} className="relative aspect-[2/1] w-[22rem] shrink-0 overflow-hidden rounded-card sm:w-[30rem]">
                  <Image src={src} alt="" fill sizes="480px" className="object-cover saturate-[0.7]" priority={r === 1 && i < 3} />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {/* The veil: darkest where the text sits, a coral spotlight from above. */}
      <div className="absolute inset-0 bg-paper/75" />
      <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_45%,rgb(18_17_19/0.85),transparent_75%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(90%_50%_at_50%_-10%,rgb(255_77_115/0.16),transparent_60%)]" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-paper to-transparent" />
    </div>
  );
}

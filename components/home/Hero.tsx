import Image from "next/image";
import type { ReactNode } from "react";
import { RISE } from "@/components/home/motion";
import { LESSON_HREF } from "@/components/home/Steps";
import { HeroVisitorLine } from "@/components/home/VisitorLines";
import { ArrowRightIcon } from "@/components/lesson/icons";
import { HeroBackdrop } from "@/components/stage/HeroBackdrop";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { LESSONS_HREF } from "@/lib/lessons/types";

/**
 * A champion's official picture behind the headline (2026-11-18): large, dark
 * (50% and dimmed) and faded out at every edge, under the yellow and pink
 * lights, so the cream and yellow headline stays crisp. Fetched small and
 * softened on phones (`sizes` 128px): it never outranks the headline as the
 * page's largest paint, since an upscaled picture counts at its own size.
 * Fades in once (slow); under reduced motion it is simply there. Decoration.
 */
function HeadlineArt({ src }: { src: string }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-[-4rem] left-1/2 -z-10 aspect-[2/1] w-[calc(100%+4rem)] max-w-[44rem] -translate-x-1/2 opacity-50 brightness-[0.65] saturate-[0.85] transition-opacity duration-slow ease-snap [mask-image:radial-gradient(closest-side,black_45%,transparent)] starting:opacity-0 motion-reduce:transition-none lg:top-[-6rem] lg:left-[-6rem] lg:w-[calc(100%+10rem)] lg:translate-x-0"
    >
      <Image src={src} alt="" fill sizes="(min-width: 1024px) 44rem, 128px" className="object-cover blur-[2px] lg:blur-none" />
    </div>
  );
}

/**
 * The hero: what the site is in two lines, one big action and one quiet one,
 * the free / no account line (for signed-in visitors, "progress saved to
 * your account" instead), and a card to try on the spot (`card`: the home
 * page's "Build your items" round).
 * On wide screens the text column is centred against the card (2026-11-16,
 * visual audit: no dead space under it); the card keeps the same height when
 * its answer replaces the build, so neither column moves. Two faint pictures
 * of the game sit outside the text column (stage/HeroBackdrop).
 */
export function Hero({ firstLessonId, images, videoSrc, card }: { firstLessonId: string; images: string[]; videoSrc?: string; card?: ReactNode }) {
  // The first two pictures go to the edges (HeroBackdrop); a third, another champion, sits behind the headline.
  const headlineArt = videoSrc ? undefined : images[2];
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <HeroBackdrop images={images} videoSrc={videoSrc} />
      <Container className="relative grid items-center gap-10 pt-28 pb-16 sm:pt-32 lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-14 lg:pb-24">
        <div className="relative isolate text-center lg:text-left">
          {headlineArt && <HeadlineArt src={headlineArt} />}
          {/* A soft yellow light behind the headline, a pink one off to its side (atmosphere, CSS only, no motion). Text here is cream, muted and yellow only. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-6 -inset-y-10 -z-10 bg-[radial-gradient(55%_45%_at_42%_28%,var(--color-glow-yellow),transparent_70%),radial-gradient(40%_40%_at_82%_62%,var(--color-wash-pink),transparent_70%)] lg:-inset-x-16"
          />
          <h1
            id="hero-title"
            className={`${RISE} font-display text-display font-normal`}
          >
            Learn TFT.
            <span className="block text-accent">Play smarter.</span>
          </h1>
          <p className={`mx-auto mt-6 max-w-xl ${RISE} text-body text-ink [animation-delay:var(--dur-fast)] lg:mx-0`}>
            New to Teamfight Tactics (TFT)? Short lessons take you from your first game to better decisions.
          </p>
          <div className={`mt-8 flex ${RISE} flex-col items-stretch gap-3 [animation-delay:var(--dur-base)] sm:flex-row sm:flex-wrap sm:items-center sm:justify-center lg:justify-start`}>
            <Button href={LESSON_HREF(firstLessonId)} size="lg" className="group">
              Start learning
              <ArrowRightIcon size={22} className="transition-transform group-hover:translate-x-1" />
            </Button>
            <Button href={LESSONS_HREF} variant="secondary" size="lg">
              Browse all lessons
            </Button>
          </div>
          <HeroVisitorLine />
        </div>
        {card && <div className={`mx-auto w-full max-w-md ${RISE} [animation-delay:var(--dur-slow)] lg:max-w-none`}>{card}</div>}
      </Container>
    </section>
  );
}

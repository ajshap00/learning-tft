import type { ReactNode } from "react";
import { HeadlineArt } from "@/components/home/HeadlineArt";
import { RISE } from "@/components/home/motion";
import { LESSON_HREF } from "@/components/home/Steps";
import { HeroVisitorLine } from "@/components/home/VisitorLines";
import { ArrowRightIcon } from "@/components/lesson/icons";
import { HeroBackdrop } from "@/components/stage/HeroBackdrop";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { LESSONS_HREF } from "@/lib/lessons/types";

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

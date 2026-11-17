import type { ReactNode } from "react";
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
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <HeroBackdrop images={images} videoSrc={videoSrc} />
      <Container className="relative grid items-center gap-10 pt-28 pb-16 sm:pt-32 lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-14 lg:pb-24">
        <div className="text-center lg:text-left">
          <h1
            id="hero-title"
            className="animate-rise font-display text-display font-normal"
          >
            Learn TFT.
            <span className="block text-accent">Play smarter.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl animate-rise text-body text-ink [animation-delay:120ms] lg:mx-0">
            New to Teamfight Tactics (TFT)? Short lessons take you from your first game to better decisions.
          </p>
          {/* Both 56px: `py-3!` lets the 56px minimum set the height, so the outlined button's border does not add 2px. */}
          <div className="mt-8 flex animate-rise flex-col items-stretch gap-3 [animation-delay:220ms] sm:flex-row sm:flex-wrap sm:items-center sm:justify-center lg:justify-start">
            <Button href={LESSON_HREF(firstLessonId)} size="lg" className="group py-3!">
              Start learning
              <ArrowRightIcon size={22} className="transition-transform group-hover:translate-x-1" />
            </Button>
            <Button href={LESSONS_HREF} variant="secondary" size="lg" className="py-3!">
              Browse all lessons
            </Button>
          </div>
          <HeroVisitorLine />
        </div>
        {card && <div className="mx-auto w-full max-w-md animate-rise [animation-delay:360ms] lg:max-w-none">{card}</div>}
      </Container>
    </section>
  );
}

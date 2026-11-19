import type { ReactNode } from "react";
import { LESSON_HREF } from "@/components/home/Steps";
import { HeroVisitorLine } from "@/components/home/VisitorLines";
import { ArrowRightIcon } from "@/components/lesson/icons";
import { HeroBackdrop } from "@/components/stage/HeroBackdrop";
import { HomeButton } from "@/components/home/HomeButton";
import { Container } from "@/components/ui/Container";
import { LESSONS_HREF } from "@/lib/lessons/types";

/**
 * The hero: what the site is in two lines, one big action and one quiet one,
 * the free / no account line (for signed-in visitors, "progress saved to
 * your account" instead), and a card to try on the spot (`card`: the home
 * page's "Build your items" round).
 * The grid aligns to the top on wide screens; the card keeps about the same
 * height when its answer replaces the build, so the hero does not jump.
 * Game art pinned around the edges (stage/HeroBackdrop).
 */
export function Hero({ firstLessonId, images, videoSrc, card }: { firstLessonId: string; images: string[]; videoSrc?: string; card?: ReactNode }) {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <HeroBackdrop images={images} videoSrc={videoSrc} />
      <Container className="relative grid items-center gap-10 pt-28 pb-16 sm:pt-32 lg:min-h-[min(100svh,56rem)] lg:grid-cols-[minmax(0,1fr)_27rem] lg:content-start lg:items-start lg:gap-14 lg:pt-[max(8rem,calc((min(100svh,56rem)_-_36rem)/2))] lg:pb-20">
        <div className="text-center lg:text-left">
          <h1
            id="hero-title"
            className="animate-rise font-display text-[clamp(2.9rem,10.5vw,5.6rem)] leading-[0.92] font-normal tracking-normal lg:text-[clamp(2.9rem,4.4vw,4.4rem)]"
          >
            Learn TFT.
            <span className="block text-accent">Play smarter.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl animate-rise text-lg text-ink [animation-delay:120ms] sm:text-xl lg:mx-0">
            New to Teamfight Tactics (TFT)? Short lessons take you from your first game to better decisions.
          </p>
          <div className="mt-8 flex animate-rise flex-col items-stretch gap-3 [animation-delay:220ms] sm:flex-row sm:flex-wrap sm:items-center sm:justify-center lg:justify-start">
            <HomeButton href={LESSON_HREF(firstLessonId)} size="xl" className="group">
              Start learning
              <ArrowRightIcon size={26} className="transition-transform group-hover:translate-x-1" />
            </HomeButton>
            <HomeButton href={LESSONS_HREF} variant="secondary" size="lg">
              Browse all lessons
            </HomeButton>
          </div>
          <HeroVisitorLine />
        </div>
        {card && <div className="mx-auto w-full max-w-md animate-rise [animation-delay:360ms] lg:max-w-none">{card}</div>}
      </Container>
    </section>
  );
}

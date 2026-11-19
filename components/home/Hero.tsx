import type { ReactNode } from "react";
import { RISE } from "@/components/home/motion";
import { LESSON_HREF } from "@/components/home/Steps";
import { HeroVisitorLine } from "@/components/home/VisitorLines";
import { ArrowRightIcon } from "@/components/lesson/icons";
import { HeroBackdrop } from "@/components/stage/HeroBackdrop";
import type { HeroArt } from "@/components/stage/mural";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { LESSONS_HREF } from "@/lib/lessons/types";

/** A soft dark halo around the hero's words, so no bright spot in the art behind can reach them. */
const TEXT_SHADOW = "[text-shadow:0_0_1.5rem_rgb(18_17_19/0.9),0_0_0.375rem_rgb(18_17_19/0.8)]";

/**
 * The hero: what the site is in two lines, one big action and one quiet one,
 * the free / no account line (for signed-in visitors, "progress saved to
 * your account" instead), and a card to try on the spot (`card`: the home
 * page's "Build your items" round).
 * On wide screens the text column is centred against the card (2026-11-16,
 * visual audit: no dead space under it); the card keeps the same height when
 * its answer replaces the build, so neither column moves. Behind it all, a
 * mural of champions across the whole hero (stage/HeroBackdrop); the text
 * sits in its own dark pool so the art never competes with it.
 */
export function Hero({ firstLessonId, art, videoSrc, card }: { firstLessonId: string; art: HeroArt[]; videoSrc?: string; card?: ReactNode }) {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <HeroBackdrop art={art} videoSrc={videoSrc} />
      <Container className="relative grid items-center gap-10 pt-40 pb-16 sm:pt-32 lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-14 lg:pb-24">
        <div className="relative isolate text-center lg:text-left">
          {/* The text's dark pool over the mural: a soft-edged dark panel, solid behind every line (corners too), fading out past them. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-12 -inset-y-12 -z-10 bg-paper/90 [--fade:3rem] [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,black_var(--fade),black_calc(100%-var(--fade)),transparent),linear-gradient(to_bottom,transparent,black_var(--fade),black_calc(100%-var(--fade)),transparent)] sm:-inset-x-16 lg:-inset-x-32 lg:-inset-y-28 lg:[--fade:7rem]"
          />
          {/* A soft yellow light behind the headline, a pink one off to its side (atmosphere, CSS only, no motion). Text here is cream, muted and yellow only. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-6 -inset-y-10 -z-10 bg-[radial-gradient(55%_45%_at_42%_28%,var(--color-glow-yellow),transparent_70%),radial-gradient(40%_40%_at_82%_62%,var(--color-wash-pink),transparent_70%)] lg:-inset-x-16"
          />
          <h1
            id="hero-title"
            className={`${RISE} font-display text-display font-normal ${TEXT_SHADOW}`}
          >
            Learn TFT.
            <span className="block text-accent">Play smarter.</span>
          </h1>
          <p className={`mx-auto mt-6 max-w-xl ${RISE} text-body text-ink [animation-delay:var(--dur-fast)] lg:mx-0 ${TEXT_SHADOW}`}>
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

import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Hero } from "@/components/home/Hero";
import { HeroItems } from "@/components/home/HeroItems";
import { getHeroRound } from "@/lib/hero-rounds/load";
import { getLessons } from "@/lib/lessons";
import { getShowcaseArt } from "@/lib/sets/showcase";

/** A mockup for the owner, never indexed or linked. */
export const metadata: Metadata = { title: "Hero preview: Build your items", robots: { index: false, follow: false } };

const VIDEO_FILE = path.join(process.cwd(), "public", "hero", "gameplay.mp4");

/**
 * Preview of the home page hero with the "Build your items" round in place
 * of the quiz question (mockup, waiting for the owner's approval). The live
 * home page is unchanged.
 */
export default function HeroItemsPreview() {
  const view = getHeroRound();
  if (!view) notFound();
  return (
    <Hero
      firstLessonId={getLessons("quick-start")[0].id}
      images={getShowcaseArt(6)}
      videoSrc={existsSync(VIDEO_FILE) ? "/hero/gameplay.mp4" : undefined}
      card={<HeroItems view={view} />}
    />
  );
}

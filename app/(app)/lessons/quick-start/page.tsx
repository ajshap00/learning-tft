import type { Metadata } from "next";
import Link from "next/link";
import { LessonIndexBoard } from "@/components/lesson/LessonIndexBoard";
import { Container } from "@/components/ui/Container";
import { getLessons, getTrack } from "@/lib/lessons";

const BASE = "/lessons/quick-start";

export function generateMetadata(): Metadata {
  return { title: `${getTrack("quick-start").title} · Learning TFT` };
}

/**
 * The quick-start board: every lesson as a tile you can open in any order,
 * with a Continue button for the next unfinished one.
 */
export default function QuickStartPage() {
  const track = getTrack("quick-start");
  const lessons = getLessons("quick-start").map(({ id, title, teaser }) => ({ id, title, teaser }));

  return (
    <Container className="pt-4 pb-14 sm:pt-8 sm:pb-20">
      <h1 className="font-display text-5xl font-normal tracking-normal sm:text-6xl">{track.title}</h1>
      <p className="mt-3 max-w-prose text-lg text-ink-muted">{track.description}</p>
      <LessonIndexBoard basePath={BASE} lessons={lessons} />
      <p className="mt-8 text-base text-ink-muted">
        Need to look something up?{" "}
        <Link href="/cheat-sheet" className="font-bold text-primary underline underline-offset-4 hover:text-ink">
          Open the cheat sheet
        </Link>{" "}
        for a map of the game screen, item recipes, traits and units.
      </p>
    </Container>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LessonIndexBoard } from "@/components/lesson/LessonIndexBoard";
import { Container } from "@/components/ui/Container";
import { TRACK_IDS, getLessons, getTrack, isTrackId, type TrackId } from "@/lib/lessons";

type TrackPageProps = { params: Promise<{ trackId: string }> };

export function generateStaticParams() {
  return TRACK_IDS.map((trackId) => ({ trackId }));
}

export async function generateMetadata({ params }: TrackPageProps): Promise<Metadata> {
  const { trackId } = await params;
  return { title: isTrackId(trackId) ? `${getTrack(trackId).title} · Learning TFT` : "Lessons · Learning TFT" };
}

/**
 * A track's board: every lesson as a tile you can open in any order, with a
 * Continue button for the next unfinished one, then the other track's tiles
 * underneath (so the Quick start board shows both tracks, Quick start first).
 * Prerendered per track; the params read sits in Suspense (Cache Components).
 */
export default function TrackPage({ params }: TrackPageProps) {
  return (
    <Suspense fallback={<div className="min-h-96" />}>
      <TrackBoard params={params} />
    </Suspense>
  );
}

const tiles = (id: TrackId) => getLessons(id).map(({ id: lessonId, title, teaser }) => ({ id: lessonId, title, teaser }));

async function TrackBoard({ params }: TrackPageProps) {
  const { trackId } = await params;
  if (!isTrackId(trackId)) notFound();
  const track = getTrack(trackId);
  const others = TRACK_IDS.filter((id) => id !== trackId);

  return (
    <Container className="pt-4 pb-14 sm:pt-8 sm:pb-20">
      <h1 className="font-display text-5xl font-normal tracking-normal sm:text-6xl">{track.title}</h1>
      <p className="mt-3 max-w-prose text-lg text-ink-muted">{track.description}</p>
      <LessonIndexBoard basePath={`/lessons/${trackId}`} lessons={tiles(trackId)} />

      {others.map((id) => {
        const other = getTrack(id);
        return (
          <section key={id} aria-labelledby={`track-${id}`} className="mt-14 border-t border-line pt-10">
            <h2 id={`track-${id}`} className="font-display text-3xl font-normal tracking-normal sm:text-4xl">
              <Link href={`/lessons/${id}`} className="text-ink no-underline hover:text-primary">
                {other.title}
              </Link>
            </h2>
            <p className="mt-2 max-w-prose text-lg text-ink-muted">{other.description}</p>
            <LessonIndexBoard basePath={`/lessons/${id}`} lessons={tiles(id)} compact />
          </section>
        );
      })}

      <p className="mt-10 max-w-prose text-base text-ink-muted">
        Want to test yourself?{" "}
        <Link href="/quizzes" className="font-bold text-primary underline underline-offset-4 hover:text-ink">
          Take a quiz
        </Link>{" "}
        and fill in your gradebook. Need to look something up?{" "}
        <Link href="/cheat-sheet" className="font-bold text-primary underline underline-offset-4 hover:text-ink">
          Open the cheat sheet
        </Link>{" "}
        for a map of the game screen, item recipes, traits and units.
      </p>
    </Container>
  );
}

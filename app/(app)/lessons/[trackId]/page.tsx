import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/lesson/icons";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LessonIndexBoard } from "@/components/lesson/LessonIndexBoard";
import { Container } from "@/components/ui/Container";
import { TRACK_IDS, getLessons, getTrack, isTrackId } from "@/lib/lessons";

type TrackPageProps = { params: Promise<{ trackId: string }> };

export function generateStaticParams() {
  return TRACK_IDS.map((trackId) => ({ trackId }));
}

export async function generateMetadata({ params }: TrackPageProps): Promise<Metadata> {
  const { trackId } = await params;
  return { title: isTrackId(trackId) ? `${getTrack(trackId).title} · Learning TFT` : "Lessons · Learning TFT" };
}

/**
 * The lessons page: the whole course at a glance. One overview card per track
 * in course order, then every track's lessons as tiles, same order on every
 * track URL; the URL's track is the current one until it is finished. Prerendered per
 * track; the params read sits in Suspense (Cache Components).
 */
export default function TrackPage({ params }: TrackPageProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <TrackBoard params={params} />
    </Suspense>
  );
}

const tracks = () =>
  TRACK_IDS.map((id) => {
    const { title, description, level, levelLine, needs } = getTrack(id);
    const lessons = getLessons(id).map(({ id: lessonId, title, subtitle, icon }) => ({ id: lessonId, title, subtitle, icon }));
    return { id, title, description, level, levelLine, ...(needs ? { needs } : {}), lessons };
  });

async function TrackBoard({ params }: TrackPageProps) {
  const { trackId } = await params;
  if (!isTrackId(trackId)) notFound();

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <h1 className="font-display text-5xl font-normal tracking-normal sm:text-6xl">Lessons</h1>
      <p className="mt-3 max-w-prose text-lg text-ink-muted">
        Three levels, in order: Fundamentals teaches how TFT works, Intermediate how the mechanics work together, and Advanced how to judge the
        moment. Each level builds on the one before, so start at the top.
      </p>
      <LessonIndexBoard tracks={tracks()} trackId={trackId} />

      {/* Two ways to keep going besides the lessons: lit tiles with a 56px target, quieter than the track's Start. */}
      <ul className="m-0 mt-12 grid list-none gap-3 p-0 sm:grid-cols-2">
        {[
          { href: "/quizzes", title: "Take a quiz", line: "Want to test yourself? Fill in your gradebook." },
          { href: "/cheat-sheet", title: "Open the cheat sheet", line: "Need to look something up? A map of the game screen, item recipes, traits and units." },
        ].map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="group flex min-h-14 items-center justify-between gap-4 rounded-card bg-surface px-5 py-4 text-ink no-underline shadow-card transition-colors duration-150 hover:bg-raised"
            >
              <span>
                <span className="block text-lg leading-tight font-bold">{link.title}</span>
                <span className="mt-1 block text-base leading-snug text-ink-muted">{link.line}</span>
              </span>
              <span aria-hidden="true" className="shrink-0 text-ink-muted transition-[translate,color] duration-150 ease-snap group-hover:translate-x-1 group-hover:text-ink">
                <ArrowRightIcon size={20} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}

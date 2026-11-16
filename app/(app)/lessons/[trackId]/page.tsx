import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LessonsPage } from "@/components/lesson/LessonsPage";
import { finalQuizSlots } from "@/components/quiz/final/finalQuizSlots";
import { TRACK_IDS, getTrack, isTrackId } from "@/lib/lessons";

type TrackPageProps = { params: Promise<{ trackId: string }> };

export function generateStaticParams() {
  return TRACK_IDS.map((trackId) => ({ trackId }));
}

export async function generateMetadata({ params }: TrackPageProps): Promise<Metadata> {
  const { trackId } = await params;
  return { title: isTrackId(trackId) ? `${getTrack(trackId).level} lessons · Learning TFT` : "Lessons · Learning TFT" };
}

/**
 * A track's URL: the same lessons page as /lessons (components/lesson/LessonsPage),
 * under the level's own heading, with this track as the current one until it is finished. Prerendered per
 * track; the params read sits in Suspense (Cache Components).
 */
export default function TrackPage({ params }: TrackPageProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <TrackBoard params={params} />
    </Suspense>
  );
}

async function TrackBoard({ params }: TrackPageProps) {
  const { trackId } = await params;
  if (!isTrackId(trackId)) notFound();
  return <LessonsPage trackId={trackId} trackPage finalQuiz={finalQuizSlots()} />;
}

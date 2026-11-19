import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LessonBar } from "@/components/lesson/LessonBar";
import { FinalQuiz, type FinalTrack } from "@/components/quiz/final/FinalQuiz";
import { Container } from "@/components/ui/Container";
import { TRACK_IDS, getLessons, getTrack, isTrackId, type TrackId } from "@/lib/lessons";
import { loadFinalBank } from "@/lib/quizzes/final-load";
import { lessonHref } from "@/lib/lessons/types";

type FinalPageProps = { params: Promise<{ trackId: string }> };

export function generateStaticParams() {
  return TRACK_IDS.map((trackId) => ({ trackId }));
}

export async function generateMetadata({ params }: FinalPageProps): Promise<Metadata> {
  const { trackId } = await params;
  return { title: isTrackId(trackId) ? `${getTrack(trackId).level} final quiz · Learning TFT` : "Lessons · Learning TFT" };
}

const trackInfo = (id: TrackId): FinalTrack => {
  const { level, title } = getTrack(id);
  return { id, level, title, t: TRACK_IDS.indexOf(id) };
};

/**
 * A track's final quiz, beside its finish page: opens once every lesson of
 * the track is done (checked in the browser from saved progress; guests use
 * this browser's). The bank is read and checked here (prerendered per
 * track); a missing or invalid bank shows "still being written".
 */
export default function FinalQuizPage({ params }: FinalPageProps) {
  return (
    <>
      <LessonBar />
      <Suspense fallback={<div className="min-h-dvh" />}>
        <FinalContent params={params} />
      </Suspense>
    </>
  );
}

async function FinalContent({ params }: FinalPageProps) {
  const { trackId } = await params;
  if (!isTrackId(trackId)) notFound();
  const lessons = getLessons(trackId).map((l) => ({ id: l.id, title: l.title, href: lessonHref(trackId, l.id) }));
  const nextId = TRACK_IDS[TRACK_IDS.indexOf(trackId) + 1];
  return (
    <Container width="narrow" className="pt-6 pb-14 sm:pt-10 sm:pb-20">
      <FinalQuiz track={trackInfo(trackId)} lessons={lessons} pool={loadFinalBank(trackId)} {...(nextId ? { nextTrack: trackInfo(nextId) } : {})} />
    </Container>
  );
}

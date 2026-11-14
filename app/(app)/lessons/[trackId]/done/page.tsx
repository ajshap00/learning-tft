import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GuestPrompt } from "@/components/account/GuestPrompt";
import { LessonBar } from "@/components/lesson/LessonBar";
import { FirstTryLine, StartAgainButton } from "@/components/lesson/FinishSummary";
import { StarIcon } from "@/components/lesson/icons";
import { FinalQuizCallout } from "@/components/quiz/final/FinalQuizCallout";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { TRACK_IDS, getLessons, getTrack, isTrackId } from "@/lib/lessons";

type DonePageProps = { params: Promise<{ trackId: string }> };

export function generateStaticParams() {
  return TRACK_IDS.map((trackId) => ({ trackId }));
}

export async function generateMetadata({ params }: DonePageProps): Promise<Metadata> {
  const { trackId } = await params;
  return { title: isTrackId(trackId) ? `${getTrack(trackId).finishTitle} · Learning TFT` : "Lessons · Learning TFT" };
}

export default function TrackDonePage({ params }: DonePageProps) {
  return (
    <>
      <LessonBar />
      <Suspense fallback={<div className="min-h-dvh" />}>
        <TrackDone params={params} />
      </Suspense>
    </>
  );
}

async function TrackDone({ params }: DonePageProps) {
  const { trackId } = await params;
  if (!isTrackId(trackId)) notFound();
  const track = getTrack(trackId);
  const lessons = getLessons(trackId);
  const lessonIds = lessons.map((lesson) => lesson.id);
  const first = lessons[0];
  const nextTrack = TRACK_IDS[TRACK_IDS.indexOf(trackId) + 1];
  const base = `/lessons/${trackId}`;

  return (
    <Container width="narrow" className="pt-6 pb-14 sm:pt-10 sm:pb-20">
      <Card padding="lg" elevation="lift" className="animate-rise text-center">
        {/* The one lemon reward moment of the track. */}
        <div
          aria-hidden="true"
          className="mx-auto flex size-20 items-center justify-center rounded-full bg-accent text-on-accent shadow-glow"
        >
          <StarIcon size={40} />
        </div>
        <h1 className="mt-6 text-4xl sm:text-5xl">
          <span className="sr-only">{track.title} complete: </span>
          {track.finishTitle}
        </h1>
        <p className="mx-auto mt-5 max-w-md text-lg leading-relaxed">{track.finishMessage}</p>
        <FirstTryLine lessonIds={lessonIds} />
      </Card>

      {/* The track's final quiz: the page's one yellow button once it is open. */}
      <FinalQuizCallout trackId={trackId} lessonIds={lessonIds} level={track.level} />

      {trackId === "quick-start" ? (
        <p className="mx-auto mt-8 max-w-md text-center text-base text-ink-muted">
          After a game, link your Riot ID to see each game you finish, with a private coaching grade and one thing
          to try next time.
        </p>
      ) : (
        <p className="mx-auto mt-8 max-w-md text-center text-base text-ink-muted">
          Quizzes ask about moments from a game, with this set&apos;s units and items.
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-4">
        {trackId === "quick-start" ? (
          <Button href="/link" variant="secondary" size="lg" fullWidth className="sm:w-auto">
            Link your Riot ID
          </Button>
        ) : (
          <Button href="/quizzes" variant="secondary" size="lg" fullWidth className="sm:w-auto">
            Take a quiz
          </Button>
        )}
        {nextTrack ? (
          <Button href={`/lessons/${nextTrack}`} variant="secondary" size="lg" fullWidth className="sm:w-auto">
            Next: {getTrack(nextTrack).title}
          </Button>
        ) : (
          <Button href="/" variant="secondary" size="lg" fullWidth className="sm:w-auto">
            Back to home
          </Button>
        )}
        {first && <StartAgainButton firstLessonHref={`${base}/${first.id}`} lessonIds={lessonIds} />}
      </div>
      <GuestPrompt text="Your progress is saved in this browser only." className="mt-8" />
      {trackId === "quick-start" && (
        <div className="mt-8 flex flex-col items-center gap-3 text-center">
          <p className="text-base text-ink-muted">Want to check what stuck?</p>
          <Button href="/quizzes" variant="secondary" fullWidth className="sm:w-auto">
            Take a quiz
          </Button>
        </div>
      )}
    </Container>
  );
}

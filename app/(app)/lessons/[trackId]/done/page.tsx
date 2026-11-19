import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GuestPrompt } from "@/components/account/GuestPrompt";
import { LevelGround } from "@/components/hub/Hub";
import { lookOf } from "@/components/hub/looks";
import { LessonBar } from "@/components/lesson/LessonBar";
import { FinishGate, FirstTryLine } from "@/components/lesson/FinishSummary";
import { StarIcon } from "@/components/lesson/icons";
import { FinalQuizCallout } from "@/components/quiz/final/FinalQuizCallout";
import { Button } from "@/components/ui/Button";
import { Burst } from "@/components/ui/Celebrate";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Container } from "@/components/ui/Container";
import { getRiotTester } from "@/lib/access/riot-gate";
import { TRACK_IDS, type TrackId, getLessons, getTrack, isTrackId } from "@/lib/lessons";
import { lessonHref } from "@/lib/lessons/types";

type DonePageProps = { params: Promise<{ trackId: string }> };

export function generateStaticParams() {
  return TRACK_IDS.map((trackId) => ({ trackId }));
}

export async function generateMetadata({ params }: DonePageProps): Promise<Metadata> {
  const { trackId } = await params;
  // Prerendered, while progress lives in the browser: the tab names the level, never a celebration the player may not have earned.
  return { title: isTrackId(trackId) ? `${getTrack(trackId).level} finish line · Learning TFT` : "Lessons · Learning TFT" };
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
  const lessons = getLessons(trackId).map((l) => ({ id: l.id, title: l.title, href: lessonHref(trackId, l.id) }));
  const lessonIds = lessons.map((lesson) => lesson.id);
  const nextTrack = TRACK_IDS[TRACK_IDS.indexOf(trackId) + 1];
  const t = TRACK_IDS.indexOf(trackId);
  const look = lookOf(t);
  const finalTrack = { id: trackId, level: track.level, title: track.title, t };

  return (
    <Container width="narrow" className="pt-6 pb-14 sm:pt-10 sm:pb-20">
      {/* The celebration shows only once every lesson is done (decided in the browser); before that, the lessons to go. */}
      <FinishGate track={finalTrack} lessons={lessons}>
        <section className="gloss animate-rise rounded-card bg-surface p-4 text-center sm:p-6">
          <LevelGround t={t} edge />
          {/* The one lemon reward moment of the track, with a short burst in the level's colour. */}
          <div className="relative mx-auto size-20">
            <Burst tone={look.bg} className="-inset-12" delay={160} />
            <div aria-hidden="true" className="relative flex size-20 animate-pop items-center justify-center rounded-full bg-accent text-on-accent shadow-glow">
              <StarIcon size={40} />
            </div>
          </div>
          <h1 className="mt-6 text-h1">
            <span className="sr-only">{track.level} complete: </span>
            {track.finishTitle}
          </h1>
          <p className="mx-auto mt-5 max-w-md text-body">{track.finishMessage}</p>
          <div className="mx-auto mt-5 max-w-xs">
            <ProgressBar share={1} fill={look.bg} className="h-2" />
            <p className="mt-2 text-small font-bold text-ink-muted tabular">
              All {lessons.length} <span className={look.text}>{track.level}</span> lessons done
            </p>
          </div>
          <FirstTryLine lessonIds={lessonIds} />
        </section>

        {/* The track's final quiz: the page's one yellow button once it is open. */}
        <FinalQuizCallout trackId={trackId} lessonIds={lessonIds} level={track.level} />

        {trackId === "quick-start" ? (
          // The Riot ID prompt is for invited testers only; everyone else gets the same block without it.
          <Suspense fallback={<NextSteps trackId={trackId} nextTrack={nextTrack} tester={false} />}>
            <TesterNextSteps trackId={trackId} nextTrack={nextTrack} />
          </Suspense>
        ) : (
          <NextSteps trackId={trackId} nextTrack={nextTrack} tester={false} />
        )}
      </FinishGate>
      <GuestPrompt text="Your progress is saved in this browser only." className="mt-8" />
      {trackId === "quick-start" && (
        <div className="mt-8 flex flex-col items-center gap-3 text-center">
          <p className="text-body text-ink-muted">Want to check what stuck?</p>
          <Button href="/quizzes" variant="secondary" fullWidth className="sm:w-auto">
            Take a quiz
          </Button>
        </div>
      )}
    </Container>
  );
}

type NextStepsProps = {
  trackId: TrackId;
  nextTrack: TrackId | undefined;
  /** On RIOT_TESTERS (lib/access/riot-testers.ts): Riot-powered coaching is for invited testers. */
  tester: boolean;
};

/** Reads the session, so it streams in on its own; the static block (without the Riot ID prompt) shows meanwhile. */
async function TesterNextSteps(props: Omit<NextStepsProps, "tester">) {
  const tester = (await getRiotTester()) !== null;
  return <NextSteps {...props} tester={tester} />;
}

/** The line under the final quiz and the row of next steps. */
function NextSteps({ trackId, nextTrack, tester }: NextStepsProps) {
  const quickStart = trackId === "quick-start";
  return (
    <>
      <p className="mx-auto mt-8 max-w-md text-center text-body text-ink-muted">
        {!quickStart
          ? "Quizzes ask about moments from a game, with this set's units and items."
          : tester
            ? "After a game, link your Riot ID to see each game you finish, with a private coaching grade and one thing to try next time."
            : "After each game, go through lesson 9's checklist and pick one thing to try next time. Pick your next team plan from the recommended boards."}
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-4">
        {!quickStart ? (
          <Button href="/quizzes" variant="secondary" size="lg" fullWidth className="sm:w-auto">
            Take a quiz
          </Button>
        ) : tester ? (
          <Button href="/link" variant="secondary" size="lg" fullWidth className="sm:w-auto">
            Link your Riot ID
          </Button>
        ) : (
          <Button href="/boards" variant="secondary" size="lg" fullWidth className="sm:w-auto">
            See the recommended boards
          </Button>
        )}
        {nextTrack ? (
          <Button href={`/lessons/${nextTrack}`} variant="secondary" size="lg" fullWidth className="sm:w-auto">
            Next: {getTrack(nextTrack).level} lessons
          </Button>
        ) : (
          <Button href="/" variant="secondary" size="lg" fullWidth className="sm:w-auto">
            Back to home
          </Button>
        )}
      </div>
    </>
  );
}

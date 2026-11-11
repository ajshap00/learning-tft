import type { Metadata } from "next";
import { FirstTryLine, StartAgainButton } from "@/components/lesson/FinishSummary";
import { StarIcon } from "@/components/lesson/icons";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { getLessons, getTrack } from "@/lib/lessons";

const BASE = "/lessons/quick-start";

export function generateMetadata(): Metadata {
  return { title: `${getTrack("quick-start").finishTitle} · Learning TFT` };
}

export default function QuickStartDonePage() {
  const track = getTrack("quick-start");
  const lessons = getLessons("quick-start");
  const lessonIds = lessons.map((lesson) => lesson.id);
  const first = lessons[0];

  return (
    <Container width="narrow" className="pt-6 pb-14 sm:pt-10 sm:pb-20">
      <Card padding="lg" elevation="lift" className="animate-rise text-center">
        {/* The one marigold reward moment of the tutorial. */}
        <div
          aria-hidden="true"
          className="mx-auto flex size-20 items-center justify-center rounded-full bg-accent text-on-accent shadow-press-quiet"
        >
          <StarIcon size={40} />
        </div>
        <p className="mt-6 text-sm font-bold uppercase tracking-[0.14em] text-ink-muted">
          Tutorial complete
        </p>
        <h1 className="mt-2 text-4xl sm:text-5xl">{track.finishTitle}</h1>
        <p className="mx-auto mt-5 max-w-md text-lg leading-relaxed">{track.finishMessage}</p>
        <FirstTryLine lessonIds={lessonIds} />
      </Card>

      <p className="mt-8 flex flex-wrap items-center justify-center gap-2 text-center text-base text-ink-muted">
        <span className="rounded-full border border-line-strong bg-sunken px-3 py-1 text-sm font-bold">
          Coming soon
        </span>
        Looking at your games together, with tips on what to try next.
      </p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center sm:gap-4">
        <Button href="/" size="lg" fullWidth className="sm:w-auto">
          Back to home
        </Button>
        {first && <StartAgainButton firstLessonHref={`${BASE}/${first.id}`} />}
      </div>
    </Container>
  );
}

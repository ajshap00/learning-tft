import type { Metadata } from "next";
import { ResumeRedirect } from "@/components/lesson/ResumeRedirect";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getLessons, getTrack } from "@/lib/lessons";

const BASE = "/lessons/quick-start";

export function generateMetadata(): Metadata {
  return { title: `${getTrack("quick-start").title} · Learning TFT` };
}

/**
 * Entry point for the tutorial. Saved progress lives in the browser, so the
 * redirect to the right lesson happens on the client; until then (or without
 * JavaScript) the player sees a plain link to the first lesson.
 */
export default function QuickStartPage() {
  const lessons = getLessons("quick-start");
  const lessonIds = lessons.map((lesson) => lesson.id);
  const first = lessons[0];

  return (
    <Container width="narrow" className="py-12 sm:py-16">
      <ResumeRedirect basePath={BASE} lessonIds={lessonIds} />
      <h1 className="text-3xl sm:text-4xl">Opening your lesson…</h1>
      <p className="mt-4 text-ink-muted">
        If nothing happens in a moment, start from the first lesson.
      </p>
      {first && (
        <div className="mt-8">
          <Button href={`${BASE}/${first.id}`} variant="secondary" fullWidth className="sm:w-auto">
            Go to lesson 1: {first.title}
          </Button>
        </div>
      )}
    </Container>
  );
}

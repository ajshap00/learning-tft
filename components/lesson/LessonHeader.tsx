import Link from "next/link";
import { Wordmark } from "@/components/site/SiteHeader";
import { Container } from "@/components/ui/Container";

/** A quieter header for lessons: wordmark home link and a link to the lesson board. */
export function LessonHeader() {
  return (
    <header className="py-3 sm:py-5">
      <Container className="flex items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="Learning TFT, home"
          className="inline-flex min-h-12 items-center rounded-control text-ink no-underline"
        >
          <Wordmark />
        </Link>
        <Link
          href="/lessons/quick-start"
          className="inline-flex min-h-12 items-center rounded-control px-3 text-base font-bold text-ink-muted no-underline hover:bg-surface hover:text-ink"
        >
          All lessons
        </Link>
      </Container>
    </header>
  );
}

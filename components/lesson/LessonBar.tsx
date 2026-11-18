import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { LESSONS_HREF } from "@/lib/lessons/types";
import { ArrowLeftIcon } from "./icons";

/** The finish page's row under the shared header: "All lessons" back to the lesson list. (A lesson has its own in LessonNav.) */
export function LessonBar() {
  return (
    <nav aria-label="Lesson list" className="pb-1">
      <Container>
        <Link
          href={LESSONS_HREF}
          className="-ml-3 inline-flex min-h-12 items-center gap-2 rounded-control px-3 text-body font-bold text-ink-muted no-underline transition-colors duration-fast hover:bg-surface hover:text-ink"
        >
          <ArrowLeftIcon size={18} />
          All lessons
        </Link>
      </Container>
    </nav>
  );
}

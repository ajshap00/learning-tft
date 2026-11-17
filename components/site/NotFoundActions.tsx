import { Button } from "@/components/ui/Button";
import { LESSONS_HREF } from "@/lib/lessons/types";

/**
 * The 404 page's ways on (2026-11-16, visual audit): the lessons as the one
 * main button, the cheat sheet beside it, and the home page as a quiet link,
 * so a lost visitor lands somewhere useful whatever address they mistyped.
 */
export function NotFoundActions() {
  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      <Button href={LESSONS_HREF} size="lg" fullWidth className="sm:w-auto">
        Go to the lessons
      </Button>
      <Button href="/cheat-sheet" size="lg" variant="secondary" fullWidth className="sm:w-auto">
        Open the cheat sheet
      </Button>
      <Button href="/" variant="quiet" fullWidth className="sm:w-auto">
        Go to the home page
      </Button>
    </div>
  );
}

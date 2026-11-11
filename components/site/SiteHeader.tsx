import Link from "next/link";
import { Container } from "@/components/ui/Container";

/** The name in marquee capitals, with TFT on a lit lemon tile. */
export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-display text-base leading-none tracking-wide text-ink min-[400px]:text-xl sm:text-2xl">Learning</span>
      <span className="rounded-md bg-accent px-1.5 py-1 font-display text-xs leading-none text-on-accent shadow-glow min-[400px]:text-sm">
        TFT
      </span>
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="py-4 sm:py-6">
      <Container className="flex items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="Learning TFT, home"
          className="inline-flex min-h-12 items-center rounded-control text-ink no-underline"
        >
          <Wordmark />
        </Link>
        <nav aria-label="Main">
          <ul className="flex list-none items-center gap-1 p-0 sm:gap-2">
            <li>
              <Link
                href="/lessons/quick-start"
                className="inline-flex min-h-12 items-center rounded-control px-2 text-base font-bold text-ink-muted no-underline hover:bg-surface hover:text-ink sm:px-3"
              >
                Lessons
              </Link>
            </li>
            <li>
              <Link
                href="/matches"
                className="inline-flex min-h-12 items-center rounded-control px-2 text-base font-bold text-ink-muted no-underline hover:bg-surface hover:text-ink sm:px-3"
              >
                <span className="sm:hidden">Games</span>
                <span className="hidden sm:inline">Your games</span>
              </Link>
            </li>
          </ul>
        </nav>
      </Container>
    </header>
  );
}

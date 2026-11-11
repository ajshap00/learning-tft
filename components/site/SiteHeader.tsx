import Link from "next/link";
import { Container } from "@/components/ui/Container";

export function Wordmark() {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="font-display text-2xl font-semibold tracking-tight [font-variation-settings:'SOFT'_100]">
        Learning
      </span>
      <span className="relative -top-0.5 rounded-md bg-ink px-1.5 py-0.5 font-sans text-sm font-bold tracking-[0.12em] text-paper">
        TFT
      </span>
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="py-5 sm:py-7">
      <Container>
        <Link
          href="/"
          aria-label="Learning TFT, home"
          className="inline-flex min-h-12 items-center rounded-control text-ink no-underline"
        >
          <Wordmark />
        </Link>
      </Container>
    </header>
  );
}

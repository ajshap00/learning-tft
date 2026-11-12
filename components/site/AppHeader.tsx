import Link from "next/link";
import { Wordmark } from "@/components/site/Wordmark";
import { Container } from "@/components/ui/Container";
import { MainNav } from "./MainNav";

/**
 * The one header for every page: the wordmark home link and the main
 * navigation (all five sections inline from tablet width, a Menu on phones).
 * `className` sets the vertical padding (the landing page gives it more room).
 */
export function AppHeader({ className = "py-3 sm:py-4" }: { className?: string }) {
  return (
    <header className={`relative ${className}`}>
      <Container className="flex items-center justify-between gap-3">
        <Link
          href="/"
          aria-label="Learning TFT, home"
          className="inline-flex min-h-12 shrink-0 items-center rounded-control text-ink no-underline"
        >
          <Wordmark />
        </Link>
        <MainNav />
      </Container>
    </header>
  );
}

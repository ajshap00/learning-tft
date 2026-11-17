import Link from "next/link";
import { Wordmark } from "@/components/site/Wordmark";
import { Container } from "@/components/ui/Container";
import { AccountSlot } from "./AccountSlot";
import { MainNav } from "./MainNav";

/**
 * The one header for every page: the wordmark home link, the main
 * navigation (all five sections inline from tablet width, a Menu on phones)
 * and the account corner ("Sign in", or the Account menu once signed in).
 * `className` sets the vertical padding (the landing page gives it more room).
 */
export function AppHeader({ className = "py-3 sm:py-4" }: { className?: string }) {
  return (
    // data-site-header: the loading bar (site/NavProgress) runs along this header's bottom edge.
    <header data-site-header className={`relative ${className}`}>
      <Container className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-12 shrink-0 items-center rounded-control text-ink no-underline"
        >
          <Wordmark spoken="Learning TFT, home" />
        </Link>
        <div className="flex items-center gap-2 lg:gap-3">
          <MainNav />
          <AccountSlot />
        </div>
      </Container>
    </header>
  );
}

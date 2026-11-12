import Link from "next/link";
import { Wordmark } from "@/components/site/SiteHeader";
import { Container } from "@/components/ui/Container";
import { NavLink } from "./NavLink";

/** Header for player screens: wordmark home link plus lessons, games and (from tablet width) quizzes and the cheat sheet, and from laptop width the recommended boards. */
export function AppHeader() {
  return (
    <header className="py-3 sm:py-4">
      <Container className="flex items-center justify-between gap-3">
        <Link
          href="/"
          aria-label="Learning TFT, home"
          className="inline-flex min-h-12 shrink-0 items-center rounded-control text-ink no-underline"
        >
          <Wordmark />
        </Link>
        <nav aria-label="Main">
          <ul className="flex list-none items-center gap-1 p-0 sm:gap-2">
            <li>
              <NavLink href="/lessons/quick-start" match="/lessons">
                Lessons
              </NavLink>
            </li>
            <li>
              <NavLink href="/matches" match="/matches">
                {/* Shorter label on narrow phones so the header fits on one line. */}
                <span className="sm:hidden">Games</span>
                <span className="hidden sm:inline">Your games</span>
              </NavLink>
            </li>
            <li className="hidden sm:block">
              <NavLink href="/quizzes" match="/quizzes">
                Quizzes
              </NavLink>
            </li>
            <li className="hidden sm:block">
              <NavLink href="/cheat-sheet" match="/cheat-sheet">
                Cheat sheet
              </NavLink>
            </li>
            {/* From laptop width only: five links do not fit a tablet header. The cheat sheet links here too. */}
            <li className="hidden lg:block">
              <NavLink href="/boards" match="/boards">
                Boards
              </NavLink>
            </li>
          </ul>
        </nav>
      </Container>
    </header>
  );
}

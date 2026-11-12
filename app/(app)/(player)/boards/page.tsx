import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BoardCard } from "@/components/boards/BoardCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { getRecommendedBoards, type BoardView } from "@/lib/boards";

export const metadata: Metadata = { title: "Recommended boards · Learning TFT" };

/** Shows "2026-11-12" as "12 November 2026". */
function longDate(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? day
    : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/**
 * Recommended boards: the boards popular right now, saved by hand from three
 * public sites with `npm run fetch-meta-boards` and read from
 * data/sets/<set>/meta-boards.json on the server. A reference to read
 * between games; it never reads a live game.
 */
export default function BoardsPage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  const data = getRecommendedBoards();

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <h1 className="text-4xl sm:text-5xl">Recommended boards</h1>
      {data && data.boards.length > 0 ? (
        <>
          <p className="mt-3 max-w-prose text-lg text-ink-muted">
            Popular boards right now. Checked on {longDate(data.checkedOn)}, patch {data.patch}. Sources:{" "}
            {data.sources.map((source, i) => (
              <span key={source.name}>
                {i > 0 && (i === data.sources.length - 1 ? " and " : ", ")}
                <a href={source.url} rel="noopener noreferrer" target="_blank" className="font-bold text-ink underline decoration-accent underline-offset-4">
                  {source.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </span>
            ))}
            .
          </p>

          <section aria-labelledby="how-heading" className="mt-6 max-w-prose rounded-card border border-line p-4 sm:p-5">
            <h2 id="how-heading" className="text-xl">
              How to use this
            </h2>
            <ol className="mt-2 mb-0 list-decimal space-y-1 pl-5 text-base">
              <li>Pick one board, ideally one marked &ldquo;Good first board&rdquo;.</li>
              <li>Play it for several games in a row, following its four steps, so you learn its units and items.</li>
              <li>
                Not sure what a carry or a tank is? The <Link href="/lessons/next-steps" className="font-bold text-ink underline decoration-accent underline-offset-4">Next steps lessons</Link>{" "}
                explain it.
              </li>
            </ol>
          </section>

          <Suspense fallback={<BoardList boards={data.boards} firstOnly={false} />}>
            <FilteredBoards boards={data.boards} searchParams={searchParams} />
          </Suspense>
        </>
      ) : (
        <Card padding="lg" className="mt-8">
          <h2 className="text-2xl">No boards saved for this set yet.</h2>
          <p className="mt-2 max-w-prose text-base text-ink-muted">
            They show here once they are saved with <code>npm run fetch-meta-boards</code>.
          </p>
        </Card>
      )}

      <div className="mt-14 flex flex-col gap-3 sm:flex-row">
        <Button href="/cheat-sheet" size="lg" fullWidth className="sm:w-auto">
          Open the cheat sheet
        </Button>
      </div>
    </Container>
  );
}

/** The filter ("All boards" / "Good first boards", from `?show=first`) and the cards. */
function BoardList({ boards, firstOnly }: { boards: BoardView[]; firstOnly: boolean }) {
  const shown = firstOnly ? boards.filter((b) => b.goodFirst) : boards;
  const filters = [
    { href: "/boards", label: "All boards", on: !firstOnly, count: boards.length },
    { href: "/boards?show=first", label: "Good first boards", on: firstOnly, count: boards.filter((b) => b.goodFirst).length },
  ];
  return (
    <>
      <nav id="boards" aria-label="Which boards to show" className="mt-8 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link
            key={f.href}
            href={f.href}
            scroll={false}
            aria-current={f.on ? "page" : undefined}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-base font-bold transition-colors duration-150 motion-reduce:transition-none ${
              f.on ? "bg-ink text-surface" : "bg-sunken text-ink hover:bg-raised"
            }`}
          >
            {f.label}
            <span className={`tabular text-sm ${f.on ? "opacity-70" : "text-ink-muted"}`}>{f.count}</span>
          </Link>
        ))}
      </nav>

      <ul className="mt-5 grid list-none gap-6 p-0" aria-label={firstOnly ? "Good first boards, most popular first" : "Boards, most popular first"}>
        {shown.map((board) => (
          <li key={board.id} className="min-w-0">
            <BoardCard board={board} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** Reads the filter from the address; waits inside Suspense so the rest of the page stays static. */
async function FilteredBoards({ boards, searchParams }: { boards: BoardView[]; searchParams: Promise<{ show?: string | string[] }> }) {
  const firstOnly = (await searchParams).show === "first";
  return <BoardList boards={boards} firstOnly={firstOnly} />;
}

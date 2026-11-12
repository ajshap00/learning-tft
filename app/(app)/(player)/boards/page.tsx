import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BoardCard } from "@/components/boards/BoardCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { PageHeader, SectionHeading } from "@/components/ui/PageHeader";
import { DIFFICULTY_WORDS } from "@/components/boards/BoardCard";
import { getRecommendedBoards, type BoardView } from "@/lib/boards";

export const metadata: Metadata = { title: "Recommended boards · Learning TFT" };

/** Shows "2026-11-12" as "12 November 2026". */
function longDate(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? day
    : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** The hand-written tier list's name, shown as plain text: its site does not allow automated reading, so it is not linked. */
const TIER_LIST_NAME = "BunnyMuffins tier list";

/**
 * Which board a newcomer should pick, from the marks the boards really carry:
 * "Good first board" (the tier list names it a beginner board) when any board
 * has it, else the easiest difficulty shown.
 */
function pickAdvice(boards: Pick<BoardView, "goodFirst" | "difficulty">[]): string {
  if (boards.some((b) => b.goodFirst)) {
    return "If you\u2019re new, start with one marked \u201cGood first board\u201d: the tier list names it as a board for beginners.";
  }
  const easiest = (["EASY", "MEDIUM", "HARD"] as const).find((d) => boards.some((b) => b.difficulty === d));
  if (!easiest) return "Any of them works: they are all popular right now.";
  const marked = `start with one marked \u201c${DIFFICULTY_WORDS[easiest]}\u201d`;
  if (easiest === "EASY") return `If you\u2019re new, ${marked}.`;
  const harder = boards.some((b) => b.difficulty && b.difficulty !== easiest);
  return `None is marked easy right now, so if you\u2019re new, ${marked}${harder ? " rather than a harder one" : ""}.`;
}

/**
 * Recommended boards: the boards popular right now, saved by hand from three
 * public sites with `npm run fetch-meta-boards` and read from
 * data/sets/<set>/meta-boards.json on the server, with stage plans entered by
 * hand from a tier list (board-notes.json). A reference to read between
 * games; it never reads a live game.
 */
export default function BoardsPage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  const data = getRecommendedBoards();

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader
        title="Recommended boards"
        intro={
          data && data.boards.length > 0
            ? "Popular boards right now. Which one you pick matters less than how well you play it: when you roll, when you save and where you place units. You rarely need the exact items in the picture; items that do a similar job are fine, unless a board says it needs one. The difficulty label tells you how hard a board is to play well."
            : undefined
        }
      />
      {data && data.boards.length > 0 ? (
        <>
          <p className="mt-3 max-w-prose text-base text-ink-muted">
            Checked on {longDate(data.checkedOn)}, patch {data.patch}. Sources:{" "}
            {data.sources.map((source, i) => (
              <span key={source.name}>
                {i > 0 && (i === data.sources.length - 1 && !data.notes ? " and " : ", ")}
                <a href={source.url} rel="noopener noreferrer" target="_blank" className="font-bold text-ink underline decoration-accent underline-offset-4">
                  {source.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </span>
            ))}
            {data.notes && (
              <>
                {" "}and the hand-written <span className="font-bold text-ink">{TIER_LIST_NAME}</span> (patch {data.notes.patch}, entered on{" "}
                {longDate(data.notes.checkedOn)})
              </>
            )}
            .
            {data.notes && " The stage plans and \u201cPlay this when\u201d lines are typed in by hand from that list, so after a new patch they may lag behind."}
          </p>

          <section aria-labelledby="how-heading" className="mt-6 max-w-prose rounded-card border border-line p-4 sm:p-5">
            <SectionHeading id="how-heading" title="How to use this" />
            <ol className="mt-2 mb-0 list-decimal space-y-1 pl-5 text-base">
              <li>Pick one board. {pickAdvice(data.boards)}</li>
              <li>
                {data.notes
                  ? "Check its \u201cPlay this when\u201d line before you commit, then play it for several games in a row, following its stages, so you learn its units and timings."
                  : "Play it for several games in a row, following its steps, so you learn its units and items."}
              </li>
              <li>
                Not sure what a carry or a trait is? The <Link href="/lessons/quick-start" className="font-bold text-ink underline decoration-accent underline-offset-4">Quick start lessons</Link>{" "}
                explain the words used here.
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

/**
 * The filter ("All boards" / "Good first boards", from `?show=first`) and
 * the cards. With no good first boards the filter is left out and every
 * board shows.
 */
function BoardList({ boards, firstOnly: asked }: { boards: BoardView[]; firstOnly: boolean }) {
  const firstCount = boards.filter((b) => b.goodFirst).length;
  const firstOnly = asked && firstCount > 0;
  const shown = firstOnly ? boards.filter((b) => b.goodFirst) : boards;
  const filters = [
    { href: "/boards", label: "All boards", on: !firstOnly, count: boards.length },
    { href: "/boards?show=first", label: "Good first boards", on: firstOnly, count: firstCount },
  ];
  return (
    <>
      {firstCount > 0 && (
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
      )}

      <ul className={`${firstCount > 0 ? "mt-5" : "mt-8"} grid list-none gap-6 p-0`} aria-label={firstOnly ? "Good first boards, most popular first" : "Boards, most popular first"}>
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

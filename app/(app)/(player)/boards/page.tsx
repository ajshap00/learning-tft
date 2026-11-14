import type { Metadata } from "next";
import Link from "next/link";
import { BoardCard } from "@/components/boards/BoardCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { BoardsBrowser } from "@/components/boards/BoardsBrowser";
import { getRecommendedBoards, type BoardView } from "@/lib/boards";
import { getMetaDatabase } from "@/lib/boards/database";
import { currentPatch } from "@/lib/sets";
import { isRated, ratedBoards, STRENGTH_MEANING } from "@/lib/boards/strength";

export const metadata: Metadata = { title: "Recommended boards · Learning TFT" };

/**
 * Which board a newcomer should pick, from the marks the boards really carry:
 * "Good first board" when any board has it, else the easiest difficulty
 * shown. One short sentence.
 */
function pickAdvice(boards: Pick<BoardView, "goodFirst" | "difficulty" | "name">[]): string {
  const first = boards.filter((b) => b.goodFirst);
  const repeat = "and play it several games in a row.";
  if (first.length === 1) return `New? Start with ${first[0].name} ${repeat}`;
  if (first.length > 1) return `New? Start with ${first[0].name} or ${first[1].name} ${repeat}`;
  const easiest = boards.find((b) => b.difficulty === "EASY");
  return easiest ? `New? Start with an easy one, like ${easiest.name}, ${repeat}` : `Pick one ${repeat}`;
}

/**
 * Recommended boards: the boards doing best this patch, read on the server from
 * data/sets/<set>/meta-boards.json (each board's full plan), board-notes.json
 * and meta-comps.json (the cross-site meta database, ranked by
 * lib/boards/consensus). A reference to read between games; it never reads a
 * live game. No data-source credits (owner, 2026-11-12): one set and patch
 * line (lib/sets currentPatch) with the day the numbers were checked, and a plain pointer to the big stats sites at the bottom; which sites
 * a board's numbers come from stays in the data (owner, 2026-11-13).
 * Fully static: every card is drawn once on the server, and BoardsBrowser
 * reads the search, filters, sort, view and open board from the address in
 * the browser.
 */
export default function BoardsPage() {
  const data = getRecommendedBoards();
  const db = getMetaDatabase();
  // Only rated boards and comps show (owner, 2026-11-14): one with no play numbers is left off the page, Compare included.
  // A card shows only when its board and its comp are both rated, so the section (the comp's label) and the chip (the board's) agree.
  const ratedComps = db?.records.filter(isRated) ?? [];
  const ratedCards = new Set(ratedComps.flatMap((r) => (r.cardId ? [r.cardId] : [])));
  const boards = ratedBoards((data?.boards ?? []).filter((b) => ratedCards.has(b.id)));
  const shown = new Set(boards.map((b) => b.id));
  const records = ratedComps.map((r) => (r.cardId && !shown.has(r.cardId) ? { ...r, cardId: null } : r));
  const mains = boards.filter((b) => !b.variantOf);
  const byId = new Map(boards.map((b) => [b.id, b]));
  const now = currentPatch();

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Recommended boards" intro={boards.length > 0 ? "The boards doing best this patch, each with a short plan to follow." : undefined} />
      {data && db && boards.length > 0 ? (
        <>
          {/* One text node, and the link inline: if the web font arrives late and the text rewraps, nothing jumps sideways. */}
          <p className="m-0 mt-4 max-w-prose text-base text-ink-muted">
            {`${pickAdvice(mains)} Boards are grouped by strength (average place and 1st-place rate this patch), then ordered by our ranking, which favors a low average place and high top 4 and 1st-place rates. Each card shows how many games back its numbers. Pick one for its plan. New words are in the `}
            <Link href="/cheat-sheet#words" className="font-bold text-ink underline decoration-accent underline-offset-4">
              cheat sheet
            </Link>
            .
          </p>
          <p className="m-0 mt-2 text-sm text-ink-muted">
            Set {now.setNumber}, patch {now.patch}.{data.patch === now.patch ? "" : ` Numbers from patch ${data.patch}.`}
          </p>

          <BoardsBrowser
            records={records}
            mains={mains.map((b) => b.id)}
            cards={Object.fromEntries(boards.map((board) => [board.id, <BoardCard key={board.id} board={board} />]))}
            meanings={STRENGTH_MEANING}
            goodFirst={mains.filter((b) => b.goodFirst).map((b) => b.id)}
            tabs={Object.fromEntries(
              mains
                .filter((board) => board.variants.length > 0)
                .map((board) => [
                  board.id,
                  [
                    { id: board.id, label: "Main" },
                    ...board.variants.map((id) => {
                      const change = byId.get(id)?.variation ?? "";
                      return { id, label: change.charAt(0).toUpperCase() + change.slice(1), change };
                    }),
                  ],
                ]),
            )}
          />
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

      {data && data.sources.length > 0 && (
        <p className="mt-6 max-w-prose text-sm text-ink-muted">
          For more detailed data, see{" "}
          {data.sources.map((source, i) => (
            <span key={source.name}>
              {i > 0 && (i === data.sources.length - 1 ? " or " : ", ")}
              <a href={source.url} rel="noopener noreferrer" target="_blank" className="font-bold text-ink underline decoration-accent underline-offset-4 py-1">
                {source.name}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </span>
          ))}
          .
        </p>
      )}
    </Container>
  );
}

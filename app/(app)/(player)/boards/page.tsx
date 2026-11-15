import type { Metadata } from "next";
import Link from "next/link";
import { BoardCard } from "@/components/boards/BoardCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { BoardsBrowser } from "@/components/boards/BoardsBrowser";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { STRENGTH_MEANING } from "@/lib/boards/tiers";
import { currentPatch } from "@/lib/sets";

export const metadata: Metadata = { title: "Recommended boards · Learning TFT" };

/**
 * Recommended boards: boards to aim for this patch, each with a short plan,
 * read on the server from data/sets/<set>/meta-boards.json (each board's full
 * plan), board-notes.json and meta-comps.json (the cross-site meta database).
 * A reference to read between games; it never reads a live game. Players
 * see them in Strong, Playable and Niche tiers (owner, 2026-11-15); the
 * numbers behind the tiers are internal only: they decide which boards show
 * and their order (lib/boards/database `boardsPage`), and no number is drawn
 * or sent to the browser. No data-source credits (owner,
 * 2026-11-12): one set and patch line (lib/sets currentPatch), and a plain
 * pointer to the big stats sites at the bottom.
 * Fully static: every card is drawn once on the server, and BoardsBrowser
 * reads the search, filters and open board from the address in the browser.
 */
export default function BoardsPage() {
  const data = getRecommendedBoards();
  const db = getMetaDatabase();
  const { boards, tiles, mains } = boardsPage(data?.boards ?? [], db?.records ?? []);
  const byId = new Map(boards.map((b) => [b.id, b]));
  const now = currentPatch();

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Recommended boards" intro={boards.length > 0 ? "Boards to aim for, each with a short plan to follow." : undefined} />
      {data && db && boards.length > 0 ? (
        <>
          {/* One text node, and the link inline: if the web font arrives late and the text rewraps, nothing jumps sideways. */}
          <p className="m-0 mt-4 max-w-prose text-base text-ink-muted">
            {"Pick one that suits how you like to play, then learn its plan: what to buy, when to level and where each unit stands. Boards are grouped by how strong they are this patch. New? Start with an easy one and play it several games in a row. New words are in the "}
            <Link href="/cheat-sheet#words" className="font-bold text-ink underline decoration-accent underline-offset-4">
              cheat sheet
            </Link>
            .
          </p>
          <p className="m-0 mt-2 text-sm text-ink-muted">
            Set {now.setNumber}, patch {now.patch}.{data.patch === now.patch ? "" : ` Boards saved on patch ${data.patch}.`}
          </p>

          <BoardsBrowser
            tiles={tiles}
            mains={mains}
            cards={Object.fromEntries(boards.map((board) => [board.id, <BoardCard key={board.id} board={board} />]))}
            meanings={STRENGTH_MEANING}
            tabs={Object.fromEntries(
              boards
                .filter((board) => !board.variantOf && board.variants.length > 0)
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

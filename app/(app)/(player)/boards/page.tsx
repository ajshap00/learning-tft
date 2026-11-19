import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { BoardLabelsHelp } from "@/components/boards/BoardLabelsHelp";
import { BoardsBrowser, type BrowserTab } from "@/components/boards/BoardsBrowser";
import { versionLabel } from "@/components/boards/versions";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { boardDetails } from "@/lib/boards/detail";
import { isRated } from "@/lib/boards/strength";
import { STRENGTH_MEANING } from "@/lib/boards/tiers";
import { getGlossary } from "@/lib/glossary";
import { currentPatch } from "@/lib/sets";

export const metadata: Metadata = { title: "Recommended boards · Learning TFT" };

/**
 * Recommended boards: boards to aim for this patch, each with a short plan,
 * read on the server from data/sets/<set>/meta-boards.json (each board's full
 * plan), board-notes.json and meta-comps.json (the cross-site meta database).
 * A reference to read between games; it never reads a live game. Players
 * see them in Strong, Playable and Niche tiers (owner, 2026-11-15), under a
 * Meta row of the patch's top boards in order (owner, 2026-11-19); the
 * numbers behind the tiers and the Meta order are internal only: they decide
 * which boards show and their order (lib/boards/database `boardsPage`), and
 * no number is drawn or sent to the browser. No data-source credits (owner,
 * 2026-11-12): one set and patch line (lib/sets currentPatch), and a plain
 * pointer to the big stats sites at the bottom.
 * Fully static: the page carries the tiles only; a board's details load
 * when its panel opens (./data/[version]/[id]/route.ts, also static; audit B-17), and
 * BoardsBrowser reads the search, filters and open board from the address in
 * the browser.
 */
export default function BoardsPage() {
  const data = getRecommendedBoards();
  const db = getMetaDatabase();
  const { boards, tiles, mains, meta } = boardsPage(data?.boards ?? [], db?.records ?? []);
  const byId = new Map(boards.map((b) => [b.id, b]));
  const now = currentPatch();
  // The Meta row only from this patch's numbers: saved on an older patch, the page shows no Meta row (config/boards.ts BOARD_META).
  const samePatch = data?.patch === now.patch && db?.patch === now.patch;
  // The tiles' play styles ("Fast 9", "Level 7 reroll"), explained in "What do the labels mean?" and linked to the words' meanings on the cheat sheet.
  const words = getGlossary().groups.flatMap((g) => g.entries);
  const wordLink = (term: string) => words.find((e) => e.term === term)?.anchor;
  const fastWord = wordLink("fast 8");
  const rerollWord = wordLink("reroll board");
  const rerollExample = tiles.find((t) => t.style.id.startsWith("reroll-"))?.style.name;

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader
        title="Recommended boards"
        intro={
          boards.length > 0 ? (
            // One text node, and the link inline: if the web font arrives late and the text rewraps, nothing jumps sideways.
            <>
              {"Boards to aim for, each with a short plan to follow. New words are in the "}
              <Link href="/cheat-sheet#words" className="font-bold text-ink underline decoration-accent underline-offset-4">
                cheat sheet
              </Link>
              .
            </>
          ) : undefined
        }
      />
      {data && db && boards.length > 0 ? (
        <>
          <p className="m-0 mt-2 text-small text-ink-muted">
            Set {now.setNumber}, patch {now.patch}.{data.patch === now.patch ? "" : ` Boards saved on patch ${data.patch}.`}
          </p>
          <BoardLabelsHelp
            fastHref={fastWord ? `/cheat-sheet#${fastWord}` : undefined}
            rerollHref={rerollWord ? `/cheat-sheet#${rerollWord}` : undefined}
            rerollExample={rerollExample}
            className="mt-1"
          />

          <BoardsBrowser
            tiles={tiles}
            mains={mains}
            meta={samePatch ? meta : []}
            meanings={STRENGTH_MEANING}
            dataVersion={boardDetails().version}
            tabs={Object.fromEntries(
              boards
                .filter((board) => !board.variantOf)
                .map((board) => {
                  // Each shown version with its label (its own nickname when it has one, owner 2026-11-19: "Yi Rengar";
                  // else its rule name less the carry: "Blossom"; a main board's nickname never changes its tabs), and its own tier when that differs from the main board's (owner,
                  // 2026-11-19: a weaker version says so on its tab; its panel shows its own chip).
                  const versions = board.variants.flatMap((id): BrowserTab[] => {
                    const version = byId.get(id);
                    if (!version) return [];
                    const label = version.name !== version.plainName ? version.name : versionLabel(board.plainName, version.plainName, version.variation ?? "");
                    return [isRated(version) && version.strength !== board.strength ? { id, label, tier: version.strength } : { id, label }];
                  });
                  const tabs: BrowserTab[] = [{ id: board.id, label: "Main" }, ...versions];
                  return [board.id, tabs] as const;
                })
                .filter(([, versions]) => versions.length > 1),
            )}
          />
        </>
      ) : (
        <Card className="mt-8">
          <h2 className="text-h2">No boards saved for this set yet.</h2>
          <p className="mt-2 max-w-prose text-body text-ink-muted">
            They show here once they are saved with <code>npm run fetch-meta-boards</code>.
          </p>
        </Card>
      )}

      <div className="mt-14 flex flex-col gap-3 sm:flex-row">
        <Button href="/cheat-sheet" variant="secondary" size="lg" fullWidth className="sm:w-auto">
          Open the cheat sheet
        </Button>
      </div>

      {data && data.sources.length > 0 && (
        <p className="mt-6 max-w-prose text-small text-ink-muted">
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

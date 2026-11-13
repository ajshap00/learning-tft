import type { Metadata } from "next";
import Link from "next/link";
import { BoardCard } from "@/components/boards/BoardCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { PageHeader, SectionHeading } from "@/components/ui/PageHeader";
import { DIFFICULTY_WORDS } from "@/components/boards/BoardCard";
import { BoardsBrowser } from "@/components/boards/BoardsBrowser";
import { BoardTile } from "@/components/boards/BoardTile";
import { getRecommendedBoards, type BoardView } from "@/lib/boards";
import { STRENGTH_MEANING, strengthTiers } from "@/lib/boards/strength";
import { styleGroups } from "@/lib/boards/styles";

export const metadata: Metadata = { title: "Recommended boards · Learning TFT" };

/** Shows "2026-11-12" as "12 November 2026". */
function longDate(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? day
    : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/**
 * Which board a newcomer should pick, from the marks the boards really carry:
 * "Good first board" when any board has it, else the easiest difficulty
 * shown. One short sentence.
 */
function pickAdvice(boards: Pick<BoardView, "goodFirst" | "difficulty">[]): string {
  const first = boards.filter((b) => b.goodFirst);
  const repeat = "and play it several games in a row.";
  if (first.length === 1) return `New? Start with the board marked \u201cGood first board\u201d ${repeat}`;
  if (first.length > 1) return `New? Start with one marked \u201cGood first board\u201d ${repeat}`;
  const easiest = (["EASY", "MEDIUM", "HARD"] as const).find((d) => boards.some((b) => b.difficulty === d));
  if (!easiest) return `Pick one ${repeat}`;
  return `New? Start with one marked \u201c${DIFFICULTY_WORDS[easiest]}\u201d ${repeat}`;
}

/**
 * Recommended boards: the boards popular right now, read on the server from
 * data/sets/<set>/meta-boards.json and board-notes.json. A reference to read
 * between games; it never reads a live game. No data-source credits (owner,
 * 2026-11-12): one "checked on" line, and a plain pointer to the big stats
 * sites at the bottom. Boards sit in three sections, Strong, then Playable,
 * then Niche (lib/boards/strength), as summary tiles; play-style chips
 * (lib/boards/styles) in a sticky bar pick out one style's boards in every
 * section and grey out the rest. A tile opens the board's full card; a
 * board's variations are versions on its card. Fully static: every tile and
 * card is drawn once on the server, and BoardsBrowser reads the picked style
 * (?style=) and the open board or version (#id) in the browser.
 */
export default function BoardsPage() {
  const data = getRecommendedBoards();
  const mains = data?.boards.filter((b) => !b.variantOf) ?? [];
  const byId = new Map(data?.boards.map((b) => [b.id, b]));

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Recommended boards" intro={data && data.boards.length > 0 ? "Popular boards right now, each with a short plan to follow." : undefined} />
      {data && data.boards.length > 0 ? (
        <>
          <p className="mt-3 text-sm text-ink-muted">
            Checked on {longDate(data.checkedOn)}, patch {data.shownPatch}.
          </p>

          <section aria-labelledby="how-heading" className="mt-6 max-w-prose rounded-card border border-line p-4 sm:p-5">
            <SectionHeading id="how-heading" title="How to use this" />
            {/* One text node, and the link on its own line: if the web font arrives late and the text rewraps, nothing jumps sideways. */}
            <p className="m-0 mt-2 text-base">
              {`${pickAdvice(mains)} Boards are sorted into Strong, Playable and Niche by how well they are doing this patch. Pick a play style to light up its boards.`}
            </p>
            <p className="m-0 mt-2 text-base">
              New words are in the{" "}
              <Link href="/cheat-sheet#words" className="font-bold text-ink underline decoration-accent underline-offset-4 py-1">
                cheat sheet
              </Link>
              .
            </p>
          </section>

          <BoardsBrowser
            styles={styleGroups(data.boards).map(({ id, label, name, note, boardIds }) => ({ id, label, name, ...(note ? { note } : {}), boardIds }))}
            tiers={strengthTiers(data.boards).map(({ strength, boardIds }) => ({ strength, meaning: STRENGTH_MEANING[strength], boardIds }))}
            tiles={Object.fromEntries(mains.map((board) => [board.id, <BoardTile key={board.id} board={board} />]))}
            cards={Object.fromEntries(data.boards.map((board) => [board.id, <BoardCard key={board.id} board={board} />]))}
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
          Want more detail?{" "}
          {data.sources.map((source, i) => (
            <span key={source.name}>
              {i > 0 && (i === data.sources.length - 1 ? " and " : ", ")}
              <a href={source.url} rel="noopener noreferrer" target="_blank" className="font-bold text-ink underline decoration-accent underline-offset-4 py-1">
                {source.name}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </span>
          ))}{" "}
          have deeper stats.
        </p>
      )}
    </Container>
  );
}

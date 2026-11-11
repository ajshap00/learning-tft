import Link from "next/link";
import { GradeTile } from "@/components/grade/GradeTile";
import { LETTER_LABELS } from "@/content/grading";
import { ordinal } from "@/lib/format";
import type { GameRow } from "@/lib/matches/rows";
import { LocalTime } from "./LocalTime";

/**
 * The player's finished games, newest first. Placement is the big number;
 * a top-4 finish gets a "Top 4" tag in words, not just colour. Each row
 * shows the coaching grade letter and opens that game's details.
 */
export function MatchList({ games }: { games: GameRow[] }) {
  return (
    <ol className="list-none divide-y divide-line overflow-hidden rounded-card border border-line bg-surface p-0 shadow-card">
      {games.map((game) => (
        <li key={game.matchId}>
          <MatchRow game={game} />
        </li>
      ))}
    </ol>
  );
}

function MatchRow({ game }: { game: GameRow }) {
  const topFour = game.placement <= 4;
  return (
    <Link
      href={`/matches/${game.matchId}`}
      className="group flex items-center gap-3 px-4 py-4 text-ink no-underline transition-colors hover:bg-paper focus-visible:bg-paper sm:gap-5 sm:px-6"
    >
      <div
        aria-hidden="true"
        className={`flex size-14 shrink-0 flex-col items-center justify-center rounded-control ${
          topFour ? "bg-primary-tint text-primary-strong" : "bg-sunken text-ink"
        }`}
      >
        <span className="font-display text-2xl leading-none font-semibold">{game.placement}</span>
        <span className="mt-0.5 text-xs font-bold leading-none">
          {ordinal(game.placement).slice(String(game.placement).length)}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-bold">
          <span className="group-hover:underline group-hover:underline-offset-4">
            {ordinal(game.placement)} place
          </span>
          {topFour && (
            <span className="rounded-full bg-primary-tint px-2 py-0.5 text-xs font-bold tracking-wide text-primary-strong">
              Top 4
            </span>
          )}
        </p>
        <p className="mt-0.5 text-sm text-ink-muted">
          {game.queueLabel} · <LocalTime iso={game.playedAt} />
        </p>
        {/* Level and end stage move under the title on phones, where the row is narrow. */}
        <p className="mt-0.5 text-sm text-ink-muted sm:hidden">
          Level {game.level} · ended {game.lastStage}
        </p>
      </div>

      <dl className="hidden shrink-0 grid-cols-2 gap-x-6 text-right sm:grid">
        <div>
          <dt className="text-xs font-bold text-ink-muted">Level</dt>
          <dd className="font-display text-lg font-semibold">{game.level}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold text-ink-muted">Ended</dt>
          <dd className="font-display text-lg font-semibold">{game.lastStage}</dd>
        </div>
      </dl>

      <div className="flex w-20 shrink-0 flex-col items-center gap-1 text-center">
        <GradeTile letter={game.grade?.letter ?? null} decorative />
        <span aria-hidden="true" className="text-xs leading-tight font-bold text-ink-muted">
          {game.grade ? LETTER_LABELS[game.grade.letter] : "No grade"}
        </span>
        <span className="sr-only">
          {game.grade
            ? `Coaching grade ${game.grade.letter}, ${LETTER_LABELS[game.grade.letter]}.`
            : "No coaching grade yet."}{" "}
          Open game details.
        </span>
      </div>
    </Link>
  );
}

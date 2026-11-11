import { ordinal } from "@/lib/format";
import type { GameRow } from "@/lib/matches/rows";
import { LocalTime } from "./LocalTime";

/**
 * The player's finished games, newest first. Placement is the big number;
 * a top-4 finish gets a "Top 4" tag in words, not just colour.
 * Grades join each row in milestone 3.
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
    <article
      aria-label={`${ordinal(game.placement)} place, ${game.queueLabel}`}
      className="flex items-center gap-4 px-4 py-4 sm:gap-6 sm:px-6"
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
          <span>{ordinal(game.placement)} place</span>
          {topFour && (
            <span className="rounded-full bg-primary-tint px-2 py-0.5 text-xs font-bold tracking-wide text-primary-strong">
              Top 4
            </span>
          )}
        </p>
        <p className="mt-0.5 text-sm text-ink-muted">
          {game.queueLabel} · <LocalTime iso={game.playedAt} />
        </p>
      </div>

      <dl className="grid shrink-0 grid-cols-2 gap-x-4 text-right sm:gap-x-6">
        <div>
          <dt className="text-xs font-bold text-ink-muted">Level</dt>
          <dd className="font-display text-lg font-semibold">{game.level}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold text-ink-muted">Ended</dt>
          <dd className="font-display text-lg font-semibold">{game.lastStage}</dd>
        </div>
      </dl>
    </article>
  );
}

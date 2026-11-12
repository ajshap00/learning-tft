"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { HoverCard } from "@/components/game/HoverCard";
import { UnitInfo } from "@/components/game/InfoCards";
import { ArrowRightIcon } from "@/components/lesson/icons";
import { LETTER_LABELS } from "@/content/grading";
import { ordinal } from "@/lib/format";
import type { GameRow } from "@/lib/matches/rows";
import { LobbyPeek } from "./LobbyPeek";
import { LocalTime } from "./LocalTime";

/** Games shown at first, and added by each "Show more" press: three rows of three. */
const PAGE_SIZE = 9;

/**
 * The player's finished games, newest first, as a wall of game cards. Each
 * card is pictured with the final team's most valuable unit, shows the place
 * as the big number ("Top 4" in words, not just colour), carries the coaching
 * grade on a paper tag in the teacher's red marker (the same mark as on the
 * game's test paper), and opens that game's details. Under it, a "Lobby"
 * fold shows how all eight players finished, loaded only when opened.
 */
export function MatchList({ games }: { games: GameRow[] }) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const visible = games.slice(0, shown);
  const left = games.length - visible.length;

  return (
    <>
      <ol className="grid list-none items-start gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        {visible.map((game, i) => (
          <li
            key={game.matchId}
            className="animate-rise"
            style={{ animationDelay: `${(i % PAGE_SIZE) * 45}ms` }}
          >
            <GameCard game={game} />
          </li>
        ))}
      </ol>

      <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
        <p className="text-base text-ink-muted" aria-live="polite">
          Showing {visible.length} of {games.length} {games.length === 1 ? "game" : "games"}.
        </p>
        {left > 0 && (
          <button
            type="button"
            onClick={() => setShown((n) => n + PAGE_SIZE)}
            className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-control border-2 border-line-strong bg-transparent px-5 text-base font-bold text-ink transition-colors hover:bg-surface sm:w-auto"
          >
            Show {Math.min(left, PAGE_SIZE)} more {Math.min(left, PAGE_SIZE) === 1 ? "game" : "games"}
          </button>
        )}
      </div>
    </>
  );
}

function GameCard({ game }: { game: GameRow }) {
  const topFour = game.placement <= 4;
  const suffix = ordinal(game.placement).slice(String(game.placement).length);

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-card bg-surface shadow-card transition-[transform,background-color,box-shadow] duration-200 ease-out has-[>a:hover]:-translate-y-1 has-[>a:hover]:bg-raised has-[>a:hover]:shadow-lift">
      <Link
        href={`/matches/${game.matchId}`}
        className="flex flex-1 flex-col text-ink no-underline"
      >
        {/* The picture: the team's most valuable unit, faded into the card. */}
        <div className="relative aspect-[5/2] overflow-hidden bg-sunken">
          {game.mainUnit?.splashUrl && (
            <HoverCard card={<UnitInfo unit={game.mainUnit} />} className="absolute inset-0">
              <Image
                src={game.mainUnit.splashUrl}
                alt=""
                fill
                quality={90}
                sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
                className="object-cover object-[50%_25%] transition-transform duration-500 ease-out group-has-[>a:hover]:scale-105"
              />
            </HoverCard>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface via-surface/55 to-transparent transition-colors group-has-[>a:hover]:from-raised"
          />

          <p className="absolute bottom-1 left-4 flex items-baseline gap-1.5">
            <span className={`font-display leading-none ${topFour ? "text-5xl text-accent" : "text-4xl text-ink"}`}>
              {game.placement}
              <span className={topFour ? "text-2xl" : "text-xl"}>{suffix}</span>
            </span>
            <span className="text-base font-extrabold text-ink">place</span>
            {topFour && (
              <span className="ml-1 rounded-full bg-correct-tint px-2.5 py-0.5 text-xs font-bold tracking-wide text-correct">
                Top 4
              </span>
            )}
          </p>

          <GradeTag game={game} />
        </div>

        <div className="flex flex-1 flex-col px-4 pt-2 pb-4">
          <p className="text-sm text-ink-muted">
            <span className="font-bold text-ink">{game.queueLabel}</span> · <LocalTime iso={game.playedAt} />
          </p>
          <p className="mt-0.5 text-sm text-ink-muted">
            Level {game.level} · ended {game.lastStage}
            {game.mainUnit && <> · built around {game.mainUnit.name}</>}
          </p>
          <p className="mt-auto flex items-center justify-between gap-3 pt-3 text-base font-bold">
            <span className="min-w-0">
              {game.tryNext ? (
                <>
                  <span className="font-normal text-ink-muted">Try next: </span>
                  {game.tryNext}
                </>
              ) : game.grade ? (
                <span className="font-normal text-ink-muted">Nothing stood out to fix</span>
              ) : (
                <span className="font-normal text-ink-muted">Not marked yet</span>
              )}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-ink-muted group-has-[>a:hover]:text-ink">
              <span aria-hidden="true">Open</span>
              <span className="sr-only">Open game details</span>
              <ArrowRightIcon size={18} />
            </span>
          </p>
        </div>
      </Link>
      <LobbyPeek matchId={game.matchId} />
    </div>
  );
}

/** The coaching grade on a paper tag: the red-marker letter and its word, as on the test paper. */
function GradeTag({ game }: { game: GameRow }) {
  if (!game.grade) {
    return (
      <span className="absolute top-3 right-3 rounded-control bg-paper/85 px-2.5 py-1 text-xs font-bold text-ink-muted">
        No grade
      </span>
    );
  }
  const { letter } = game.grade;
  return (
    <span className="paper-edge absolute top-3 right-3 flex min-w-20 rotate-3 flex-col items-center border-2 border-card-ink bg-card px-2 pt-0.5 pb-1 text-center whitespace-nowrap shadow-card transition-transform duration-200 ease-out group-has-[>a:hover]:rotate-0">
      <span aria-hidden="true" className="font-marker text-5xl leading-none text-pen">
        {letter}
      </span>
      <span aria-hidden="true" className="font-hand text-base leading-none text-pen">
        {LETTER_LABELS[letter]}
      </span>
      <span className="sr-only">
        Coaching grade {letter}, {LETTER_LABELS[letter]}.
      </span>
    </span>
  );
}

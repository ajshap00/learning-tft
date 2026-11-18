"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { StarIcon } from "@/components/lesson/icons";
import { LETTER_INK, LETTER_WASH, S_STAR_INK } from "@/components/paper/grades";
import { InfoTip } from "@/components/ui/InfoTip";
import { LETTER_LABELS } from "@/content/grading";
import { ordinal } from "@/lib/format";
import type { GameRow } from "@/lib/matches/rows";
import { artFocus, focusStyle } from "@/lib/sets/art-focus";
import { LobbyPeek } from "./LobbyPeek";
import { LocalTime } from "./LocalTime";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

/** Games shown at first, and added by each "Show more" press: three rows of three. */
const PAGE_SIZE = 9;

/** The picture strip's shape (width / height), also given to the crop so the unit's face stays in view. */
const ART_ASPECT = 3;

/**
 * The player's finished games, newest first, as a wall of game cards (three
 * across on a desktop, two on a tablet, one on a phone). The coaching grade
 * leads each card: the marker letter with its word, larger than anything
 * else, because a low place can still earn a good grade. The place is a
 * medium label beside it, green with a "Top 4" pill only for 1st to 4th.
 * Each card is pictured with the final team's most valuable unit (cropped to
 * its face through data/sets/art-focus.json, nothing drawn over it), and the
 * whole card opens that game's report. Under it, a quiet "Lobby" fold shows
 * how all eight players finished, loaded only when opened.
 */
export function MatchList({ games }: { games: GameRow[] }) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const visible = games.slice(0, shown);
  const left = games.length - visible.length;

  return (
    <>
      <ol className="grid list-none items-start gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        {visible.map((game, i) => (
          <li key={game.matchId} className="animate-rise" style={{ animationDelay: `${(i % PAGE_SIZE) * 45}ms` }}>
            <GameCard game={game} />
          </li>
        ))}
      </ol>

      <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
        <p className="text-small text-ink-muted" aria-live="polite">
          Showing {visible.length} of {games.length} {games.length === 1 ? "game" : "games"}.
        </p>
        {left > 0 && (
          <Button variant="secondary" fullWidth onClick={() => setShown((n) => n + PAGE_SIZE)} className="sm:w-auto">
            Show {Math.min(left, PAGE_SIZE)} more {Math.min(left, PAGE_SIZE) === 1 ? "game" : "games"}
          </Button>
        )}
      </div>
    </>
  );
}

function GameCard({ game }: { game: GameRow }) {
  const topFour = game.placement <= 4;
  const suffix = ordinal(game.placement).slice(String(game.placement).length);
  const [stage, round] = game.lastStage.split("-");

  return (
    // The title's link stretches over the whole card (its ::after); the word tips and the lobby fold sit above it, so pressing them never opens the game.
    <article className="group/card relative flex h-full flex-col rounded-card bg-surface shadow-card ring-1 ring-transparent transition-[translate,box-shadow,background-color] duration-fast ease-snap hover:-translate-y-0.5 hover:bg-raised hover:shadow-lift hover:ring-line-strong has-[a[data-card]:active]:translate-y-0 has-[a[data-card]:focus-visible]:ring-2 has-[a[data-card]:focus-visible]:ring-focus motion-reduce:hover:translate-y-0">
      <div className="relative aspect-[3/1] overflow-hidden rounded-t-card bg-sunken">
        {game.mainUnit?.splashUrl && (
          <Image
            src={game.mainUnit.splashUrl}
            alt=""
            fill
            quality={90}
            sizes="(min-width: 1024px) 340px, (min-width: 640px) 50vw, 100vw"
            // Where the unit is in its picture (data/sets/art-focus.json); position only, so the hover zoom keeps its transform.
            style={{ objectPosition: focusStyle(artFocus(game.mainUnit.id, "splash"), { imageAspect: 2, boxAspect: ART_ASPECT, fallback: "50% 25%" }).objectPosition }}
            className="object-cover transition-transform duration-slow ease-glide group-hover/card:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover/card:scale-100"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-surface to-transparent transition-colors duration-fast group-hover/card:from-raised"
        />
      </div>

      <div className="flex flex-1 flex-col px-4 pt-3 pb-3">
        <div className="flex items-start gap-3.5">
          <GradeBadge game={game} />
          <div className="min-w-0 flex-1 pt-0.5">
            <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body">
              <Link
                href={`/matches/${game.matchId}`}
                data-card
                className="text-ink no-underline outline-none after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none"
              >
                <span className={`font-display text-2xl leading-none tabular ${topFour ? "text-correct" : "text-ink-muted"}`}>
                  {game.placement}
                  <span className="text-body">{suffix}</span>
                </span>{" "}
                <span className="font-extrabold">place</span>
                <span className="sr-only">
                  {game.grade ? `, coaching grade ${game.grade.letter}, ${LETTER_LABELS[game.grade.letter]}` : ", not graded yet"}. Open
                  the game report.
                </span>
              </Link>
              {topFour && (
                <Badge tone="correct">Top 4</Badge>
              )}
            </h3>
            <p className="mt-1 text-sm text-ink-muted">
              <span className="font-bold text-ink">{game.queueLabel}</span> · <LocalTime iso={game.playedAt} />
            </p>
          </div>
        </div>

        <p className="mt-2.5 text-sm text-ink-muted">
          <InfoTip
            className="z-10"
            tip={`Your level when the game ended. Level sets how big your team can be: at level ${game.level}, you can have ${game.level} units on the board.`}
          >
            Level {game.level}
          </InfoTip>
          {" · "}
          <InfoTip className="z-10" tip={`Where your game ended: ${game.lastStage} means stage ${stage}, round ${round}.`}>
            ended {game.lastStage}
          </InfoTip>
          {game.mainUnit && <> · built around {game.mainUnit.name}</>}
        </p>

        <p className="mt-auto pt-2.5 text-body">
          {game.tryNext ? (
            <>
              <span className="text-ink-muted">Try next: </span>
              <strong className="font-bold text-ink">{game.tryNext}</strong>
            </>
          ) : (
            <span className="text-sm text-ink-muted">{game.grade ? "Nothing stood out to fix" : "Not marked yet"}</span>
          )}
        </p>
      </div>
      <LobbyPeek matchId={game.matchId} />
    </article>
  );
}

/**
 * The coaching grade, the card's lead: the marker letter in its own colour (components/paper/grades) over its word,
 * on a small ruled tile, as on the test results. S keeps its gold star sticker.
 */
function GradeBadge({ game }: { game: GameRow }) {
  if (!game.grade) {
    return (
      <span className="flex w-[4.75rem] shrink-0 flex-col items-center justify-center gap-1 self-stretch rounded-control border-2 border-dashed border-line-strong px-1 py-1.5 text-center text-micro leading-tight font-bold text-ink-muted">
        No grade
      </span>
    );
  }
  const { letter } = game.grade;
  return (
    <span
      aria-hidden="true"
      className="ruled relative flex w-[4.75rem] shrink-0 -rotate-2 flex-col items-center rounded-control bg-paper px-1 pt-1.5 pb-1.5 text-center ring-1 ring-line transition-transform duration-base ease-snap group-hover/card:rotate-0"
    >
      {/* The grade's own soft wash behind the letter (the grade scale, never a level colour). */}
      <span aria-hidden="true" className={`pointer-events-none absolute inset-0 rounded-[inherit] bg-radial-[at_50%_35%] to-transparent to-75% ${LETTER_WASH[letter]}`} />
      <span className={`relative font-marker text-5xl leading-none ${LETTER_INK[letter]}`}>{letter}</span>
      <span className="relative mt-0.5 text-micro leading-tight font-bold whitespace-nowrap text-ink">{LETTER_LABELS[letter]}</span>
      {letter === "S" && (
        <span className="absolute -top-2 -right-2 grid rotate-12 place-items-center">
          <StarIcon size={21} className="col-start-1 row-start-1 text-sunken" />
          <StarIcon size={16} className={`col-start-1 row-start-1 ${S_STAR_INK}`} />
        </span>
      )}
    </span>
  );
}

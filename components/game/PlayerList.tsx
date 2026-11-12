import Image from "next/image";
import type { ReactNode } from "react";
import { ordinal } from "@/lib/format";
import type { DemoPlayer } from "@/lib/sets/demo-screen";
import { SwordsIcon } from "./icons";

/**
 * A row of the list. `place` (optional) marks a knocked-out player: the row
 * greys out and shows their finishing place instead of health. `hit`
 * (optional) shows the health just lost beside the health box. Lessons can
 * pass `mark` to draw their own note in that spot instead (it is not greyed
 * with the row) and `shown` to draw the health number themselves (a number
 * that ticks down, say).
 */
export type PlayerRow = DemoPlayer & { place?: number | null; hit?: number; mark?: ReactNode; shown?: ReactNode };

/** A tag pointing left, for your own health. */
const ARROW = "polygon(0.6rem 0, 100% 0, 100% 100%, 0.6rem 100%, 0 50%)";

/**
 * The player list down the right edge of the game screen, highest health
 * first. Each row, right-aligned: a dark name tag, a small box with the
 * health, then a round tactician picture in a red ring with the player's
 * level in a little badge. Your own row is bigger, with a gold ring and the
 * health in an arrow-shaped tag. Crossed swords under a health box mark the
 * player you fight next. Pictures are generic tacticians chosen by data; the
 * names are made up ("You", "Player 2" ...). Knocked-out players (with a
 * `place`) sink to the bottom, best place first.
 */
export function PlayerList({ players }: { players: PlayerRow[] }) {
  const sorted = [...players].sort((a, b) => {
    const outA = a.place != null && a.health <= 0;
    const outB = b.place != null && b.health <= 0;
    if (outA !== outB) return outA ? 1 : -1;
    return outA ? a.place! - b.place! : b.health - a.health;
  });
  return (
    <ol className="m-0 flex list-none flex-col items-end gap-2 p-0">
      {sorted.map((player) => {
        const out = player.place != null && player.health <= 0;
        const value = player.place != null ? ordinal(player.place) : player.health;
        const spoken = player.place != null ? (out ? " place, knocked out" : " place, last one standing") : " health";
        return (
        <li key={player.name} data-player={player.name} className="flex items-center justify-end gap-1">
          {player.mark ?? (player.hit ? (
            <span key={`${player.health}-${player.hit}`} className="animate-pop text-xs font-bold text-game-ring tabular">
              −{player.hit}
              <span className="sr-only"> health lost</span>
            </span>
          ) : null)}
          <span className={`flex items-center justify-end gap-1 transition-opacity duration-300 ${out ? "opacity-55" : ""}`}>
          {player.you ? (
            <span
              style={{ clipPath: ARROW }}
              className={`py-1 pr-2 pl-4 font-display text-lg leading-none tabular ${
                player.place === 1 ? "bg-game-trim text-game-deep" : "game-panel text-ink"
              }`}
            >
              {player.place == null && player.shown != null ? player.shown : value}
              <span className="sr-only">{spoken}, you</span>
            </span>
          ) : (
            <>
              <span className={`max-w-24 truncate rounded-l-full bg-gradient-to-r from-transparent to-game-navy py-0.5 pr-2 pl-3 text-xs font-bold text-ink ${out ? "line-through" : ""}`}>
                {player.name}
              </span>
              <span className="relative">
                <span
                  className={`flex h-5 min-w-7 items-center justify-center rounded-game-sm px-1 text-xs font-bold tabular ring-1 ${
                    player.place === 1 ? "bg-game-trim text-game-deep ring-game-trim" : "game-well text-ink shadow-game-well ring-ink/10"
                  }`}
                >
                  {player.place == null && player.shown != null ? player.shown : value}
                  <span className="sr-only">{spoken}</span>
                </span>
                {player.next && (
                  <span className="absolute inset-x-0 -bottom-3.5 flex justify-center text-ink-muted">
                    <SwordsIcon size={11} />
                    <span className="sr-only">, you fight them next</span>
                  </span>
                )}
              </span>
            </>
          )}
          <span className={`relative shrink-0 ${player.you ? "size-12" : "size-9"}`}>
            <span
              className={`block size-full overflow-hidden rounded-full bg-game-slate shadow-game-lift ring-2 ${
                out ? "ring-game-slate" : player.you ? "ring-game-trim" : "ring-game-ring"
              }`}
            >
              {player.picture && (
                <Image src={player.picture} alt="" width={96} height={96} className={`size-full object-cover ${out ? "grayscale" : ""}`} />
              )}
            </span>
            <span className="absolute -right-1 -bottom-1 flex size-4.5 items-center justify-center rounded-full game-button text-xs leading-none font-bold text-ink ring-1 ring-game-trim/60 tabular">
              {player.level}
              <span className="sr-only">, level {player.level}</span>
            </span>
          </span>
          </span>
        </li>
        );
      })}
    </ol>
  );
}

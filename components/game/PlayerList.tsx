import type { ReactNode } from "react";
import { ordinal } from "@/lib/format";
import type { DemoPlayer } from "@/lib/sets/demo-screen";
import { SwordsIcon } from "./icons";
import { TacticianPicture } from "./TacticianPicture";

/**
 * A row of the list. `place` (optional) marks a knocked-out player: the row
 * greys out and shows their finishing place instead of health. `hit`
 * (optional) shows the health just lost beside the health box. Lessons can
 * pass `mark` to draw their own note in that spot instead (it is not greyed
 * with the row) and `shown` to draw the health number themselves (a number
 * that ticks down, say).
 */
export type PlayerRow = DemoPlayer & { place?: number | null; hit?: number; mark?: ReactNode; shown?: ReactNode };

/**
 * The player list down the right edge of the game screen, highest health
 * first. Each row, right-aligned: a dark name tag, a small box with the
 * health, then a round tactician picture in a red ring with the player's
 * level in a little badge. Your own row is bigger, with a gold ring and the
 * health in an arrow-shaped tag. Crossed swords under a health box mark the
 * player you fight next. Pictures are generic tacticians chosen by data; the
 * names are made up ("You", "Player 2" ...). Knocked-out players (with a
 * `place`) sink to the bottom, best place first. In the game screen
 * picture's one-column layout (narrower than 64rem) the list is one row
 * across the top: each player's picture with the health under it, no name
 * tags, yours still the bigger one with the gold ring.
 */
export function PlayerList({ players }: { players: PlayerRow[] }) {
  const sorted = [...players].sort((a, b) => {
    const outA = a.place != null && a.health <= 0;
    const outB = b.place != null && b.health <= 0;
    if (outA !== outB) return outA ? 1 : -1;
    return outA ? a.place! - b.place! : b.health - a.health;
  });
  return (
    <ol className="m-0 flex list-none flex-col items-end gap-2 p-0 @max-5xl/screen:flex-row @max-5xl/screen:items-start @max-5xl/screen:justify-between @max-5xl/screen:gap-0.5 @max-5xl/screen:pb-3">
      {sorted.map((player) => {
        const out = player.place != null && player.health <= 0;
        const value = player.place != null ? ordinal(player.place) : player.health;
        const spoken = player.place != null ? (out ? " place, knocked out" : " place, last one standing") : " health";
        return (
        <li key={player.name} data-player={player.name} className="flex items-center justify-end gap-1 @max-5xl/screen:flex-col">
          {player.mark ?? (player.hit ? (
            <span key={`${player.health}-${player.hit}`} className="animate-pop text-xs font-bold text-game-ring tabular">
              −{player.hit}
              <span className="sr-only"> health lost</span>
            </span>
          ) : null)}
          <span
            className={`flex items-center justify-end gap-1 transition-opacity duration-slow @max-5xl/screen:flex-col-reverse ${out ? "opacity-55" : ""}`}
          >
          {player.you ? (
            // A tag pointing left; in the row, a plain box under the picture.
            <span
              className={`[clip-path:polygon(0.6rem_0,100%_0,100%_100%,0.6rem_100%,0_50%)] py-1 pr-2 pl-4 font-display text-lg leading-none tabular @max-5xl/screen:rounded-game-sm @max-5xl/screen:px-1.5 @max-5xl/screen:py-0.5 @max-5xl/screen:text-sm @max-5xl/screen:[clip-path:none] ${
                player.place === 1 ? "bg-game-trim text-game-deep" : "game-panel text-ink"
              }`}
            >
              {player.place == null && player.shown != null ? player.shown : value}
              <span className="sr-only">{spoken}, you</span>
            </span>
          ) : (
            <>
              <span
                className={`max-w-24 truncate rounded-l-full bg-gradient-to-r from-transparent to-game-navy py-0.5 pr-2 pl-3 text-xs font-bold text-ink @max-5xl/screen:hidden ${out ? "line-through" : ""}`}
              >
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
          <span className={`relative shrink-0 ${player.you ? "size-12 @max-5xl/screen:size-10" : "size-9 @max-5xl/screen:size-8"}`}>
            <span
              className={`relative block size-full overflow-hidden rounded-full bg-game-slate shadow-game-lift ring-2 ${
                out ? "ring-game-slate" : player.you ? "ring-game-trim" : "ring-game-ring"
              }`}
            >
              <TacticianPicture src={player.picture} sizes={player.you ? "48px" : "36px"} grey={out} />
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

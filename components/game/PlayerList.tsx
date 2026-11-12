import Image from "next/image";
import type { DemoPlayer } from "@/lib/sets/demo-screen";
import { SwordsIcon } from "./icons";

/** A tag pointing left, for your own health. */
const ARROW = "polygon(0.6rem 0, 100% 0, 100% 100%, 0.6rem 100%, 0 50%)";

/**
 * The player list down the right edge of the game screen, highest health
 * first. Each row, right-aligned: a dark name tag, a small box with the
 * health, then a round tactician picture in a red ring with the player's
 * level in a little badge. Your own row is bigger, with a gold ring and the
 * health in an arrow-shaped tag. Crossed swords under a health box mark the
 * player you fight next. Pictures are generic tacticians chosen by data; the
 * names are made up ("You", "Player 2" ...).
 */
export function PlayerList({ players }: { players: DemoPlayer[] }) {
  const sorted = [...players].sort((a, b) => b.health - a.health);
  return (
    <ol className="m-0 flex list-none flex-col items-end gap-2 p-0">
      {sorted.map((player) => (
        <li key={player.name} className="flex items-center justify-end gap-1">
          {player.you ? (
            <span
              style={{ clipPath: ARROW }}
              className="bg-game-deep py-1 pr-2 pl-4 font-display text-lg leading-none text-ink tabular"
            >
              {player.health}
              <span className="sr-only"> health, you</span>
            </span>
          ) : (
            <>
              <span className="max-w-24 truncate rounded-l-full bg-game-navy/75 py-0.5 pr-2 pl-3 text-xs font-bold text-ink">
                {player.name}
              </span>
              <span className="relative">
                <span className="flex h-5 min-w-7 items-center justify-center rounded-sm bg-game-deep px-1 text-xs font-bold text-ink tabular">
                  {player.health}
                  <span className="sr-only"> health</span>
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
              className={`block size-full overflow-hidden rounded-full bg-game-slate ring-2 ${
                player.you ? "ring-game-trim" : "ring-game-ring"
              }`}
            >
              {player.picture && (
                <Image src={player.picture} alt="" width={96} height={96} className="size-full object-cover" />
              )}
            </span>
            <span className="absolute -right-1 -bottom-1 flex size-4.5 items-center justify-center rounded-full bg-game-deep text-xs leading-none font-bold text-ink ring-1 ring-game-trim/60 tabular">
              {player.level}
              <span className="sr-only">, level {player.level}</span>
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

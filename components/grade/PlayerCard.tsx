import Image from "next/image";
import { Sheet } from "@/components/paper/Sheet";
import type { PlayerCardData } from "@/lib/player/card";

const LABEL = "text-xs font-bold tracking-[0.12em] text-card-muted uppercase";

/**
 * The student card beside the report card: the player's tactician from their
 * most recent game (or the first letter of their name when there is no
 * picture), their Riot ID, the date of their last game and how many games
 * carry a coaching grade. Printed form on paper: crisp labels, the title and
 * name in handwriting.
 */
export function PlayerCard({
  gameName,
  tagLine,
  card,
}: {
  gameName: string;
  tagLine: string;
  card: PlayerCardData;
}) {
  const initial = (gameName.trim()[0] ?? "?").toUpperCase();
  const lastGame = card.lastPlayedAt
    ? card.lastPlayedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : "No games yet";
  return (
    <Sheet aria-labelledby="student-card-heading">
      <div className="p-5">
        <h2 id="student-card-heading" className="font-hand text-3xl leading-none font-normal tracking-wide text-card-ink uppercase">
          Student card
        </h2>
        <div className="mt-4 flex items-start gap-4 lg:flex-col">
          <figure className="m-0 shrink-0">
            <div className="flex size-28 items-center justify-center overflow-hidden border-2 border-card-ink bg-card-rule/60 lg:size-36">
              {card.companion ? (
                <Image
                  src={card.companion.imageUrl}
                  alt={`Tactician: ${card.companion.name}`}
                  width={144}
                  height={144}
                  className="size-full object-cover"
                />
              ) : (
                <span aria-hidden="true" className="font-hand text-7xl leading-none text-card-ink">
                  {initial}
                </span>
              )}
            </div>
            <figcaption className="mt-1.5 max-w-36 text-xs leading-snug text-card-muted">
              {card.companion ? card.companion.name : "No tactician picture yet"}
            </figcaption>
          </figure>
          <dl className="m-0 min-w-0 space-y-3">
            <div>
              <dt className={LABEL}>Name</dt>
              <dd className="m-0 font-hand text-2xl leading-tight break-words text-card-ink">
                {gameName}
                <span className="font-sans text-sm text-card-muted"> #{tagLine}</span>
              </dd>
            </div>
            <div>
              <dt className={LABEL}>Last game</dt>
              <dd className="m-0 text-base text-card-ink">{lastGame}</dd>
            </div>
            <div>
              <dt className={LABEL}>Games graded</dt>
              <dd className="m-0 text-base text-card-ink tabular">{card.gamesGraded}</dd>
            </div>
          </dl>
        </div>
      </div>
    </Sheet>
  );
}

import { TacticianPicture } from "@/components/game/TacticianPicture";
import { Sheet } from "@/components/paper/Sheet";
import { SHEET_LABEL as LABEL } from "@/components/paper/SubjectSheet";
import type { PlayerCardData } from "@/lib/player/card";

/**
 * The student card beside the report card: the player's tactician from their
 * most recent game (or the first letter of their name when there is no
 * picture; one that fails to load shows the tactician glyph), their Riot ID,
 * the date of their last game and how many games carry a coaching grade. The same school sheet as the report card: a small
 * printed form in the site's own type.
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
      <div className="p-5 sm:p-6">
        <h2 id="student-card-heading" className="text-2xl">
          Student card
        </h2>
        <div className="mt-4 flex items-start gap-4 lg:flex-col">
          <figure className="m-0 shrink-0">
            <div className="relative flex size-28 items-center justify-center overflow-hidden rounded-control bg-sunken ring-1 ring-ink/20 lg:size-36">
              {card.companion ? (
                // The caption below names the tactician; a picture that fails to load shows the tactician glyph.
                <TacticianPicture src={card.companion.imageUrl} sizes="144px" />
              ) : (
                <span aria-hidden="true" className="font-display text-6xl leading-none text-accent">
                  {initial}
                </span>
              )}
            </div>
            <figcaption className="mt-1.5 max-w-36 text-xs leading-snug text-ink-muted">
              {card.companion ? card.companion.name : "No tactician picture yet"}
            </figcaption>
          </figure>
          <dl className="m-0 min-w-0 space-y-3">
            <div>
              <dt className={LABEL}>Name</dt>
              <dd className="m-0 text-lg leading-tight font-extrabold break-words text-ink">
                {gameName}
                <span className="text-sm font-normal text-ink-muted"> #{tagLine}</span>
              </dd>
            </div>
            <div>
              <dt className={LABEL}>Last game</dt>
              <dd className="m-0 text-base text-ink">{lastGame}</dd>
            </div>
            <div>
              <dt className={LABEL}>Games graded</dt>
              <dd className="m-0 text-base text-ink tabular">{card.gamesGraded}</dd>
            </div>
          </dl>
        </div>
      </div>
    </Sheet>
  );
}

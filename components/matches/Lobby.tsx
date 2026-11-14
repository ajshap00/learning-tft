import { TacticianPicture } from "@/components/game/TacticianPicture";
import { Fragment, Suspense } from "react";
import { AugmentCard, AugmentIcon } from "@/components/game/AugmentCard";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { StarMark } from "@/components/game/StarMark";
import { ordinal } from "@/lib/format";
import type { LobbyNames, LobbyPlayer, LobbyRanks, LobbyUnit, LobbyView } from "@/lib/matches/lobby";
import { LobbyTraits } from "./LobbyTraits";
import { RankBadge } from "./RankBadge";

/** Places that count as the good half of the lobby. */
const TOP_HALF = 4;

/**
 * One grid for every row, so place, name, traits and the first unit start at
 * the same x in all eight: in a narrow box (phones, or beside the test paper)
 * the place sits beside the name and the traits and units run full width
 * under them; once the list is at least 48rem wide (a container query, so it
 * follows the column it sits in) the name gets its own column and traits and
 * units share the right-hand one.
 */
const ROW_GRID =
  "grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-3 @3xl:grid-cols-[3.25rem_14rem_minmax(0,1fr)] @3xl:items-start @3xl:gap-x-5";

/**
 * The whole lobby of one game: every player in finishing order, one row each:
 * place, tactician, name with one quiet line of facts (level, round they went
 * out, gold left), the traits they had on and their final units with items.
 * The viewer's row is outlined in yellow and labelled "You"; it is the only
 * place the player's own final team appears on the page. Only the game's own
 * finishing order is shown: no grade or score for anyone here. Units are
 * pictures of the game (portraits in cost colours, stars, item icons); the
 * rows around them are the site's own look. Riot's record has no positions,
 * so the units are a list, not a board. Other players start as "Player N";
 * `names` (their current names, looked up from Riot when the page opens)
 * streams each name in without holding up the page, and `ranks` (each
 * player's rank now, from Riot or stored for an hour) streams in the same way.
 */
export function Lobby({
  lobby,
  names,
  ranks,
}: {
  lobby: LobbyView;
  names?: Promise<LobbyNames>;
  ranks?: Promise<LobbyRanks>;
}) {
  return (
    <ol className="@container m-0 mt-6 list-none space-y-2 p-0" aria-label="Players in finishing order">
      {lobby.players.map((player, i) => (
        <li
          key={`${player.placement}-${i}`}
          className="animate-rise"
          style={{ animationDelay: `${Math.min(i, 7) * 40}ms` }}
        >
          {i > 0 && player.placement > TOP_HALF && lobby.players[i - 1].placement <= TOP_HALF && (
            <p aria-hidden="true" className="m-0 flex items-center gap-3 pt-2 pb-4 text-xs text-ink-muted">
              <span className="h-px flex-1 bg-line" />
              Top 4 above
              <span className="h-px flex-1 bg-line" />
            </p>
          )}
          <PlayerRow player={player} lobby={lobby} names={names} ranks={ranks} />
        </li>
      ))}
    </ol>
  );
}

function PlayerRow({
  player,
  lobby,
  names,
  ranks,
}: {
  player: LobbyPlayer;
  lobby: LobbyView;
  names?: Promise<LobbyNames>;
  ranks?: Promise<LobbyRanks>;
}) {
  const topHalf = player.placement <= TOP_HALF;
  const headingId = `lobby-player-${player.placement}`;
  return (
    <article
      aria-labelledby={headingId}
      className={`${ROW_GRID} rounded-card bg-surface px-3 py-3 shadow-card sm:px-4 ${player.isYou ? "ring-2 ring-accent" : ""}`}
    >
      <span
        aria-hidden="true"
        className={`font-display text-2xl leading-none tabular @3xl:pt-2 ${topHalf ? "text-correct" : "text-ink-muted"}`}
      >
        {ordinal(player.placement)}
      </span>

      <div className="flex min-w-0 items-center gap-3">
        <Tactician player={player} />
        <div className="min-w-0">
          <h3 id={headingId} className="flex min-w-0 items-center gap-2 text-lg leading-tight">
            <span className="sr-only">
              {ordinal(player.placement)} place{topHalf ? ", top 4" : ""}:{" "}
            </span>
            <span className="min-w-0 truncate">
              {names && !player.isYou ? (
                <Suspense fallback={player.name}>
                  <LookedUpName names={names} placement={player.placement} fallback={player.name} />
                </Suspense>
              ) : (
                player.name
              )}
            </span>
            {player.isYou && (
              <span className="shrink-0 rounded-full bg-accent px-2 py-px text-xs font-extrabold text-on-accent">You</span>
            )}
          </h3>
          {ranks && (
            <Suspense fallback={null}>
              <LookedUpRank ranks={ranks} placement={player.placement} />
            </Suspense>
          )}
          <Facts player={player} lobby={lobby} />
        </div>
      </div>

      <div className="col-span-2 min-w-0 space-y-2.5 @3xl:col-span-1">
        {player.traits.length > 0 && <LobbyTraits traits={player.traits} placement={player.placement} />}
        {player.augments.length > 0 && (
          <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
            <span>Augments:</span>
            {player.augments.map((augment, k) => (
              <AugmentCard key={`${augment.id}-${k}`} augment={augment} className="inline-flex items-center gap-1.5 rounded-full">
                <AugmentIcon augment={augment} size={20} />
                <span className="text-ink">{augment.name}</span>
              </AugmentCard>
            ))}
          </p>
        )}
        {player.units.length > 0 ? (
          <ul aria-label={`Units, ${player.units.length}`} className="m-0 flex list-none flex-wrap gap-x-1.5 gap-y-3.5 p-0 pt-1">
            {player.units.map((unit, j) => (
              <UnitTile key={`${unit.unit.id}-${j}`} unit={unit} />
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-ink-muted">No units on the board at the end.</p>
        )}
      </div>
    </article>
  );
}

/** A player's current name once the lookup is done, or the "Player N" it started with. */
async function LookedUpName({ names, placement, fallback }: { names: Promise<LobbyNames>; placement: number; fallback: string }) {
  return (await names)[placement] ?? fallback;
}

/** The player's rank now, once the lookup is done (nothing while it runs or when it failed). */
async function LookedUpRank({ ranks, placement }: { ranks: Promise<LobbyRanks>; placement: number }) {
  const standing = (await ranks)[placement];
  return standing ? <RankBadge standing={standing} className="mt-1" /> : null;
}

function Tactician({ player }: { player: LobbyPlayer }) {
  return (
    <span aria-hidden="true" className="relative size-10 shrink-0 overflow-hidden rounded-full bg-sunken">
      {player.tactician ? (
        <TacticianPicture src={player.tactician.imageUrl} sizes="40px" />
      ) : (
        <span className="flex size-full items-center justify-center font-display text-sm text-ink-muted">
          {player.placement}
        </span>
      )}
    </span>
  );
}

/** One quiet line: level, the round they went out, gold left, plus numbers Riot actually reports for this lobby. */
function Facts({ player, lobby }: { player: LobbyPlayer; lobby: LobbyView }) {
  const facts = [`Level ${player.level}`];
  if (player.lastStage) facts.push(`${player.placement === 1 ? "ended" : "out at"} ${player.lastStage}`);
  if (player.goldLeft !== null) facts.push(`${player.goldLeft} gold left`);
  if (lobby.reports.damage) facts.push(`${player.damageToPlayers} damage`);
  if (lobby.reports.knockouts) facts.push(`${player.playersEliminated} knocked out`);
  return (
    <p className="m-0 mt-0.5 text-sm leading-snug tabular text-ink-muted">
      {facts.map((fact, i) => (
        <Fragment key={fact}>
          <span className="whitespace-nowrap">
            {fact}
            {i < facts.length - 1 && " ·"}
          </span>{" "}
        </Fragment>
      ))}
    </p>
  );
}

/**
 * One unit in a fixed-width cell, so every row lines up whatever the units
 * hold: a 48px portrait in its cost colour, a star mark on its top edge (a
 * quiet silver one for 2 stars, a bright gold one for 3: this is a record
 * of what happened, and 2-stars tell boards apart), and a three-slot item
 * strip under it whose empty slots keep their width. The portrait opens the
 * unit's card (which lists its items) on hover, keyboard focus or a tap; each
 * item opens its own card on hover or a tap (not a Tab stop: the portrait is
 * spoken as the whole unit, items included).
 */
function UnitTile({ unit: { unit, stars, items } }: { unit: LobbyUnit }) {
  const known = unit.cost > 0;
  const pictured = Boolean(unit.portraitUrl || unit.splashUrl);
  const holding = items.length > 0 ? `, holding ${items.map((i) => i.name).join(", ")}` : "";
  const label = `${unit.name}${known ? `, ${unit.cost}-cost` : ""}, ${stars}-star${holding}`;
  return (
    <li className="flex w-13 flex-col items-center">
      <span className="relative block">
        {pictured ? (
          <UnitPortrait unit={unit} items={items} label={label} card={known} sizes="48px" quality={75} edge={known} className="size-12 rounded-md" />
        ) : (
          <span role="img" aria-label={label} className="flex size-12 items-center justify-center rounded-md bg-sunken p-0.5 text-center text-xs leading-tight font-bold text-ink ring-1 ring-line-strong">
            <span aria-hidden="true" className="line-clamp-3 break-words">{unit.name}</span>
          </span>
        )}
        {stars >= 2 && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-1.5 flex justify-center" style={{ fontSize: stars >= 3 ? 13 : 11 }}>
            <StarMark stars={stars} quiet />
          </span>
        )}
      </span>
      <ul
        aria-label={items.length > 0 ? `Items on ${unit.name}` : undefined}
        aria-hidden={items.length === 0 || undefined}
        className="m-0 mt-1 grid list-none grid-cols-[repeat(3,1rem)] gap-0.5 p-0"
      >
        {items.slice(0, 3).map((item, k) => (
          <li key={`${item.id}-${k}`} className="flex">
            <ItemIcon item={item} size={16} className="rounded-game-sm ring-1 ring-game-deep" />
          </li>
        ))}
      </ul>
    </li>
  );
}

import Image from "next/image";
import { Fragment, Suspense } from "react";
import { HoverCard } from "@/components/game/HoverCard";
import { UnitInfo } from "@/components/game/InfoCards";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { StarIcon } from "@/components/lesson/icons";
import { ordinal } from "@/lib/format";
import type { LobbyNames, LobbyPlayer, LobbyTrait, LobbyUnit, LobbyView } from "@/lib/matches/lobby";

/** Places that count as the good half of the lobby. */
const TOP_HALF = 4;

/** Trait chips shown per player before "+N more". */
const TRAIT_CAP = 4;

/**
 * One grid for every row, so place, name, traits and the first unit start at
 * the same x in all eight: on phones the place sits beside the name and the
 * traits and units run full width under them; from `lg` the name gets its own
 * column and traits and units share the right-hand one.
 */
const ROW_GRID =
  "grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-3 lg:grid-cols-[3.25rem_14rem_minmax(0,1fr)] lg:items-start lg:gap-x-5";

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
 * streams each name in without holding up the page.
 */
export function Lobby({ lobby, names }: { lobby: LobbyView; names?: Promise<LobbyNames> }) {
  return (
    <ol className="m-0 mt-6 list-none space-y-2 p-0" aria-label="Players in finishing order">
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
          <PlayerRow player={player} lobby={lobby} names={names} />
        </li>
      ))}
    </ol>
  );
}

function PlayerRow({ player, lobby, names }: { player: LobbyPlayer; lobby: LobbyView; names?: Promise<LobbyNames> }) {
  const topHalf = player.placement <= TOP_HALF;
  const headingId = `lobby-player-${player.placement}`;
  const shownTraits = player.traits.slice(0, TRAIT_CAP);
  const moreTraits = player.traits.length - shownTraits.length;
  return (
    <article
      aria-labelledby={headingId}
      className={`${ROW_GRID} rounded-card bg-surface px-3 py-3 shadow-card sm:px-4 ${player.isYou ? "ring-2 ring-accent" : ""}`}
    >
      <span
        aria-hidden="true"
        className={`font-display text-2xl leading-none tabular lg:pt-2 ${topHalf ? "text-correct" : "text-ink-muted"}`}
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
          <Facts player={player} lobby={lobby} />
        </div>
      </div>

      <div className="col-span-2 min-w-0 space-y-2.5 lg:col-span-1">
        {shownTraits.length > 0 && (
          <ul aria-label="Traits switched on" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {shownTraits.map((trait) => (
              <TraitChip key={trait.id} trait={trait} />
            ))}
            {moreTraits > 0 && (
              <li className="inline-flex items-center rounded-full px-2 py-1 text-sm text-ink-muted">
                +{moreTraits} more
                <span className="sr-only">
                  : {player.traits.slice(TRAIT_CAP).map((t) => `${t.name} ${t.numUnits}`).join(", ")}
                </span>
              </li>
            )}
          </ul>
        )}
        {player.augments.length > 0 && (
          <p className="m-0 text-sm text-ink-muted">Augments: {player.augments.join(", ")}</p>
        )}
        {player.units.length > 0 ? (
          <ul aria-label={`Units, ${player.units.length}`} className="m-0 flex list-none flex-wrap gap-x-1.5 gap-y-2 p-0">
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

function Tactician({ player }: { player: LobbyPlayer }) {
  return (
    <span aria-hidden="true" className="relative size-10 shrink-0 overflow-hidden rounded-full bg-sunken">
      {player.tactician ? (
        <Image src={player.tactician.imageUrl} alt="" fill sizes="80px" className="object-cover" />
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
  facts.push(`${player.goldLeft} gold left`);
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

/** A trait the player had on, in the Boards page's chip style: unit count, icon, name. */
function TraitChip({ trait }: { trait: LobbyTrait }) {
  return (
    <li className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-sunken py-0.5 pr-2.5 pl-0.5 text-sm text-ink ring-1 ring-line-strong sm:py-1 sm:pr-3 sm:pl-1">
      <span className="sr-only">
        {trait.name}, {trait.numUnits} {trait.numUnits === 1 ? "unit" : "units"}, step {trait.step} of {trait.steps}
      </span>
      <span
        aria-hidden="true"
        className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent sm:size-6 text-xs font-bold tabular text-on-accent"
      >
        {trait.numUnits}
      </span>
      {trait.iconUrl && <Image src={trait.iconUrl} alt="" width={16} height={16} aria-hidden="true" />}
      <span aria-hidden="true" className="truncate font-bold">
        {trait.name}
      </span>
    </li>
  );
}

/**
 * One unit: a 48px portrait in its cost colour with up to three 16px item
 * icons under it, always in the same column width so rows line up. Stars sit
 * inside the portrait's bottom edge: 3-stars get the bright yellow marker the
 * rest of the site uses; 2-stars a small, dim one (this is a record of what
 * happened, and 2-stars tell boards apart). Screen readers hear every level.
 */
function UnitTile({ unit: { unit, stars, items } }: { unit: LobbyUnit }) {
  const known = unit.cost > 0;
  const pictured = Boolean(unit.portraitUrl || unit.splashUrl);
  const label = `${unit.name}${known ? `, ${unit.cost}-cost` : ""}, ${stars}-star`;
  const face = (
    <>
      {pictured ? (
        <UnitPortrait unit={unit} sizes="96px" edge={known} className="size-12 rounded-md" />
      ) : (
        <span className="flex size-12 items-center justify-center rounded-md bg-sunken p-0.5 text-center text-xs leading-tight font-bold text-ink ring-1 ring-line-strong">
          <span className="line-clamp-3 break-words">{unit.name}</span>
        </span>
      )}
      {stars >= 2 && (
        <span className="absolute inset-x-0 bottom-0.5 flex justify-center">
          <span
            className={`flex items-center rounded-full px-0.5 ${
              stars >= 3 ? "bg-paper/90 py-px text-accent" : "bg-paper/70 text-ink/70"
            }`}
          >
            {Array.from({ length: Math.min(stars, 4) }, (_, s) => (
              <StarIcon key={s} size={stars >= 3 ? 10 : 7} />
            ))}
          </span>
        </span>
      )}
    </>
  );
  return (
    <li className="flex w-13 flex-col items-center gap-1">
      {known ? (
        <HoverCard card={<UnitInfo unit={unit} />} focusable label={label} className="relative rounded-md">
          {face}
        </HoverCard>
      ) : (
        <span role="group" aria-label={label} className="relative">
          {face}
        </span>
      )}
      <ul aria-label={items.length > 0 ? `Items on ${unit.name}` : undefined} aria-hidden={items.length === 0 || undefined} className="m-0 flex h-4 list-none justify-center gap-0.5 p-0">
        {items.map((item, k) => (
          <li key={`${item.id}-${k}`} className="flex">
            <ItemIcon item={item} size={16} focusable />
          </li>
        ))}
      </ul>
    </li>
  );
}

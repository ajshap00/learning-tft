import type { CurrentName } from "@/lib/riot/accountNames";
import type { RankedStanding } from "@/lib/riot/league";
import { companionPicture, type CompanionPicture, type CompanionsFile } from "@/lib/player/companion";
import { lastRoundToStage } from "@/lib/riot/stage";
import { toItemView, toUnitView, unknownItem, unknownUnit, type ItemView, type UnitView } from "@/lib/sets/catalog";
import { tidyName, type SetAugment, type SetLookup } from "@/lib/sets/lookup";
import { tierFromRiotStyle, type ActiveTier, type TraitTier } from "@/lib/sets/tiers";

/**
 * The whole lobby of one stored game: every player's result in finishing
 * order, read from the raw Riot match (Match.raw). Pure: the caller passes the
 * set lookup and the companions file, so tests can use the real files or none.
 *
 * Only what Riot's match record already holds is shown: place, level, last
 * round, gold left, final units with items, active traits and the tactician.
 * Nothing is compared or scored beyond the game's own finishing order. Stored
 * matches carry no names for the other players, so they start as "Player N" by
 * place; their CURRENT names are looked up when the game is opened
 * (`lobbySeats`, `displayNames`, `withNames`) and never stored. PUUIDs are only
 * used on the server to find the viewer and to look names up; they never reach
 * a view.
 */

export type LobbyUnit = {
  unit: UnitView;
  stars: number;
  items: ItemView[];
};

export type LobbyTrait = {
  id: string;
  name: string;
  iconUrl: string | null;
  numUnits: number;
  /** Which step of the trait was reached (1 = first) and how many steps it has. */
  step: number;
  steps: number;
  /** The badge colour Riot reports for it (its `style`). */
  tier: TraitTier;
  /** The trait's breakpoints and their colours from the set files, when known. */
  breakpoints: number[];
  tiers?: ActiveTier[];
  /** Switched on (Riot's `tier_current` above 0). */
  active: boolean;
  /** Units the next step needs, from the set files, or null (last step reached, or unknown). */
  nextAt: number | null;
};

/** An augment the player took, resolved in the set files (left out when it does not resolve). */
export type LobbyAugment = SetAugment;

export type LobbyPlayer = {
  placement: number;
  /** Game name without the tag, or "Player N" when the record has no name. */
  name: string;
  /** The signed-in player's own row. */
  isYou: boolean;
  tactician: CompanionPicture | null;
  level: number;
  /** Stage-round the player went out at (or the game ended at, for 1st), like "5-3", or null when unknown. */
  lastStage: string | null;
  /** Null when the record has no gold number (never shown as 0). */
  goldLeft: number | null;
  damageToPlayers: number;
  playersEliminated: number;
  /**
   * Every trait the player's record lists: switched-on ones first in the
   * game's order (brightest tier, then more units), then those with units
   * but not switched on, most units first.
   */
  traits: LobbyTrait[];
  /** Final units: three-item units first, then by cost and stars, highest first. */
  units: LobbyUnit[];
  /** Augments the set files know (left out when they do not), in the order taken. */
  augments: LobbyAugment[];
};

export type LobbyView = {
  setNumber: number;
  /** False when this set's files are not downloaded: names come from the raw IDs, no pictures. */
  setKnown: boolean;
  players: LobbyPlayer[];
  /**
   * Whether anyone in the lobby has a non-zero number for these. Riot currently
   * sends 0 for every player (docs/riot-api-reference.md), so screens hide them.
   */
  reports: { damage: boolean; knockouts: boolean };
  /** Unit, item and trait IDs the catalogue did not know, each once. */
  unresolved: string[];
};

/** Items a unit holds when it looks like the team's carry. */
const FULL_ITEMS = 3;

/** Word pieces in Riot IDs that are not part of the name. */
const ID_NOISE = /^(tft\d*|set\d+|da|item|items|component|augment|base|\d+)$/i;

/**
 * A readable name from a Riot ID the catalogue does not know:
 * "TFT9_MissFortune" → "Miss Fortune", "DA_Component_RecurveBow" → "Recurve Bow",
 * "DA_18_EmblemMadeUp" → "Made Up Emblem". Falls back to the ID itself.
 */
export function nameFromId(id: string): string {
  const words = id
    .split(/[_\s]+/)
    .filter((part) => part && !ID_NOISE.test(part))
    .map((part) => part.replace(/\d+$/, "").replace(/^\d+/, ""))
    .filter(Boolean)
    .join(" ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/^Emblem (.+)$/, "$1 Emblem")
    .trim();
  return words ? tidyName(words) : id;
}

type RawUnit = { character_id?: unknown; tier?: unknown; itemNames?: unknown; items?: unknown };
type RawTrait = { name?: unknown; num_units?: unknown; tier_current?: unknown; tier_total?: unknown; style?: unknown };
type RawParticipant = {
  puuid?: unknown;
  riotIdGameName?: unknown;
  placement?: unknown;
  level?: unknown;
  last_round?: unknown;
  gold_left?: unknown;
  total_damage_to_players?: unknown;
  players_eliminated?: unknown;
  companion?: { content_ID?: unknown } | null;
  units?: unknown;
  traits?: unknown;
  augments?: unknown;
};

const num = (value: unknown, fallback = 0) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function stageOf(lastRound: number): string | null {
  return Number.isInteger(lastRound) && lastRound >= 1 ? lastRoundToStage(lastRound).label : null;
}

/** Builds the lobby view, or null when the raw match has no participants. */
export function toLobbyView({
  raw,
  setNumber,
  lookup,
  viewerPuuid,
  companions,
}: {
  raw: unknown;
  setNumber: number;
  lookup: SetLookup | null;
  viewerPuuid: string;
  companions: CompanionsFile | null;
}): LobbyView | null {
  const participants = list((raw as { info?: { participants?: unknown } } | null)?.info?.participants).filter(
    (p): p is RawParticipant => typeof p === "object" && p !== null,
  );
  if (participants.length === 0) return null;

  const unresolved = new Set<string>();

  const unitFor = (id: string): UnitView => {
    const info = lookup?.unit(id);
    if (info && lookup) return toUnitView(info, lookup);
    unresolved.add(id);
    return { ...unknownUnit(id), name: nameFromId(id) };
  };
  const itemFor = (id: string): ItemView => {
    const item = lookup?.item(id);
    if (item && lookup) return toItemView(item, lookup);
    unresolved.add(id);
    return { ...unknownItem(id, lookup ? lookup.isComponent(id) : /component/i.test(id)), name: nameFromId(id) };
  };

  const players = participants
    .map((p, index): LobbyPlayer => {
      const placement = num(p.placement, index + 1);
      const gameName = typeof p.riotIdGameName === "string" ? p.riotIdGameName.trim() : "";
      const contentId = typeof p.companion?.content_ID === "string" ? p.companion.content_ID : null;

      const units = list(p.units)
        .filter((u): u is RawUnit => typeof u === "object" && u !== null && typeof (u as RawUnit).character_id === "string")
        .map((u): LobbyUnit => {
          const ids = list(u.itemNames ?? u.items).filter((i): i is string => typeof i === "string" && i.length > 0);
          return { unit: unitFor(u.character_id as string), stars: Math.max(1, num(u.tier, 1)), items: ids.map(itemFor) };
        })
        .sort(byStrength);

      const traits = list(p.traits)
        .filter((t): t is RawTrait => typeof t === "object" && t !== null && typeof (t as RawTrait).name === "string")
        .filter((t) => num(t.num_units) > 0)
        .sort(
          (a, b) =>
            Number(num(b.tier_current) > 0) - Number(num(a.tier_current) > 0) ||
            num(b.style) - num(a.style) ||
            num(b.num_units) - num(a.num_units),
        )
        .map((t): LobbyTrait => {
          const id = t.name as string;
          const info = lookup?.trait(id);
          if (!info?.name) unresolved.add(id);
          return {
            id,
            name: info?.name || nameFromId(id),
            iconUrl: info?.imageUrl ?? null,
            numUnits: num(t.num_units),
            step: num(t.tier_current),
            steps: Math.max(num(t.tier_total), num(t.tier_current)),
            tier: num(t.tier_current) > 0 ? tierFromRiotStyle(num(t.style)) : "inactive",
            breakpoints: info?.breakpoints ?? [],
            ...(info?.tiers ? { tiers: info.tiers } : {}),
            active: num(t.tier_current) > 0,
            nextAt: info?.breakpoints.find((n) => n > num(t.num_units)) ?? null,
          };
        });

      const augments = list(p.augments).flatMap((id): LobbyAugment[] => {
        if (typeof id !== "string" || !lookup) return [];
        const augment = lookup.augment(id);
        if (augment) return [augment];
        // Augments the saved augment list lacks still have a name in the item file.
        const item = lookup.item(id);
        return item?.name ? [{ id, name: item.name, imageUrl: item.imageUrl, tier: null, description: null }] : [];
      });

      return {
        placement,
        name: gameName || `Player ${placement}`,
        isYou: Boolean(viewerPuuid) && p.puuid === viewerPuuid,
        tactician: companionPicture(contentId, companions),
        level: num(p.level),
        lastStage: stageOf(num(p.last_round)),
        goldLeft: typeof p.gold_left === "number" && Number.isFinite(p.gold_left) ? p.gold_left : null,
        damageToPlayers: num(p.total_damage_to_players),
        playersEliminated: num(p.players_eliminated),
        traits,
        units,
        augments,
      };
    })
    .sort((a, b) => a.placement - b.placement);

  return {
    setNumber,
    setKnown: lookup !== null,
    players,
    reports: {
      damage: players.some((p) => p.damageToPlayers > 0),
      knockouts: players.some((p) => p.playersEliminated > 0),
    },
    unresolved: [...unresolved],
  };
}

/** Three-item units first, then higher cost, then more stars, then more items. */
function byStrength(a: LobbyUnit, b: LobbyUnit): number {
  const carry = Number(b.items.length >= FULL_ITEMS) - Number(a.items.length >= FULL_ITEMS);
  return carry || b.unit.cost - a.unit.cost || b.stars - a.stars || b.items.length - a.items.length;
}

/** One player's line in the games list's lobby peek. Plain values, safe to send to the browser. */
export type LobbyPeekPlayer = {
  placement: number;
  name: string;
  isYou: boolean;
  level: number;
  /** Each unit's catalogue view (for its card) plus its stars. */
  units: { unit: UnitView; name: string; cost: number; stars: number; portraitUrl: string | null; splashUrl: string | null }[];
  /** Units on the board beyond the ones listed. */
  more: number;
};

export type LobbyPeek = { setNumber: number; setKnown: boolean; players: LobbyPeekPlayer[] };

/** Units the peek shows per player. */
export const PEEK_UNITS = 4;

/** The small version of the lobby for the games list: names and each player's first few units. */
export function toLobbyPeek(lobby: LobbyView, unitCount = PEEK_UNITS): LobbyPeek {
  return {
    setNumber: lobby.setNumber,
    setKnown: lobby.setKnown,
    players: lobby.players.map((p) => ({
      placement: p.placement,
      name: p.name,
      isYou: p.isYou,
      level: p.level,
      units: p.units.slice(0, unitCount).map(({ unit, stars }) => ({
        unit,
        name: unit.name,
        cost: unit.cost,
        stars,
        portraitUrl: unit.portraitUrl,
        splashUrl: unit.splashUrl,
      })),
      more: Math.max(0, p.units.length - unitCount),
    })),
  };
}

/** Display names for the other players, by place. */
export type LobbyNames = Record<number, string>;

/** Each player's current ranked standing by place; null where it couldn't be looked up. */
export type LobbyRanks = Record<number, RankedStanding | null>;

/** Every player's place and PUUID, the viewer included (for the rank lookup). Server-only: never send this to the browser. */
export function allSeats(raw: unknown): { placement: number; puuid: string }[] {
  return list((raw as { info?: { participants?: unknown } } | null)?.info?.participants).flatMap((p, index) => {
    const { puuid, placement } = (p ?? {}) as RawParticipant;
    if (typeof puuid !== "string" || !puuid) return [];
    return [{ placement: num(placement, index + 1), puuid }];
  });
}

/** The other players' places and PUUIDs, for the name lookup. Server-only: never send this to the browser. */
export function lobbySeats(raw: unknown, viewerPuuid: string): { placement: number; puuid: string }[] {
  return allSeats(raw).filter((seat) => seat.puuid !== viewerPuuid);
}

/** The viewer's own game name in the stored record (kept for the linked player), or null. */
export function ownGameName(raw: unknown, viewerPuuid: string): string | null {
  const own = list((raw as { info?: { participants?: unknown } } | null)?.info?.participants).find(
    (p) => Boolean(viewerPuuid) && (p as RawParticipant | null)?.puuid === viewerPuuid,
  ) as RawParticipant | undefined;
  return typeof own?.riotIdGameName === "string" && own.riotIdGameName.trim() ? own.riotIdGameName : null;
}

/**
 * Names to show: the game name alone, with "#tag" only when two players in
 * the lobby (the viewer included) share a game name. Places with no name
 * found are left out, so they stay "Player N".
 */
export function displayNames(
  seats: { placement: number; current: CurrentName | null }[],
  ownName: string | null,
): LobbyNames {
  const key = (name: string) => name.trim().toLocaleLowerCase();
  const counts = new Map<string, number>();
  for (const name of [ownName, ...seats.map((s) => s.current?.gameName)]) {
    if (name?.trim()) counts.set(key(name), (counts.get(key(name)) ?? 0) + 1);
  }
  const names: LobbyNames = {};
  for (const { placement, current } of seats) {
    const gameName = current?.gameName.trim();
    if (!gameName) continue;
    const clash = (counts.get(key(gameName)) ?? 0) > 1;
    names[placement] = clash && current?.tagLine ? `${gameName}#${current.tagLine}` : gameName;
  }
  return names;
}

/** The lobby with looked-up names filled in; the viewer's row and rows without a name are unchanged. */
export function withNames<T extends { players: { placement: number; isYou: boolean; name: string }[] }>(
  lobby: T,
  names: LobbyNames,
): T {
  return {
    ...lobby,
    players: lobby.players.map((p) => (!p.isYou && names[p.placement] ? { ...p, name: names[p.placement] } : p)),
  };
}

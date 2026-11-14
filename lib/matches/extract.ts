import type { RiotMatchDto, RiotParticipantDto } from "@/lib/riot/types";

/** Fields of the Match table, read from one raw Riot match. */
export type MatchRecord = {
  id: string;
  region: string;
  setNumber: number;
  /** Riot no longer reports the patch (game_version is a placeholder), so this is usually null. */
  patch: string | null;
  queueId: number;
  playedAt: Date;
  raw: RiotMatchDto;
};

export type StoredUnit = {
  characterId: string;
  stars: number;
  /** Riot's rarity number. Not the cost; read cost from set data. */
  rarity: number;
  items: string[];
};

export type StoredTrait = {
  name: string;
  numUnits: number;
  style: number;
  tierCurrent: number;
  tierTotal: number;
};

/** Fields of the PlayerMatch table for one player in one match. */
export type PlayerMatchRecord = {
  placement: number;
  level: number;
  lastRound: number;
  goldLeft: number;
  damageToPlayers: number;
  playersEliminated: number;
  units: StoredUnit[];
  traits: StoredTrait[];
};

export function toMatchRecord(raw: RiotMatchDto, region: string): MatchRecord {
  return {
    id: raw.metadata.match_id,
    region,
    setNumber: raw.info.tft_set_number,
    patch: patchFromGameVersion(raw.info.game_version),
    queueId: raw.info.queue_id,
    playedAt: new Date(raw.info.game_datetime),
    raw,
  };
}

/**
 * Reads "major.minor" from game_version. Riot currently sends the placeholder
 * "TFT Unreal Version ?.?.?.?", which gives null.
 */
export function patchFromGameVersion(gameVersion: string | undefined): string | null {
  const match = gameVersion?.match(/Version (\d+)\.(\d+)/);
  return match ? `${match[1]}.${match[2]}` : null;
}

export function toPlayerMatchRecord(raw: RiotMatchDto, puuid: string): PlayerMatchRecord | null {
  const player = raw.info.participants.find((p) => p.puuid === puuid);
  if (!player) return null;
  return {
    placement: player.placement,
    level: player.level,
    lastRound: player.last_round,
    // The column is NOT NULL, so a missing number is saved as 0. Nothing reads it back:
    // grades and the lobby read gold from the raw match, where missing stays unknown.
    goldLeft: player.gold_left ?? 0,
    damageToPlayers: player.total_damage_to_players ?? 0,
    playersEliminated: player.players_eliminated ?? 0,
    units: player.units.map((unit) => ({
      characterId: unit.character_id,
      stars: unit.tier,
      rarity: unit.rarity,
      items: unit.itemNames ?? [],
    })),
    traits: player.traits.map((trait) => ({
      name: trait.name,
      numUnits: trait.num_units,
      style: trait.style,
      tierCurrent: trait.tier_current,
      tierTotal: trait.tier_total,
    })),
  };
}

/**
 * The PUUID the player played a stored game with. A player who changes their
 * Riot ID keeps their old games (lib/player/link.ts), so it is not always the
 * linked one: the player is the participant whose placement, level and last
 * round match the saved game, the linked PUUID first. Null when no single
 * participant fits. Stored JSON is not trusted.
 */
export function ownPuuid(
  raw: RiotMatchDto,
  game: { placement: number; level: number; lastRound: number },
  linkedPuuid: string,
): string | null {
  const participants = Array.isArray(raw?.info?.participants) ? raw.info.participants : [];
  const fits = participants
    .filter((p) => p?.placement === game.placement && p.level === game.level && p.last_round === game.lastRound)
    .map((p) => p.puuid)
    .filter((puuid): puuid is string => typeof puuid === "string" && puuid !== "");
  if (fits.includes(linkedPuuid)) return linkedPuuid;
  return fits.length === 1 ? fits[0] : null;
}

/**
 * Returns a copy of the match without the Riot IDs of anyone except the
 * linked player, so no other player's name is ever stored. Their results and
 * PUUIDs stay: the lobby shows the results and looks up each player's CURRENT
 * name by PUUID when the game is opened (lib/matches/detail.ts), without
 * storing it.
 */
export function removeOtherPlayersNames(raw: RiotMatchDto, keepPuuid: string): RiotMatchDto {
  return removeNames(raw, (puuid) => puuid !== keepPuuid);
}

/**
 * Returns a copy of a stored match without one player's Riot ID, for when
 * that player's data is forgotten but the match stays because someone else
 * still has it (lib/player/forget.ts). Stored JSON is not trusted: a match
 * without a participant list comes back as an unchanged copy.
 */
export function removePlayerName(raw: RiotMatchDto, puuid: string): RiotMatchDto {
  return removeNames(raw, (p) => p === puuid);
}

/** True when the stored match still holds this player's Riot ID. */
export function hasPlayerName(raw: RiotMatchDto, puuid: string): boolean {
  const participants = raw?.info?.participants;
  return (
    Array.isArray(participants) &&
    participants.some((p) => p?.puuid === puuid && NAME_FIELDS.some((field) => field in p))
  );
}

/** The participant fields that hold a player's Riot ID. */
const NAME_FIELDS = ["riotIdGameName", "riotIdTagline"] as const;

function removeNames(raw: RiotMatchDto, shouldRemove: (puuid: string) => boolean): RiotMatchDto {
  const copy = structuredClone(raw);
  if (!Array.isArray(copy?.info?.participants)) return copy;
  copy.info.participants = copy.info.participants.map((participant): RiotParticipantDto => {
    if (!shouldRemove(participant?.puuid)) return participant;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { riotIdGameName, riotIdTagline, ...rest } = participant;
    return rest as RiotParticipantDto;
  });
  return copy;
}

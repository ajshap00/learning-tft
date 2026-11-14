import "server-only";

import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { RiotMatchDto } from "@/lib/riot/types";
import { RIOT_REGIONS, type RiotRegion } from "@/config/regions";
import { companionsFile } from "@/lib/player/companions-file";
import { getNameCache, getRiotClient } from "@/lib/riot";
import { getQueueLabel, getSetLookup, standardQueueIds } from "@/lib/sets";
import { toGameDetail, type GameDetail, type StoredDetailRow } from "./detail-view";
import { ownPuuid } from "./extract";
import { ensureGrades } from "./grades";
import { lookupLobbyRanks } from "./ranks";
import {
  displayNames,
  ownGameName,
  lobbySeats,
  toLobbyPeek,
  toLobbyView,
  withNames,
  type LobbyNames,
  type LobbyPeek,
  type LobbyRanks,
  type LobbyView,
} from "./lobby";

/**
 * The other players' CURRENT game names for a stored match, looked up from
 * Riot by PUUID (through lib/riot, its rate limiter and the in-memory name
 * cache). Nothing is stored. Never rejects: without a key, with an expired
 * key or when Riot is down it gives no names, and the lobby keeps "Player N".
 */
export async function lookupLobbyNames(raw: unknown, region: string, viewerPuuid: string): Promise<LobbyNames> {
  try {
    const seats = lobbySeats(raw, viewerPuuid);
    if (seats.length === 0) return {};
    const client = getRiotClient(
      (RIOT_REGIONS as readonly string[]).includes(region) ? (region as RiotRegion) : undefined,
    );
    const found = await getNameCache().lookup(client, seats.map((s) => s.puuid));
    return displayNames(
      seats.map((s) => ({ placement: s.placement, current: found.get(s.puuid) ?? null })),
      ownGameName(raw, viewerPuuid),
    );
  } catch {
    return {};
  }
}

/**
 * One of the player's own normal or ranked games, with its full grade. Looked
 * up by user and match together, so a player can only open their own games:
 * anything else (someone else's game, another mode, a made-up ID) is null.
 * With `viewerPuuid` the same query also reads the stored raw match and adds
 * the whole lobby (every player's result), with that player's row marked, and
 * `lobbyNames`: a lookup of the other players' current names, already started,
 * for the page to stream in without waiting for it, and `lobbyRanks`: every
 * player's current rank (stored for an hour, lib/matches/ranks.ts), started
 * the same way.
 */
export async function getPlayerGameDetail(
  prisma: PrismaClient,
  userId: string,
  matchId: string,
  viewerPuuid?: string,
): Promise<
  (GameDetail & { lobby?: LobbyView | null; lobbyNames?: Promise<LobbyNames>; lobbyRanks?: Promise<LobbyRanks> }) | null
> {
  await ensureGrades(prisma, userId);
  const withLobby = viewerPuuid !== undefined;
  const row = await prisma.playerMatch.findUnique({
    where: { userId_matchId: { userId, matchId } },
    select: {
      matchId: true,
      placement: true,
      level: true,
      lastRound: true,
      match: { select: { playedAt: true, queueId: true, setNumber: true, region: withLobby, raw: withLobby } },
      grade: { select: { letter: true, overall: true, areas: true, summary: true } },
    },
  });
  if (!row || !standardQueueIds().has(row.match.queueId)) return null;
  const detail = toGameDetail(row as unknown as StoredDetailRow, getQueueLabel);
  if (!withLobby) return detail;
  // A game kept from a Riot ID linked before marks that account's seat as "you".
  const you = ownPuuid(row.match.raw as unknown as RiotMatchDto, row, viewerPuuid) ?? viewerPuuid;
  return {
    ...detail,
    lobby: toLobbyView({
      raw: row.match.raw,
      setNumber: row.match.setNumber,
      lookup: getSetLookup(row.match.setNumber),
      viewerPuuid: you,
      companions: companionsFile(),
    }),
    lobbyNames: lookupLobbyNames(row.match.raw, row.match.region ?? "", you),
    lobbyRanks: lookupLobbyRanks(row.match.raw, row.match.region ?? ""),
  };
}

/**
 * The games list's lobby peek for one of the player's own games: names and
 * each player's first few units. One query plus the name lookup, made only
 * when the player opens the peek. Null for anything that is not their own
 * normal or ranked game.
 */
export async function getLobbyPeek(
  prisma: PrismaClient,
  userId: string,
  matchId: string,
  viewerPuuid: string,
): Promise<LobbyPeek | null> {
  const row = await prisma.playerMatch.findUnique({
    where: { userId_matchId: { userId, matchId } },
    select: {
      placement: true,
      level: true,
      lastRound: true,
      match: { select: { queueId: true, setNumber: true, region: true, raw: true } },
    },
  });
  if (!row || !standardQueueIds().has(row.match.queueId)) return null;
  const you = ownPuuid(row.match.raw as unknown as RiotMatchDto, row, viewerPuuid) ?? viewerPuuid;
  const lobby = toLobbyView({
    raw: row.match.raw,
    setNumber: row.match.setNumber,
    lookup: getSetLookup(row.match.setNumber),
    viewerPuuid: you,
    companions: null,
  });
  if (!lobby) return null;
  return withNames(toLobbyPeek(lobby), await lookupLobbyNames(row.match.raw, row.match.region, you));
}

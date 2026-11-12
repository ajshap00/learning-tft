import "server-only";

import type { PrismaClient } from "@/lib/generated/prisma/client";
import { companionsFile } from "@/lib/player/companions-file";
import { getQueueLabel, getSetLookup, standardQueueIds } from "@/lib/sets";
import { toGameDetail, type GameDetail, type StoredDetailRow } from "./detail-view";
import { ensureGrades } from "./grades";
import { toLobbyPeek, toLobbyView, type LobbyPeek, type LobbyView } from "./lobby";

/**
 * One of the player's own normal or ranked games, with its full grade. Looked
 * up by user and match together, so a player can only open their own games:
 * anything else (someone else's game, another mode, a made-up ID) is null.
 * With `viewerPuuid` the same query also reads the stored raw match and adds
 * the whole lobby (every player's result), with that player's row marked.
 */
export async function getPlayerGameDetail(
  prisma: PrismaClient,
  userId: string,
  matchId: string,
  viewerPuuid?: string,
): Promise<(GameDetail & { lobby?: LobbyView | null }) | null> {
  await ensureGrades(prisma, userId);
  const withLobby = viewerPuuid !== undefined;
  const row = await prisma.playerMatch.findUnique({
    where: { userId_matchId: { userId, matchId } },
    select: {
      matchId: true,
      placement: true,
      level: true,
      lastRound: true,
      goldLeft: true,
      match: { select: { playedAt: true, queueId: true, setNumber: true, raw: withLobby } },
      grade: { select: { letter: true, overall: true, areas: true, summary: true } },
    },
  });
  if (!row || !standardQueueIds().has(row.match.queueId)) return null;
  const detail = toGameDetail(row as unknown as StoredDetailRow, getQueueLabel);
  if (!withLobby) return detail;
  return {
    ...detail,
    lobby: toLobbyView({
      raw: row.match.raw,
      setNumber: row.match.setNumber,
      lookup: getSetLookup(row.match.setNumber),
      viewerPuuid,
      companions: companionsFile(),
    }),
  };
}

/**
 * The games list's lobby peek for one of the player's own games: names and
 * each player's first few units. One query, made only when the player opens
 * the peek. Null for anything that is not their own normal or ranked game.
 */
export async function getLobbyPeek(
  prisma: PrismaClient,
  userId: string,
  matchId: string,
  viewerPuuid: string,
): Promise<LobbyPeek | null> {
  const row = await prisma.playerMatch.findUnique({
    where: { userId_matchId: { userId, matchId } },
    select: { match: { select: { queueId: true, setNumber: true, raw: true } } },
  });
  if (!row || !standardQueueIds().has(row.match.queueId)) return null;
  const lobby = toLobbyView({
    raw: row.match.raw,
    setNumber: row.match.setNumber,
    lookup: getSetLookup(row.match.setNumber),
    viewerPuuid,
    companions: null,
  });
  return lobby ? toLobbyPeek(lobby) : null;
}

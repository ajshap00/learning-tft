import "server-only";

import type { PrismaClient } from "@/lib/generated/prisma/client";
import { getQueueLabel, getSetLookup, standardQueueIds } from "@/lib/sets";
import { toGameDetail, type GameDetail, type StoredDetailRow } from "./detail-view";
import { ensureGrades } from "./grades";

/**
 * One of the player's own normal or ranked games, with its full grade. Looked
 * up by user and match together, so a player can only open their own games:
 * anything else (someone else's game, another mode, a made-up ID) is null.
 */
export async function getPlayerGameDetail(
  prisma: PrismaClient,
  userId: string,
  matchId: string,
): Promise<GameDetail | null> {
  await ensureGrades(prisma, userId);
  const row = await prisma.playerMatch.findUnique({
    where: { userId_matchId: { userId, matchId } },
    select: {
      matchId: true,
      placement: true,
      level: true,
      lastRound: true,
      goldLeft: true,
      units: true,
      traits: true,
      match: { select: { playedAt: true, queueId: true, setNumber: true } },
      grade: { select: { letter: true, overall: true, areas: true, summary: true } },
    },
  });
  if (!row || !standardQueueIds().has(row.match.queueId)) return null;
  return toGameDetail(
    row as unknown as StoredDetailRow,
    getSetLookup(row.match.setNumber),
    getQueueLabel,
  );
}

import "server-only";

import type { PrismaClient } from "@/lib/generated/prisma/client";
import { getQueueLabel, standardQueueIds } from "@/lib/sets";
import { ensureGrades } from "./grades";
import { toPlayerGames, type PlayerGames } from "./rows";

/** Most games the list loads. Plenty for now; paging can come with the timeline. */
const LIST_LIMIT = 200;

/** The player's stored games for the match list, each with its coaching grade. */
export async function listPlayerGames(prisma: PrismaClient, userId: string): Promise<PlayerGames> {
  await ensureGrades(prisma, userId);
  const stored = await prisma.playerMatch.findMany({
    where: { userId },
    orderBy: { match: { playedAt: "desc" } },
    take: LIST_LIMIT,
    select: {
      matchId: true,
      placement: true,
      level: true,
      lastRound: true,
      match: { select: { playedAt: true, queueId: true } },
      grade: { select: { letter: true, overall: true } },
    },
  });
  return toPlayerGames(stored, standardQueueIds(), getQueueLabel);
}

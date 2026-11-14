import "server-only";

import type { PrismaClient } from "@/lib/generated/prisma/client";
import { ownPuuid } from "@/lib/matches/extract";
import type { RiotMatchDto } from "@/lib/riot/types";
import { standardQueueIds } from "@/lib/sets";
import { companionPicture, ownCompanionId, type CompanionPicture } from "./companion";
import { companionsFile } from "./companions-file";

export type PlayerCardData = {
  lastPlayedAt: Date | null;
  gamesGraded: number;
  /** The tactician the player brought to their most recent stored game, or null. */
  companion: CompanionPicture | null;
};

/** How many of the player's normal and ranked games carry a coaching grade (the report card needs PROFILE_MIN_GAMES). */
export function countGradedGames(prisma: PrismaClient, userId: string): Promise<number> {
  return prisma.grade.count({
    where: { playerMatch: { userId, match: { queueId: { in: [...standardQueueIds()] } } } },
  });
}

/**
 * What the player card on the games list shows: the date of the player's
 * most recent stored game, how many normal and ranked games carry a coaching
 * grade, and the tactician from that most recent game, read from the cached
 * match (never from Riot) and only from the player's own participant.
 */
export async function getPlayerCard(prisma: PrismaClient, userId: string, puuid: string): Promise<PlayerCardData> {
  const [latest, gamesGraded] = await Promise.all([
    prisma.playerMatch.findFirst({
      where: { userId },
      orderBy: { match: { playedAt: "desc" } },
      select: { placement: true, level: true, lastRound: true, match: { select: { playedAt: true, raw: true } } },
    }),
    countGradedGames(prisma, userId),
  ]);
  return {
    lastPlayedAt: latest?.match.playedAt ?? null,
    gamesGraded,
    companion: latest
      ? companionPicture(
          ownCompanionId(latest.match.raw, ownPuuid(latest.match.raw as unknown as RiotMatchDto, latest, puuid) ?? puuid),
          companionsFile(),
        )
      : null,
  };
}

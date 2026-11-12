import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { standardQueueIds } from "@/lib/sets";
import { companionPicture, ownCompanionId, type CompanionPicture, type CompanionsFile } from "./companion";

export type PlayerCardData = {
  lastPlayedAt: Date | null;
  gamesGraded: number;
  /** The tactician the player brought to their most recent stored game, or null. */
  companion: CompanionPicture | null;
};

let companions: CompanionsFile | null | undefined;

/** data/companions.json, read once per server process; null when it was never downloaded. */
function companionsFile(): CompanionsFile | null {
  if (companions === undefined) {
    try {
      companions = JSON.parse(readFileSync(path.join(process.cwd(), "data", "companions.json"), "utf8")) as CompanionsFile;
    } catch {
      companions = null;
    }
  }
  return companions;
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
      select: { match: { select: { playedAt: true, raw: true } } },
    }),
    prisma.grade.count({
      where: { playerMatch: { userId, match: { queueId: { in: [...standardQueueIds()] } } } },
    }),
  ]);
  return {
    lastPlayedAt: latest?.match.playedAt ?? null,
    gamesGraded,
    companion: latest ? companionPicture(ownCompanionId(latest.match.raw, puuid), companionsFile()) : null,
  };
}

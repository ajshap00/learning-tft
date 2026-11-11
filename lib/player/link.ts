import "server-only";

import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { RiotAccountDto } from "@/lib/riot/types";

/**
 * Saves the user's one linked Riot account. Linking a different account
 * replaces the old link and removes the user's games from the old account.
 * Stored matches stay, so syncing again later costs no Riot calls.
 */
export async function saveRiotLink(
  prisma: PrismaClient,
  userId: string,
  account: RiotAccountDto,
  where: { platform: string; region: string },
): Promise<{ replaced: boolean }> {
  const existing = await prisma.riotAccount.findUnique({ where: { userId } });
  const details = {
    puuid: account.puuid,
    gameName: account.gameName,
    tagLine: account.tagLine,
    platform: where.platform,
    region: where.region,
  };

  if (!existing) {
    await prisma.riotAccount.create({ data: { userId, ...details } });
    return { replaced: false };
  }

  if (existing.puuid === account.puuid) {
    // Same account; the name or tag may have changed since it was linked.
    await prisma.riotAccount.update({ where: { userId }, data: details });
    return { replaced: false };
  }

  await prisma.$transaction([
    prisma.playerMatch.deleteMany({ where: { userId } }),
    prisma.riotAccount.update({
      where: { userId },
      data: { ...details, linkedAt: new Date(), lastSyncAt: null },
    }),
  ]);
  return { replaced: true };
}

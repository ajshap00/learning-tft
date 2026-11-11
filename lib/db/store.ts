import "server-only";

import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { toMatchRecord } from "@/lib/matches/extract";
import type { SyncStore } from "@/lib/matches/sync";
import type { RiotMatchDto } from "@/lib/riot/types";

function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

/** Database version of the storage the sync needs (see lib/matches/sync.ts). */
export function createPrismaStore(prisma: PrismaClient, region: string): SyncStore {
  return {
    async getMany(ids) {
      if (ids.length === 0) return new Map();
      const rows = await prisma.match.findMany({
        where: { id: { in: ids } },
        select: { id: true, raw: true },
      });
      return new Map(rows.map((row) => [row.id, row.raw as unknown as RiotMatchDto]));
    },

    async put(match) {
      const record = toMatchRecord(match, region);
      const data = { ...record, raw: asJson(record.raw) };
      // Finished matches never change, so an existing row is left as it is.
      await prisma.match.upsert({ where: { id: record.id }, create: data, update: {} });
    },

    async playerMatchIds(userId, matchIds) {
      if (matchIds.length === 0) return new Set();
      const rows = await prisma.playerMatch.findMany({
        where: { userId, matchId: { in: matchIds } },
        select: { matchId: true },
      });
      return new Set(rows.map((row) => row.matchId));
    },

    async savePlayerMatch(userId, matchId, record) {
      const data = { ...record, units: asJson(record.units), traits: asJson(record.traits) };
      await prisma.playerMatch.upsert({
        where: { userId_matchId: { userId, matchId } },
        create: { userId, matchId, ...data },
        update: data,
      });
    },

    async markSynced(riotAccountId, at) {
      await prisma.riotAccount.update({ where: { id: riotAccountId }, data: { lastSyncAt: at } });
    },
  };
}

import "server-only";

import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { toMatchRecord } from "@/lib/matches/extract";
import type { SyncStore } from "@/lib/matches/sync";
import type { LeagueStore } from "@/lib/riot/league";
import type { RiotLeagueEntryDto, RiotMatchDto } from "@/lib/riot/types";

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

/** Database version of the league entry store (see lib/riot/league.ts), for one platform. */
export function createPrismaLeagueStore(prisma: PrismaClient, platform: string): LeagueStore {
  return {
    async getMany(puuids) {
      if (puuids.length === 0) return new Map();
      const rows = await prisma.leagueEntries.findMany({
        where: { platform, puuid: { in: puuids } },
        select: { puuid: true, entries: true, fetchedAt: true },
      });
      return new Map(
        rows.map((row) => [row.puuid, { entries: row.entries as unknown as RiotLeagueEntryDto[], fetchedAt: row.fetchedAt }]),
      );
    },

    async put(puuid, entries, fetchedAt) {
      const data = { entries: asJson(entries), fetchedAt };
      await prisma.leagueEntries.upsert({
        where: { platform_puuid: { platform, puuid } },
        create: { platform, puuid, ...data },
        update: data,
      });
    },
  };
}

import "server-only";

import { QUIZ } from "@/config/quiz";
import type { FinalQuizStore, FinalQuizTx } from "@/lib/account/final-quiz";
import type { LearningStore, LearningTx } from "@/lib/account/learning";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { emptyProgress } from "@/lib/lessons/progress";
import { emptyGradebook } from "@/lib/quizzes/gradebook";
import { isQuizSubject } from "@/lib/account/parse";
import { toMatchRecord } from "@/lib/matches/extract";
import type { SyncStore } from "@/lib/matches/sync";
import type { ClaimStore, ClaimTx } from "@/lib/player/claim";
import type { ForgetStore } from "@/lib/player/forget";
import type { LinkStore, LinkTx } from "@/lib/player/link";
import { isUserId } from "@/lib/player/userId";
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

type Db = PrismaClient | Prisma.TransactionClient;

/**
 * Claims and relinks touch several tables and may rewrite a few stored
 * matches, so they get more time than Prisma's 5-second default.
 */
const PLAYER_TRANSACTION = { maxWait: 10_000, timeout: 30_000 };

/** Database version of the cleanup's storage (see lib/player/forget.ts). */
function createForgetStore(db: Db): ForgetStore {
  return {
    async deletePlayerMatches(userId, matchIds) {
      await db.playerMatch.deleteMany({ where: { userId, matchId: { in: matchIds } } });
    },

    async deleteUnlinkedMatches(matchIds) {
      // One statement, so a game saved meanwhile by someone else keeps its match.
      await db.match.deleteMany({ where: { id: { in: matchIds }, playerMatches: { none: {} } } });
    },

    async getMatchRaws(matchIds) {
      if (matchIds.length === 0) return new Map();
      const rows = await db.match.findMany({ where: { id: { in: matchIds } }, select: { id: true, raw: true } });
      return new Map(rows.map((row) => [row.id, row.raw as unknown as RiotMatchDto]));
    },

    async saveMatchRaw(matchId, raw) {
      await db.match.update({ where: { id: matchId }, data: { raw: asJson(raw) } });
    },

    async isPuuidLinked(puuid) {
      return (await db.riotAccount.count({ where: { puuid } })) > 0;
    },

    async deleteLeagueEntries(puuid) {
      await db.leagueEntries.deleteMany({ where: { puuid } });
    },
  };
}

async function listMatchIds(db: Db, userId: string): Promise<string[]> {
  const rows = await db.playerMatch.findMany({ where: { userId }, select: { matchId: true } });
  return rows.map((row) => row.matchId);
}

/** Database version of the storage linking a Riot ID needs (see lib/player/link.ts). */
export function createPrismaLinkStore(prisma: PrismaClient): LinkStore {
  return {
    transaction(work) {
      return prisma.$transaction((db) => {
        const tx: LinkTx = {
          ...createForgetStore(db),
          getRiotAccount: (userId) => db.riotAccount.findUnique({ where: { userId }, select: { puuid: true } }),
          async createRiotAccount(userId, details) {
            await db.riotAccount.create({ data: { userId, ...details } });
          },
          async updateRiotAccount(userId, details, { relinked }) {
            await db.riotAccount.update({
              where: { userId },
              data: relinked ? { ...details, linkedAt: new Date(), lastSyncAt: null } : details,
            });
          },
          listMatchIds: (userId) => listMatchIds(db, userId),
        };
        return work(tx);
      }, PLAYER_TRANSACTION);
    },
  };
}

/** Database version of the storage claiming a guest needs (see lib/player/claim.ts). */
export function createPrismaClaimStore(prisma: PrismaClient): ClaimStore {
  return {
    transaction(work) {
      return prisma.$transaction((db) => {
        const tx: ClaimTx = {
          ...createForgetStore(db),
          async isGuest(userId) {
            if (!isUserId(userId)) return false;
            // A guest is a user with no sign-in method (Account rows). Locks
            // the guest row until the transaction ends, so a second claim of
            // the same guest waits and then finds it gone.
            const rows = await db.$queryRaw<{ accounts: number }[]>`
              SELECT (SELECT count(*)::int FROM "Account" a WHERE a."userId" = u."id") AS "accounts"
              FROM "User" u WHERE u."id" = ${userId}::uuid FOR UPDATE OF u`;
            return rows.length === 1 && rows[0].accounts === 0;
          },
          async userExists(userId) {
            if (!isUserId(userId)) return false;
            return (await db.user.count({ where: { id: userId } })) > 0;
          },
          getRiotAccount: (userId) =>
            db.riotAccount.findUnique({
              where: { userId },
              select: { puuid: true, gameName: true, tagLine: true },
            }),
          listMatchIds: (userId) => listMatchIds(db, userId),
          async moveRiotAccount(fromUserId, toUserId) {
            await db.riotAccount.updateMany({ where: { userId: fromUserId }, data: { userId: toUserId } });
          },
          async deleteRiotAccount(userId) {
            await db.riotAccount.deleteMany({ where: { userId } });
          },
          async movePlayerMatches(fromUserId, toUserId, matchIds) {
            await db.playerMatch.updateMany({
              where: { userId: fromUserId, matchId: { in: matchIds } },
              data: { userId: toUserId },
            });
          },
          async deleteUser(userId) {
            await db.user.deleteMany({ where: { id: userId } });
          },
        };
        return work(tx);
      }, PLAYER_TRANSACTION);
    },
  };
}

/** Database version of the storage server-side lessons and quiz answers need (see lib/account/learning.ts). */
export function createPrismaLearningStore(prisma: PrismaClient): LearningStore {
  return {
    transaction(work) {
      return prisma.$transaction((db) => {
        const tx: LearningTx = {
          async lockUser(userId) {
            await db.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
          },
          async getProgress(userId) {
            const rows = await db.lessonProgress.findMany({ where: { userId } });
            const progress = emptyProgress();
            for (const row of rows) {
              progress.completed[row.lessonId] = { firstTryCorrect: row.firstTryCorrect, at: row.completedAt.getTime() };
            }
            return progress;
          },
          async putLessons(userId, lessons) {
            for (const [lessonId, { firstTryCorrect, at }] of Object.entries(lessons)) {
              const data = { firstTryCorrect, completedAt: new Date(at) };
              await db.lessonProgress.upsert({
                where: { userId_lessonId: { userId, lessonId } },
                create: { userId, lessonId, ...data },
                update: data,
              });
            }
          },
          async deleteLessons(userId, lessonIds) {
            await db.lessonProgress.deleteMany({ where: { userId, lessonId: { in: [...lessonIds] } } });
          },
          async getGradebook(userId) {
            const rows = await db.quizAnswer.findMany({ where: { userId }, orderBy: [{ answeredAt: "asc" }, { id: "asc" }] });
            const book = emptyGradebook();
            for (const row of rows) {
              if (isQuizSubject(row.subject)) book.answers[row.subject].push({ correct: row.correct, at: row.answeredAt.getTime() });
            }
            for (const id of Object.keys(book.answers) as (keyof typeof book.answers)[]) {
              book.answers[id] = book.answers[id].slice(-QUIZ.windowSize);
            }
            return book;
          },
          async replaceAnswers(userId, subject, answers) {
            await db.quizAnswer.deleteMany({ where: { userId, subject } });
            if (answers.length === 0) return;
            await db.quizAnswer.createMany({
              data: answers.map((a) => ({ userId, subject, correct: a.correct, answeredAt: new Date(a.at) })),
            });
          },
        };
        return work(tx);
      }, PLAYER_TRANSACTION);
    },
  };
}

/** Database version of the final quiz results store (see lib/account/final-quiz.ts). */
export function createPrismaFinalQuizStore(prisma: PrismaClient): FinalQuizStore {
  return {
    transaction(work) {
      return prisma.$transaction((db) => {
        const tx: FinalQuizTx = {
          async lockUser(userId) {
            await db.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
          },
          async listFinalResults(userId) {
            const rows = await db.finalQuizResult.findMany({ where: { userId }, orderBy: [{ completedAt: "desc" }, { id: "asc" }] });
            return rows.map((r) => ({ id: r.id, trackId: r.trackId, right: r.right, total: r.total, at: r.completedAt.getTime() }));
          },
          async insertFinalResults(userId, rows) {
            await db.finalQuizResult.createMany({
              data: rows.map(({ trackId, result }) => ({ userId, trackId, right: result.right, total: result.total, completedAt: new Date(result.at) })),
            });
          },
          async deleteFinalResults(userId, ids) {
            await db.finalQuizResult.deleteMany({ where: { userId, id: { in: ids } } });
          },
        };
        return work(tx);
      }, PLAYER_TRANSACTION);
    },
  };
}

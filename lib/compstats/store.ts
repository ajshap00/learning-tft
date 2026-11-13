import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import type { RiotMatchDto } from "@/lib/riot/types";
import type { SampleStore } from "./collect";
import { decodeRaw, normaliseMatch, type CompactMatch, type NameKey } from "./normalise";
import type { SamplingCursors } from "./sampling";

/**
 * Postgres version of the collector's storage (milestone 4b sample tables,
 * docs/milestone-4b-schema.md). Every insert is idempotent: match IDs are
 * unique, boards are keyed by (match, seat), and a match is saved only while
 * it is still queued, all in one transaction.
 *
 * The one-run lock is a Postgres session advisory lock, so the Prisma client
 * passed in must use a single connection that is never closed while idle
 * (the script builds it with max: 1 and idleTimeoutMillis: 0 on the direct,
 * unpooled address).
 */

/** Advisory lock key for collector runs (any fixed number; "4b" in hex, twice). */
const RUN_LOCK_KEY = 0x4b4b;

const nameKey = (kind: string, apiName: string) => `${kind}\u0000${apiName}`;

function gameFields(match: RiotMatchDto) {
  const { info, metadata } = match;
  const text = (v: unknown) => (typeof v === "string" ? v : null);
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const created = num(info.gameCreation);
  return {
    setNumber: info.tft_set_number,
    setCoreName: text(info.tft_set_core_name),
    queueId: info.queue_id,
    gameType: text(info.tft_game_type),
    endResult: text(info.endOfGameResult),
    dataVersion: text(metadata.data_version),
    playedAt: new Date(info.game_datetime),
    gameCreation: created === null ? null : new Date(created),
    gameLength: num(info.game_length),
  };
}

function compactFields(compact: CompactMatch) {
  return {
    setNumber: compact.setNumber,
    setCoreName: compact.setCoreName,
    queueId: compact.queueId,
    gameType: compact.gameType,
    endResult: compact.endResult,
    dataVersion: compact.dataVersion,
    playedAt: new Date(compact.playedAt),
    gameCreation: compact.gameCreation === null ? null : new Date(compact.gameCreation),
    gameLength: compact.gameLength,
  };
}

export function createPrismaSampleStore(prisma: PrismaClient): SampleStore {
  /** Dictionary ids already known in this process, per set. */
  const known = new Map<number, Map<string, number>>();

  return {
    async tryLock() {
      const rows = await prisma.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_lock(${RUN_LOCK_KEY}) AS locked`;
      return rows[0]?.locked === true;
    },

    async unlock() {
      const rows = await prisma.$queryRaw<{ unlocked: boolean }[]>`SELECT pg_advisory_unlock(${RUN_LOCK_KEY}) AS unlocked`;
      // False means the connection holding the lock was lost during the run.
      if (rows[0]?.unlocked !== true) console.warn("Collector lock was already gone at the end of the run (connection was replaced).");
    },

    async startRun({ region, platform }) {
      const run = await prisma.sampleRun.create({ data: { region, platform }, select: { id: true } });
      return run.id;
    },

    async lastCursors() {
      const run = await prisma.sampleRun.findFirst({
        // Finished runs only: the current run's row exists already, without a summary.
        where: { finishedAt: { not: null } },
        orderBy: { id: "desc" },
        select: { summary: true },
      });
      const cursors = (run?.summary as { cursors?: SamplingCursors } | null)?.cursors;
      return cursors && typeof cursors.seed === "string" ? cursors : null;
    },

    async enqueue(matchIds, seedTier, runId) {
      const { count } = await prisma.sampleMatch.createMany({
        data: matchIds.map((matchId) => ({ matchId, seedTier, runId })),
        skipDuplicates: true,
      });
      return count;
    },

    async nextQueued(limit) {
      return prisma.sampleMatch.findMany({
        where: { status: "queued" },
        orderBy: { id: "asc" },
        take: limit,
        select: { id: true, matchId: true, seedTier: true, attempts: true },
      });
    },

    async queuedCount() {
      return prisma.sampleMatch.count({ where: { status: "queued" } });
    },

    async markAttempt(id, reason, maxAttempts) {
      await prisma.$executeRaw`
        UPDATE "SampleMatch"
        SET "attempts" = "attempts" + 1,
            "reason" = ${reason.slice(0, 300)},
            "processedAt" = now(),
            "status" = CASE WHEN "attempts" + 1 >= ${maxAttempts} THEN 'failed'::"SampleMatchStatus" ELSE "status" END
        WHERE "id" = ${id} AND "status" = 'queued'`;
    },

    async markSkipped(id, reason, match) {
      await prisma.sampleMatch.updateMany({
        where: { id, status: "queued" },
        data: { status: "skipped", reason: reason.slice(0, 300), processedAt: new Date(), ...gameFields(match) },
      });
    },

    async ensureNames(setNumber, names: NameKey[]) {
      let cache = known.get(setNumber);
      if (!cache) known.set(setNumber, (cache = new Map()));
      const missing = names.filter((n) => !cache.has(nameKey(n.kind, n.apiName)));
      if (missing.length) {
        await prisma.riotName.createMany({
          data: missing.map((n) => ({ setNumber, kind: n.kind, apiName: n.apiName })),
          skipDuplicates: true,
        });
        const rows = await prisma.riotName.findMany({
          where: { setNumber, OR: missing.map((n) => ({ kind: n.kind, apiName: n.apiName })) },
          select: { id: true, kind: true, apiName: true },
        });
        for (const row of rows) cache.set(nameKey(row.kind, row.apiName), row.id);
      }
      return new Map(names.map((n) => [nameKey(n.kind, n.apiName), cache.get(nameKey(n.kind, n.apiName)) ?? 0]));
    },

    async saveMatch(id, { compact, patch, patchBoundary, tiers, raw }) {
      return prisma.$transaction(async (db) => {
        const { count } = await db.sampleMatch.updateMany({
          where: { id, status: "queued" },
          data: { status: "stored", reason: null, processedAt: new Date(), patch, patchBoundary, ...compactFields(compact) },
        });
        if (count === 0) return false;
        await db.sampleBoard.createMany({
          data: compact.boards.map((b, i) => ({
            matchId: id,
            seat: b.seat,
            placement: b.placement,
            level: b.level,
            lastRound: b.lastRound,
            goldLeft: b.goldLeft,
            timeEliminated: b.timeEliminated,
            win: b.win,
            tier: tiers[i]?.tier ?? null,
            division: tiers[i]?.division ?? null,
            units: b.units,
            traits: b.traits,
          })),
          skipDuplicates: true,
        });
        await db.sampleRaw.createMany({
          data: [{ matchId: id, setNumber: compact.setNumber, patch, gzip: Buffer.from(raw) }],
          skipDuplicates: true,
        });
        return true;
      });
    },

    async finishRun(runId, { status, totals, summary, message }) {
      await prisma.sampleRun.update({
        where: { id: runId },
        data: {
          status,
          finishedAt: new Date(),
          requests: totals.requests,
          newMatches: totals.newMatches,
          duplicates: totals.duplicates,
          summary: summary as unknown as Prisma.InputJsonValue,
          message: message?.slice(0, 500) ?? null,
        },
      });
    },
  };
}

export type RawCleanupReport = {
  keep: string[];
  /** Raw copies older than the kept patches, by patch. */
  candidates: Record<string, number>;
  /** Raw copies whose decoded game rebuilds exactly the stored boards. */
  verified: number;
  /** Raw copies that did not match their boards (never deleted). */
  mismatched: string[];
  deleted: number;
};

/**
 * Retention for trimmed raw copies (owner, 2026-11-13: keep the last 2
 * patches). Lists raw copies of older patches and checks each one against
 * its stored boards (decode, normalise with the same dictionary ids, compare).
 * Deletes the verified ones only when `confirm` is true; a mismatch is never
 * deleted. Compact rows are never touched.
 */
export async function cleanOldRaw(
  prisma: PrismaClient,
  { keep, confirm, batchSize = 200 }: { keep: string[]; confirm: boolean; batchSize?: number },
): Promise<RawCleanupReport> {
  const report: RawCleanupReport = { keep, candidates: {}, verified: 0, mismatched: [], deleted: 0 };
  const groups = await prisma.sampleRaw.groupBy({ by: ["patch"], where: { patch: { notIn: keep } }, _count: { _all: true } });
  for (const g of groups) report.candidates[g.patch] = g._count._all;
  if (groups.length === 0) return report;

  const names = await prisma.riotName.findMany({ select: { id: true, setNumber: true, kind: true, apiName: true } });
  const idOf = new Map(names.map((n) => [`${n.setNumber}\u0000${nameKey(n.kind, n.apiName)}`, n.id]));

  let afterId = 0;
  for (;;) {
    const rows = await prisma.sampleRaw.findMany({
      where: { patch: { notIn: keep }, matchId: { gt: afterId } },
      orderBy: { matchId: "asc" },
      take: batchSize,
      select: { matchId: true, setNumber: true, gzip: true, match: { select: { matchId: true, boards: { orderBy: { seat: "asc" } } } } },
    });
    if (rows.length === 0) break;
    afterId = rows[rows.length - 1].matchId;
    const ok: number[] = [];
    for (const row of rows) {
      try {
        const game = decodeRaw(row.gzip) as RiotMatchDto;
        const compact = normaliseMatch(game, (kind, apiName) => idOf.get(`${row.setNumber}\u0000${nameKey(kind, apiName)}`) ?? 0);
        const stored = row.match.boards.map((b) => ({
          seat: b.seat,
          placement: b.placement,
          level: b.level,
          lastRound: b.lastRound,
          goldLeft: b.goldLeft,
          timeEliminated: b.timeEliminated,
          win: b.win,
          units: b.units,
          traits: b.traits,
        }));
        if (JSON.stringify(stored) === JSON.stringify(compact.boards)) ok.push(row.matchId);
        else report.mismatched.push(row.match.matchId);
      } catch {
        report.mismatched.push(row.match.matchId);
      }
    }
    report.verified += ok.length;
    if (confirm && ok.length) {
      const { count } = await prisma.sampleRaw.deleteMany({ where: { matchId: { in: ok } } });
      report.deleted += count;
    }
  }
  return report;
}

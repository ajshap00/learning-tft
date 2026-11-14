/**
 * Collects a sample of high-ranked (Emerald and above) NA ranked games for
 * our own comp stats (milestone 4b). Run by hand; nothing schedules it yet.
 *
 *   npm run collect-sample -- [--target=200] [--minutes=20] [--max-requests=700]
 *   npm run collect-sample -- --clean-old-raw            (lists old raw copies)
 *   npm run collect-sample -- --clean-old-raw --confirm  (deletes the verified ones)
 *
 * Reads RIOT_API_KEY and DATABASE_URL_UNPOOLED (or DATABASE_URL) from
 * .env.local. The key is never printed. No PUUIDs or names are stored or
 * printed. Riot calls go through lib/riot's client with the collector's own
 * lower limiter (config/riot.ts), so the website keeps room on the shared key.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { getRiotPlatform, getRiotRegion } from "@/config/regions";
import {
  COLLECTOR_HEADROOM_SHARE,
  COLLECTOR_MAX_LIMITER_WAIT_MS,
  COLLECTOR_MAX_RATE_LIMIT_RETRIES,
  COLLECTOR_RATE_LIMIT_WINDOWS,
} from "@/config/riot";
import { collectSample, countingFetch, formatSummary, type RequestCounter } from "@/lib/compstats/collect";
import { rawKeepPatches } from "@/lib/compstats/patches";
import { cleanOldRaw, createPrismaSampleStore } from "@/lib/compstats/store";
import { PrismaClient } from "@/lib/generated/prisma/client";
import { createRiotClient } from "@/lib/riot/client";
import { RateLimiter } from "@/lib/riot/rateLimiter";
import { headroomWaitMs } from "@/lib/riot/rateLimitHeaders";
import { resolveStandardQueueIds, type QueuesFile } from "@/lib/sets/queues";
import { readFileSync } from "node:fs";

/** Set data saved by `npm run fetch-set-data` (read directly: lib/sets pulls in JSON imports Node cannot load here). */
function readSetJson<T>(...parts: string[]): T {
  return JSON.parse(readFileSync(["data", "sets", ...parts].join("/"), "utf8")) as T;
}

/** Queues whose games the sample uses, by Data Dragon name. */
const SAMPLE_QUEUE_NAMES = ["RANKED"];

function flag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function numberFlag(name: string, fallback: number): number {
  const arg = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!arg) return fallback;
  const value = Number(arg.split("=")[1]);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`--${name} needs a positive number`);
  return value;
}

async function main() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // Variables may come from the environment instead.
  }
  const connectionString = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL_UNPOOLED or DATABASE_URL is not set.");
  // One connection, never closed while idle: the run lock is a session advisory lock.
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 1, idleTimeoutMillis: 0 }) });

  try {
    // The current set and patch: data/sets/current.json, the one source lib/sets currentPatch() reads too.
    const { setNumber, patch: currentPatch } = readSetJson<{ setNumber: number; patch: string }>("current.json");
    if (flag("clean-old-raw")) {
      const confirm = flag("confirm");
      const report = await cleanOldRaw(prisma, { keep: rawKeepPatches(currentPatch), confirm });
      console.log(`Raw copies kept for patches: ${report.keep.join(", ")}`);
      console.log(`Older raw copies: ${JSON.stringify(report.candidates)}; verified against boards: ${report.verified}; mismatched (kept): ${report.mismatched.length}`);
      console.log(confirm ? `Deleted: ${report.deleted}` : "Nothing deleted. Add --confirm to delete the verified ones.");
      return;
    }

    const apiKey = process.env.RIOT_API_KEY?.trim();
    if (!apiKey) throw new Error("RIOT_API_KEY is not set.");
    const region = getRiotRegion();
    const platform = getRiotPlatform();
    const queueIds = resolveStandardQueueIds(readSetJson<QueuesFile>(String(setNumber), "tft-queues.json"), SAMPLE_QUEUE_NAMES, []);
    if (queueIds.size === 0) throw new Error("No ranked queue in the set's tft-queues.json.");

    const limiter = new RateLimiter({ windows: COLLECTOR_RATE_LIMIT_WINDOWS, maxWaitMs: COLLECTOR_MAX_LIMITER_WAIT_MS });
    const counter: RequestCounter = { total: 0, rateLimited: 0 };
    let headroomPauses = 0;
    const client = createRiotClient({
      apiKey,
      region,
      platform,
      limiter,
      fetch: countingFetch(globalThis.fetch, counter),
      maxRetries: COLLECTOR_MAX_RATE_LIMIT_RETRIES,
      onRateLimit(reading) {
        const wait = headroomWaitMs(reading, COLLECTOR_HEADROOM_SHARE);
        if (wait > 0) {
          headroomPauses++;
          limiter.pauseFor(wait);
          console.log(`  key busy (${reading.app.map((w) => `${w.count}/${w.limit} per ${w.windowSeconds}s`).join(", ")}): pausing ${wait / 1000} s`);
        }
      },
    });

    const settings = {
      region,
      platform,
      setNumber,
      currentPatch,
      queueIds,
      targetMatches: numberFlag("target", 200),
      deadlineMs: numberFlag("minutes", 20) * 60_000,
      maxRequests: numberFlag("max-requests", 700),
      idsPerPlayer: numberFlag("ids-per-player", 10),
      lookbackMs: 3 * 86_400_000,
      pagesPerDivision: 1,
      maxAttempts: 3,
      maxErrorsInARow: 5,
    };
    console.log(
      `Collecting set ${setNumber} ranked games (queues ${[...queueIds].join(", ")}) on ${platform}/${region}: ` +
        `target ${settings.targetMatches} matches, ${settings.deadlineMs / 60_000} min, ${settings.maxRequests} requests at most.`,
    );
    const summary = await collectSample({
      client,
      store: createPrismaSampleStore(prisma),
      settings,
      clock: { now: () => Date.now() },
      counter,
      log: (line) => console.log(line),
    });
    console.log(formatSummary(summary));
    if (headroomPauses) console.log(`Paused ${headroomPauses} time(s) because the key was busy.`);
    if (summary.status === "failed") process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  // Messages from lib/riot never contain the key.
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error");
  process.exitCode = 1;
});

import type { RiotClient } from "@/lib/riot/client";
import { RiotError, RiotKeyError, RiotNotFoundError, RiotRateLimitedError } from "@/lib/riot/errors";
import type { Clock } from "@/lib/riot/rateLimiter";
import type { ApexTier, LadderDivision, LadderTier, RiotLadderEntryDto, RiotMatchDto } from "@/lib/riot/types";
import { NormaliseError, encodeRaw, namesInMatch, normaliseMatch, sampleSkipReason, type CompactMatch, type NameKey } from "./normalise";
import { patchOfGame, patchStartMs } from "./patches";
import {
  SAMPLE_TIERS,
  cursorsForDay,
  dayOf,
  pickPlayers,
  type SampleTierName,
  type SamplingCursors,
} from "./sampling";

/**
 * One collector run (milestone 4b): read the ladders, ask sampled players
 * for recent match IDs, queue the new ones, fetch queued matches and store
 * their 8 boards. Runs by hand through scripts/collect-sample.ts; nothing on
 * the site calls it. Storage goes through SampleStore (Postgres in the
 * script, a Map in tests), Riot through the client and its limiter.
 *
 * Privacy: PUUIDs are used only in memory during the run (to ask for match
 * IDs and to look up each seat's tier). They are never stored or printed.
 */

export type QueuedMatch = { id: number; matchId: string; seedTier: SampleTierName; attempts: number };
export type BoardTier = { tier: SampleTierName; division: number | null } | null;

export type RunTotals = { requests: number; newMatches: number; duplicates: number };

export interface SampleStore {
  /** Takes the one-run-at-a-time lock; false when another run holds it. */
  tryLock(): Promise<boolean>;
  unlock(): Promise<void>;
  startRun(info: { region: string; platform: string }): Promise<number>;
  /** Cursors the last run left, or null. */
  lastCursors(): Promise<SamplingCursors | null>;
  /** Inserts IDs not seen before as queued; returns how many were new. */
  enqueue(matchIds: string[], seedTier: SampleTierName, runId: number): Promise<number>;
  /** Oldest queued matches first. */
  nextQueued(limit: number): Promise<QueuedMatch[]>;
  queuedCount(): Promise<number>;
  /** One failed attempt. Past maxAttempts the match is marked failed for good. */
  markAttempt(id: number, reason: string, maxAttempts: number): Promise<void>;
  /** Fetched, but not a sample game. */
  markSkipped(id: number, reason: string, match: RiotMatchDto): Promise<void>;
  /** Dictionary ids for these names in this set, adding the missing ones. */
  ensureNames(setNumber: number, names: NameKey[]): Promise<Map<string, number>>;
  /** Boards, raw copy and status in one transaction; does nothing if the match is no longer queued. */
  saveMatch(
    id: number,
    row: { compact: CompactMatch; patch: string; patchBoundary: boolean; tiers: BoardTier[]; raw: Uint8Array },
  ): Promise<boolean>;
  finishRun(
    runId: number,
    result: { status: "done" | "stopped" | "failed"; totals: RunTotals; summary: RunSummary; message: string | null },
  ): Promise<void>;
}

export type CollectSettings = {
  region: string;
  platform: string;
  setNumber: number;
  /** The current set-style patch ("18.6", data/sets/current.json): match IDs are asked only from its start (config/patches.ts). */
  currentPatch: string;
  /** Ranked queue IDs (from Data Dragon's tft-queues.json). */
  queueIds: ReadonlySet<number>;
  /** Stop after this many new matches stored. */
  targetMatches: number;
  /** Stop when this many ms have passed. */
  deadlineMs: number;
  /** Stop before sending more than this many Riot requests. */
  maxRequests: number;
  /** Match IDs asked per player. */
  idsPerPlayer: number;
  /** Only games since this long ago (and never before the current patch). */
  lookbackMs: number;
  /** Entries pages read per division of a paged tier each run. */
  pagesPerDivision: number;
  maxAttempts: number;
  /** Stop after this many Riot errors in a row (5xx, network). */
  maxErrorsInARow: number;
  tierWeights?: Partial<Record<SampleTierName, number>>;
};

export type RunSummary = {
  status: "done" | "stopped" | "failed";
  stopReason: string;
  seconds: number;
  requests: { total: number; league: number; ids: number; matches: number; rateLimited: number; errors: number };
  ladder: Partial<Record<SampleTierName, number>>;
  idCalls: Partial<Record<SampleTierName, number>>;
  newIds: Partial<Record<SampleTierName, number>>;
  duplicateIds: number;
  stored: Partial<Record<SampleTierName, number>>;
  storedTotal: number;
  skipped: Record<string, number>;
  failed: number;
  /** New match IDs queued per match-ID call. */
  newIdsPerIdCall: number;
  /** Seats whose tier was found in the ladder read this run, by tier ("unknown" otherwise). */
  boardTiers: Record<string, number>;
  queueLeft: number;
  cursors: SamplingCursors;
};

export type RequestCounter = { total: number; rateLimited: number };

/** Wraps fetch to count every request sent to Riot and every 429 answer. */
export function countingFetch(fetchFn: typeof fetch, counter: RequestCounter): typeof fetch {
  return async (input, init) => {
    counter.total++;
    const response = await fetchFn(input, init);
    if (response.status === 429) counter.rateLimited++;
    return response;
  };
}

const APEX: ApexTier[] = ["CHALLENGER", "GRANDMASTER", "MASTER"];
const PAGED: LadderTier[] = ["DIAMOND", "EMERALD"];
const DIVISIONS: LadderDivision[] = ["I", "II", "III", "IV"];
/** Entries per full page, seen live 2026-11-13; a shorter page is the last. */
export const FULL_LADDER_PAGE = 205;
const DIVISION_NUMBER: Record<string, number> = { IV: 1, III: 2, II: 3, I: 4 };

const key = (kind: string, apiName: string) => `${kind}\u0000${apiName}`;
const bump = <K extends string>(record: Partial<Record<K, number>>, k: K, by = 1) => {
  record[k] = (record[k] ?? 0) + by;
};

/** A stop condition reached inside a step. */
class Stop extends Error {
  constructor(
    readonly reason: string,
    readonly status: "done" | "stopped" | "failed",
  ) {
    super(reason);
  }
}

export async function collectSample({
  client,
  store,
  settings,
  clock,
  counter,
  log = () => undefined,
}: {
  client: RiotClient;
  store: SampleStore;
  settings: CollectSettings;
  clock: Pick<Clock, "now">;
  /** Live count of HTTP requests sent (the script's fetch wrapper fills it). */
  counter: RequestCounter;
  log?: (line: string) => void;
}): Promise<RunSummary> {
  const startedAt = clock.now();
  const requestsAtStart = counter.total;
  const rateLimitedAtStart = counter.rateLimited;
  const used = () => counter.total - requestsAtStart;

  if (!(await store.tryLock())) throw new Error("Another collector run is in progress.");
  try {
    const runId = await store.startRun({ region: settings.region, platform: settings.platform });
    const cursors = cursorsForDay(await store.lastCursors(), dayOf(startedAt));
    const summary: RunSummary = {
      status: "done",
      stopReason: "",
      seconds: 0,
      requests: { total: 0, league: 0, ids: 0, matches: 0, rateLimited: 0, errors: 0 },
      ladder: {},
      idCalls: {},
      newIds: {},
      duplicateIds: 0,
      stored: {},
      storedTotal: 0,
      skipped: {},
      failed: 0,
      newIdsPerIdCall: 0,
      boardTiers: {},
      queueLeft: 0,
      cursors,
    };
    let errorsInARow = 0;

    /** Throws Stop when the run must end before the next request. */
    const checkLimits = () => {
      if (summary.storedTotal >= settings.targetMatches) throw new Stop("target reached", "done");
      if (clock.now() - startedAt >= settings.deadlineMs) throw new Stop("deadline reached", "done");
      if (used() >= settings.maxRequests) throw new Stop("request budget used", "done");
    };

    /** Shared handling of Riot errors: key and rate-limit errors end the run, others count. */
    const riotFailure = (error: unknown) => {
      if (error instanceof RiotKeyError) throw new Stop("Riot rejected the API key (expired or wrong)", "failed");
      if (error instanceof RiotRateLimitedError) throw new Stop("rate limited by Riot after retries", "stopped");
      summary.requests.errors++;
      errorsInARow++;
      if (errorsInARow >= settings.maxErrorsInARow) throw new Stop(`${errorsInARow} Riot errors in a row`, "failed");
    };

    try {
      // 1. The ladder, in memory only: who to sample, and each seat's tier.
      const ladder: Partial<Record<SampleTierName, RiotLadderEntryDto[]>> = {};
      const tierOf = new Map<string, NonNullable<BoardTier>>();
      const remember = (tier: SampleTierName, entries: RiotLadderEntryDto[]) => {
        (ladder[tier] ??= []).push(...entries);
        for (const e of entries) {
          tierOf.set(e.puuid, { tier, division: APEX.includes(tier as ApexTier) ? null : DIVISION_NUMBER[e.rank ?? ""] ?? null });
        }
      };
      for (const tier of APEX) {
        checkLimits();
        try {
          summary.requests.league++;
          remember(tier, await client.getApexLeague(tier));
          errorsInARow = 0;
        } catch (error) {
          riotFailure(error);
        }
      }
      for (const tier of PAGED) {
        for (const division of DIVISIONS) {
          for (let n = 0; n < settings.pagesPerDivision; n++) {
            checkLimits();
            const cursorKey = `${tier}-${division}`;
            const page = cursors.pages[cursorKey] ?? 1;
            let entries: RiotLadderEntryDto[] = [];
            try {
              summary.requests.league++;
              entries = await client.getLeagueEntriesPage(tier, division, page);
              errorsInARow = 0;
            } catch (error) {
              if (!(error instanceof RiotNotFoundError)) riotFailure(error);
            }
            remember(tier, entries);
            // Past the end (empty, short or 404): start this division again from page 1 next time.
            cursors.pages[cursorKey] = entries.length >= FULL_LADDER_PAGE ? page + 1 : 1;
            if (entries.length === 0) break;
          }
        }
        // Paged tiers get fresh pages each run, so their walk starts at 0.
        cursors.offsets[tier] = 0;
      }
      for (const tier of SAMPLE_TIERS) summary.ladder[tier] = ladder[tier]?.length ?? 0;

      // 2. Drain the queue (oldest first, earlier runs' leftovers included);
      //    when it is empty, ask the next sampled player for match IDs.
      const players = pickPlayers(ladder, cursors, settings.tierWeights);
      for (;;) {
        checkLimits();
        const [queued] = await store.nextQueued(1);
        if (queued) {
          await fetchAndStore(queued);
          continue;
        }
        const next = players.next();
        if (next.done) throw new Stop("no players or queued matches left", "done");
        const { tier, entry } = next.value;
        const now = clock.now();
        const sinceMs = Math.max(now - settings.lookbackMs, patchStartMs(settings.setNumber, settings.currentPatch));
        let ids: string[] = [];
        try {
          summary.requests.ids++;
          bump(summary.idCalls, tier);
          ids = await client.getMatchIds(entry.puuid, { start: 0, count: settings.idsPerPlayer, startTime: Math.floor(sinceMs / 1000) });
          errorsInARow = 0;
        } catch (error) {
          if (!(error instanceof RiotNotFoundError)) riotFailure(error);
        }
        const unique = [...new Set(ids)];
        const added = unique.length ? await store.enqueue(unique, tier, runId) : 0;
        bump(summary.newIds, tier, added);
        summary.duplicateIds += unique.length - added;
      }

      async function fetchAndStore(item: QueuedMatch) {
        let match: RiotMatchDto;
        try {
          summary.requests.matches++;
          match = await client.getMatch(item.matchId);
          errorsInARow = 0;
        } catch (error) {
          if (error instanceof RiotNotFoundError) {
            await store.markAttempt(item.id, "not found (404)", 1);
            summary.failed++;
            return;
          }
          if (error instanceof RiotError && !(error instanceof RiotKeyError) && !(error instanceof RiotRateLimitedError)) {
            await store.markAttempt(item.id, `${error.code}: ${error.message}`, settings.maxAttempts);
          }
          riotFailure(error);
          return;
        }
        const skip = sampleSkipReason(match, { setNumber: settings.setNumber, queueIds: settings.queueIds });
        const patch = skip ? null : patchOfGame(match.info.tft_set_number, match.info.game_datetime);
        if (skip || !patch) {
          const reason = skip ?? "no patch in config/patches.ts for this date";
          await store.markSkipped(item.id, reason, match);
          summary.skipped[reason.split(" ")[0]] = (summary.skipped[reason.split(" ")[0]] ?? 0) + 1;
          return;
        }
        try {
          const ids = await store.ensureNames(match.info.tft_set_number, namesInMatch(match));
          const compact = normaliseMatch(match, (kind, apiName) => ids.get(key(kind, apiName)) ?? 0);
          const tiers = match.info.participants.map((p) => tierOf.get(p.puuid) ?? null);
          const saved = await store.saveMatch(item.id, {
            compact,
            patch: patch.patch,
            patchBoundary: patch.boundary,
            tiers,
            raw: encodeRaw(match),
          });
          if (saved) {
            bump(summary.stored, item.seedTier);
            summary.storedTotal++;
            for (const t of tiers) summary.boardTiers[t?.tier ?? "unknown"] = (summary.boardTiers[t?.tier ?? "unknown"] ?? 0) + 1;
            if (summary.storedTotal % 25 === 0) log(`  stored ${summary.storedTotal} matches, ${used()} requests`);
          }
        } catch (error) {
          if (!(error instanceof NormaliseError)) throw error;
          await store.markAttempt(item.id, `normalise: ${error.message}`, 1);
          summary.failed++;
        }
      }
    } catch (error) {
      if (!(error instanceof Stop)) {
        summary.status = "failed";
        summary.stopReason = error instanceof Error ? `${error.name}: ${error.message}` : "unknown error";
      } else {
        summary.status = error.status;
        summary.stopReason = error.reason;
      }
    }

    summary.seconds = Math.round((clock.now() - startedAt) / 1000);
    summary.requests.total = used();
    summary.requests.rateLimited = counter.rateLimited - rateLimitedAtStart;
    summary.newIdsPerIdCall = summary.requests.ids ? round2(sumValues(summary.newIds) / summary.requests.ids) : 0;
    summary.queueLeft = await store.queuedCount();
    await store.finishRun(runId, {
      status: summary.status,
      totals: { requests: summary.requests.total, newMatches: summary.storedTotal, duplicates: summary.duplicateIds },
      summary,
      message: summary.stopReason,
    });
    return summary;
  } finally {
    await store.unlock();
  }
}

function sumValues(record: Partial<Record<string, number>>): number {
  return Object.values(record).reduce<number>((a, b) => a + (b ?? 0), 0);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** One line per number, for the script's printout. Never includes PUUIDs or the key. */
export function formatSummary(summary: RunSummary): string {
  const tiers = (record: Partial<Record<string, number>>) =>
    [...SAMPLE_TIERS, "unknown"].filter((t) => record[t] !== undefined).map((t) => `${t} ${record[t]}`).join(", ") || "none";
  const skipped = Object.entries(summary.skipped).map(([k, v]) => `${k} ${v}`).join(", ") || "none";
  return [
    `Run ${summary.status}: ${summary.stopReason} after ${summary.seconds} s`,
    `Requests: ${summary.requests.total} (league ${summary.requests.league}, match IDs ${summary.requests.ids}, matches ${summary.requests.matches}; 429s ${summary.requests.rateLimited}, errors ${summary.requests.errors})`,
    `New matches stored: ${summary.storedTotal} (${tiers(summary.stored)})`,
    `Match-ID calls: ${tiers(summary.idCalls)}`,
    `New IDs queued: ${tiers(summary.newIds)}; duplicates skipped: ${summary.duplicateIds}`,
    `Yield: ${summary.newIdsPerIdCall} new IDs per match-ID call; ${summary.requests.ids ? round2(summary.storedTotal / summary.requests.ids) : 0} stored matches per match-ID call`,
    `Skipped: ${skipped}; failed: ${summary.failed}; still queued: ${summary.queueLeft}`,
    `Ladder players read: ${tiers(summary.ladder)}`,
    `Board tiers known: ${tiers(summary.boardTiers)}`,
  ].join("\n");
}

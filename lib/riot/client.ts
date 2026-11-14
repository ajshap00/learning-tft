import { DEFAULT_PLATFORM, platformHost, regionalHost, type RiotRegion } from "@/config/regions";
import {
  DEFAULT_RETRY_AFTER_SECONDS,
  KEY_PROBLEM_LOG_INTERVAL_MS,
  MAX_RATE_LIMIT_RETRIES,
  RANKED_QUEUE_TYPE,
} from "@/config/riot";
import {
  logKeyProblem,
  RiotKeyError,
  RiotNotFoundError,
  RiotRateLimitedError,
  RiotResponseError,
  RiotUnavailableError,
} from "./errors";
import type { RateLimiter } from "./rateLimiter";
import { readRateLimitHeaders, type RateLimitReading } from "./rateLimitHeaders";
import type {
  ApexTier,
  LadderDivision,
  LadderTier,
  RiotAccountDto,
  RiotAccountNameDto,
  RiotLadderEntryDto,
  RiotLeagueEntryDto,
  RiotMatchDto,
} from "./types";

export type RiotClient = {
  getAccountByRiotId(gameName: string, tagLine: string): Promise<RiotAccountDto>;
  /** The account's CURRENT Riot ID. Name and tag are null when Riot leaves them out. */
  getAccountByPuuid(puuid: string): Promise<RiotAccountNameDto>;
  /** Match IDs, newest first. startTime / endTime are epoch seconds (Riot's units). */
  getMatchIds(
    puuid: string,
    page: { start: number; count: number; startTime?: number; endTime?: number },
  ): Promise<string[]>;
  getMatch(matchId: string): Promise<RiotMatchDto>;
  /** The player's league entries on the platform (one per ranked queue; empty when unranked everywhere). */
  getLeagueEntries(puuid: string): Promise<RiotLeagueEntryDto[]>;
  /**
   * A whole apex ladder (Challenger, Grandmaster or Master) on the platform.
   * Checked live 2026-11-13: { tier, queue, entries }, no leagueId or name.
   */
  getApexLeague(tier: ApexTier, queue?: string): Promise<RiotLadderEntryDto[]>;
  /**
   * One page of a tier and division below Master (Emerald IV ... Diamond I).
   * Checked live 2026-11-13: a bare array, 205 entries on page 1. An empty
   * page means past the end.
   */
  getLeagueEntriesPage(
    tier: LadderTier,
    division: LadderDivision,
    page: number,
    queue?: string,
  ): Promise<RiotLadderEntryDto[]>;
};

type ClientOptions = {
  apiKey: string;
  region: RiotRegion;
  /** Platform for league (rank) calls, for example "na1". */
  platform?: string;
  limiter: RateLimiter;
  fetch?: typeof fetch;
  maxRetries?: number;
  defaultRetryAfterSeconds?: number;
  /**
   * Called with Riot's rate-limit headers after every answer (ok or not), so
   * a long job can slow down when other processes share the key. Never sees
   * the key or the URL's query.
   */
  onRateLimit?: (reading: RateLimitReading) => void;
};

/**
 * Talks to the Riot API. Every request waits for the shared limiter first.
 * The key travels only in the X-Riot-Token header and never appears in URLs
 * or error messages.
 */
export function createRiotClient({
  apiKey,
  region,
  platform = DEFAULT_PLATFORM,
  limiter,
  fetch: fetchFn = globalThis.fetch,
  maxRetries = MAX_RATE_LIMIT_RETRIES,
  defaultRetryAfterSeconds = DEFAULT_RETRY_AFTER_SECONDS,
  onRateLimit,
}: ClientOptions): RiotClient {
  const host = regionalHost(region);
  const leagueHost = platformHost(platform);

  /**
   * One GET. Account and match calls use the regional host, league calls the
   * platform host; both wait for the same limiter, so the page never sends
   * more than the key's limit whichever host it asks.
   */
  async function request(path: string, base: string = host): Promise<unknown> {
    for (let attempt = 0; ; attempt++) {
      await limiter.acquire();

      let response: Response;
      try {
        response = await fetchFn(`${base}${path}`, {
          headers: { "X-Riot-Token": apiKey, Accept: "application/json" },
          cache: "no-store",
        });
      } catch {
        // The original error can echo request details, so it is not passed on.
        throw new RiotUnavailableError("Could not reach Riot (network error).");
      }

      if (onRateLimit) {
        try {
          onRateLimit(readRateLimitHeaders(response.headers, base, response.status));
        } catch {
          // A faulty hook must not break the request.
        }
      }

      if (response.ok) {
        try {
          return await response.json();
        } catch {
          throw new RiotResponseError("Riot sent a response that is not JSON.", response.status);
        }
      }

      const riotMessage = await readRiotMessage(response);

      if (response.status === 429) {
        const retryAfter = parseRetryAfter(
          response.headers.get("Retry-After"),
          defaultRetryAfterSeconds,
        );
        if (attempt >= maxRetries) throw new RiotRateLimitedError(retryAfter);
        limiter.pauseFor(retryAfter * 1000);
        continue;
      }
      if (response.status === 404) {
        throw new RiotNotFoundError(`Riot answered 404 for ${describePath(path)}.`, riotMessage);
      }
      if (response.status === 401 || response.status === 403) {
        logKeyProblem(`Riot answered ${response.status}: the API key is missing, wrong, or expired.`, KEY_PROBLEM_LOG_INTERVAL_MS);
        throw new RiotKeyError(
          `Riot answered ${response.status}: the API key is missing, wrong, or expired.`,
          response.status,
        );
      }
      if (response.status >= 500) {
        throw new RiotUnavailableError(`Riot answered ${response.status}.`, response.status);
      }
      throw new RiotResponseError(`Riot answered ${response.status}.`, response.status);
    }
  }

  return {
    async getAccountByRiotId(gameName, tagLine) {
      const body = await request(
        `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`,
      );
      if (!isAccount(body)) throw new RiotResponseError("Account response has an unexpected shape.");
      return { puuid: body.puuid, gameName: body.gameName, tagLine: body.tagLine };
    },

    async getAccountByPuuid(puuid) {
      const body = await request(`/riot/account/v1/accounts/by-puuid/${encodeURIComponent(puuid)}`);
      if (!isRecord(body) || typeof body.puuid !== "string") {
        throw new RiotResponseError("Account response has an unexpected shape.");
      }
      const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);
      return { puuid: body.puuid, gameName: text(body.gameName), tagLine: text(body.tagLine) };
    },

    async getMatchIds(puuid, { start, count, startTime, endTime }) {
      const query = new URLSearchParams({ start: String(start), count: String(count) });
      if (startTime !== undefined) query.set("startTime", String(Math.floor(startTime)));
      if (endTime !== undefined) query.set("endTime", String(Math.floor(endTime)));
      const body = await request(
        `/tft/match/v1/matches/by-puuid/${encodeURIComponent(puuid)}/ids?${query}`,
      );
      if (!Array.isArray(body) || !body.every((id) => typeof id === "string")) {
        throw new RiotResponseError("Match ID list has an unexpected shape.");
      }
      return body;
    },

    async getMatch(matchId) {
      const body = await request(`/tft/match/v1/matches/${encodeURIComponent(matchId)}`);
      if (!isMatch(body)) throw new RiotResponseError("Match response has an unexpected shape.");
      return body;
    },

    async getLeagueEntries(puuid) {
      const body = await request(`/tft/league/v1/by-puuid/${encodeURIComponent(puuid)}`, leagueHost);
      if (!Array.isArray(body)) throw new RiotResponseError("League response has an unexpected shape.");
      return body.flatMap((entry) => {
        const parsed = toLeagueEntry(entry);
        return parsed ? [parsed] : [];
      });
    },

    async getApexLeague(tier, queue = RANKED_QUEUE_TYPE) {
      const query = new URLSearchParams({ queue });
      const body = await request(`/tft/league/v1/${tier.toLowerCase()}?${query}`, leagueHost);
      if (!isRecord(body) || !Array.isArray(body.entries)) {
        throw new RiotResponseError("League list has an unexpected shape.");
      }
      const listTier = typeof body.tier === "string" && body.tier ? body.tier.toUpperCase() : tier;
      return toLadderEntries(body.entries, listTier);
    },

    async getLeagueEntriesPage(tier, division, page, queue = RANKED_QUEUE_TYPE) {
      if (!Number.isInteger(page) || page < 1) throw new RangeError(`page must be 1 or more, got ${page}`);
      const query = new URLSearchParams({ queue, page: String(page) });
      const body = await request(`/tft/league/v1/entries/${tier}/${division}?${query}`, leagueHost);
      if (!Array.isArray(body)) throw new RiotResponseError("League entries page has an unexpected shape.");
      return toLadderEntries(body, tier);
    },
  };
}

/** Ladder entries with a PUUID; anything else is dropped. Tier falls back to the list's. */
function toLadderEntries(values: unknown[], fallbackTier: string): RiotLadderEntryDto[] {
  return values.flatMap((value) => {
    if (!isRecord(value) || typeof value.puuid !== "string" || !value.puuid) return [];
    const tier = typeof value.tier === "string" && value.tier ? value.tier.toUpperCase() : fallbackTier;
    const rank = typeof value.rank === "string" && value.rank ? value.rank : null;
    const lp = typeof value.leaguePoints === "number" && Number.isFinite(value.leaguePoints) ? value.leaguePoints : 0;
    return [{ puuid: value.puuid, tier, rank, leaguePoints: lp }];
  });
}

function parseRetryAfter(header: string | null, fallback: number): number {
  const seconds = header === null ? Number.NaN : Number(header);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : fallback;
}

/** Riot errors look like {"status":{"status_code":404,"message":"..."}}. */
async function readRiotMessage(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.json();
    const message = (body as { status?: { message?: unknown } } | null)?.status?.message;
    return typeof message === "string" ? message : undefined;
  } catch {
    return undefined;
  }
}

/** Path without the query string, for log messages. Never includes the key. */
function describePath(path: string): string {
  return path.split("?")[0];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAccount(value: unknown): value is RiotAccountDto {
  return (
    isRecord(value) &&
    typeof value.puuid === "string" &&
    typeof value.gameName === "string" &&
    typeof value.tagLine === "string"
  );
}

/** Keeps the fields the app reads. An entry without a queue type is dropped; the rest are optional (turbo entries have no tier). */
function toLeagueEntry(value: unknown): RiotLeagueEntryDto | null {
  if (!isRecord(value) || typeof value.queueType !== "string") return null;
  const text = (v: unknown) => (typeof v === "string" && v ? v : null);
  const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);
  return {
    queueType: value.queueType,
    tier: text(value.tier),
    rank: text(value.rank),
    leaguePoints: count(value.leaguePoints),
    wins: count(value.wins),
    losses: count(value.losses),
  };
}

function isMatch(value: unknown): value is RiotMatchDto {
  if (!isRecord(value) || !isRecord(value.metadata) || !isRecord(value.info)) return false;
  const { metadata, info } = value;
  return (
    typeof metadata.match_id === "string" &&
    typeof info.game_datetime === "number" &&
    typeof info.queue_id === "number" &&
    typeof info.tft_set_number === "number" &&
    Array.isArray(info.participants) &&
    info.participants.every(
      (p) =>
        isRecord(p) &&
        typeof p.puuid === "string" &&
        typeof p.placement === "number" &&
        typeof p.level === "number" &&
        typeof p.last_round === "number" &&
        Array.isArray(p.units) &&
        Array.isArray(p.traits),
    )
  );
}

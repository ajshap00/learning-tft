import { regionalHost, type RiotRegion } from "@/config/regions";
import { DEFAULT_RETRY_AFTER_SECONDS, MAX_RATE_LIMIT_RETRIES } from "@/config/riot";
import {
  RiotKeyError,
  RiotNotFoundError,
  RiotRateLimitedError,
  RiotResponseError,
  RiotUnavailableError,
} from "./errors";
import type { RateLimiter } from "./rateLimiter";
import type { RiotAccountDto, RiotAccountNameDto, RiotMatchDto } from "./types";

export type RiotClient = {
  getAccountByRiotId(gameName: string, tagLine: string): Promise<RiotAccountDto>;
  /** The account's CURRENT Riot ID. Name and tag are null when Riot leaves them out. */
  getAccountByPuuid(puuid: string): Promise<RiotAccountNameDto>;
  getMatchIds(puuid: string, page: { start: number; count: number }): Promise<string[]>;
  getMatch(matchId: string): Promise<RiotMatchDto>;
};

type ClientOptions = {
  apiKey: string;
  region: RiotRegion;
  limiter: RateLimiter;
  fetch?: typeof fetch;
  maxRetries?: number;
  defaultRetryAfterSeconds?: number;
};

/**
 * Talks to the Riot API. Every request waits for the shared limiter first.
 * The key travels only in the X-Riot-Token header and never appears in URLs
 * or error messages.
 */
export function createRiotClient({
  apiKey,
  region,
  limiter,
  fetch: fetchFn = globalThis.fetch,
  maxRetries = MAX_RATE_LIMIT_RETRIES,
  defaultRetryAfterSeconds = DEFAULT_RETRY_AFTER_SECONDS,
}: ClientOptions): RiotClient {
  const host = regionalHost(region);

  async function request(path: string): Promise<unknown> {
    for (let attempt = 0; ; attempt++) {
      await limiter.acquire();

      let response: Response;
      try {
        response = await fetchFn(`${host}${path}`, {
          headers: { "X-Riot-Token": apiKey, Accept: "application/json" },
          cache: "no-store",
        });
      } catch {
        // The original error can echo request details, so it is not passed on.
        throw new RiotUnavailableError("Could not reach Riot (network error).");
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

    async getMatchIds(puuid, { start, count }) {
      const query = new URLSearchParams({ start: String(start), count: String(count) });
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
  };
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

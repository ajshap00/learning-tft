/**
 * Errors thrown by the Riot client. Messages are for logs and never contain
 * the API key. Player-facing text comes from publicRiotError().
 */

export type RiotErrorCode = "not-found" | "key" | "rate-limited" | "unavailable" | "response";

export abstract class RiotError extends Error {
  abstract readonly code: RiotErrorCode;
}

/** 404: the Riot ID, PUUID, or match does not exist. */
export class RiotNotFoundError extends RiotError {
  readonly code = "not-found";
  constructor(
    message = "Riot could not find what was asked for.",
    readonly riotMessage?: string,
  ) {
    super(message);
    this.name = "RiotNotFoundError";
  }
}

/** 401 or 403: the API key is missing, invalid, or expired. */
export class RiotKeyError extends RiotError {
  readonly code = "key";
  constructor(
    message = "Riot rejected the API key. It is missing, wrong, or expired.",
    readonly status?: number,
  ) {
    super(message);
    this.name = "RiotKeyError";
  }
}

/** 429 from Riot, or the local limiter would have to wait too long. */
export class RiotRateLimitedError extends RiotError {
  readonly code = "rate-limited";
  constructor(
    readonly retryAfterSeconds: number,
    message = `Too many Riot requests. Try again in about ${retryAfterSeconds} seconds.`,
  ) {
    super(message);
    this.name = "RiotRateLimitedError";
  }
}

/** 5xx, or the request never reached Riot. */
export class RiotUnavailableError extends RiotError {
  readonly code = "unavailable";
  constructor(
    message = "Riot's servers did not answer.",
    readonly status?: number,
  ) {
    super(message);
    this.name = "RiotUnavailableError";
  }
}

/** Riot answered, but not with the shape the app expects. */
export class RiotResponseError extends RiotError {
  readonly code = "response";
  constructor(
    message = "Riot sent an answer the app did not expect.",
    readonly status?: number,
  ) {
    super(message);
    this.name = "RiotResponseError";
  }
}

let lastKeyProblemLog = Number.NEGATIVE_INFINITY;

/**
 * One server log line when Riot rejects the key or none is set, at most once
 * per interval (config/riot.ts). Many page lookups swallow Riot errors and
 * fall back quietly, so this is where an expired key shows up. Only the
 * status or reason is logged: never the key, a URL or a player ID.
 */
export function logKeyProblem(detail: string, intervalMs: number, now: number = Date.now()): boolean {
  if (now - lastKeyProblemLog < intervalMs) return false;
  lastKeyProblemLog = now;
  console.error(`[riot] ${detail} Replace RIOT_API_KEY (see docs/technical-spec.md, "Riot access").`);
  return true;
}

export function isRiotError(error: unknown): error is RiotError {
  return error instanceof RiotError;
}

export type PublicError = {
  code: RiotErrorCode | "unknown";
  /** HTTP status for the app's own API response. */
  status: number;
  /** Plain-language message for the player. */
  message: string;
  retryAfterSeconds?: number;
};

/** Turn any error into a safe, plain-language message for the player. */
export function publicRiotError(error: unknown): PublicError {
  if (!isRiotError(error)) {
    return {
      code: "unknown",
      status: 500,
      message: "Something went wrong on our side. Please try again in a minute.",
    };
  }
  switch (error.code) {
    case "not-found":
      return {
        code: "not-found",
        status: 404,
        message:
          "We couldn't find that Riot ID. Check the spelling and the part after the #, then try again.",
      };
    case "key":
      return {
        code: "key",
        status: 503,
        message: "Riot data is unavailable right now. This is on our side, not yours. Please try again later.",
      };
    case "rate-limited": {
      const seconds = (error as RiotRateLimitedError).retryAfterSeconds;
      return {
        code: "rate-limited",
        status: 429,
        message: `Riot is getting a lot of requests right now. Please wait about ${formatWait(seconds)} and try again.`,
        retryAfterSeconds: seconds,
      };
    }
    case "unavailable":
      return {
        code: "unavailable",
        status: 503,
        message: "Riot's servers aren't answering right now. Please try again in a few minutes.",
      };
    case "response":
      return {
        code: "response",
        status: 502,
        message: "Riot sent back something we didn't expect. Please try again later.",
      };
  }
}

export function formatWait(seconds: number): string {
  if (seconds < 60) return seconds <= 1 ? "a second" : `${Math.ceil(seconds)} seconds`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "a minute" : `${minutes} minutes`;
}

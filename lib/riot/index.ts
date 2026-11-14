import "server-only";

import { getRiotPlatform, getRiotRegion, type RiotRegion } from "@/config/regions";
import { KEY_PROBLEM_LOG_INTERVAL_MS, MAX_LIMITER_WAIT_MS, RATE_LIMIT_WINDOWS } from "@/config/riot";
import { createNameCache, type NameCache } from "./accountNames";
import { createRiotClient, type RiotClient } from "./client";
import { logKeyProblem, RiotKeyError } from "./errors";
import { RateLimiter } from "./rateLimiter";

/**
 * Server-only entry to the Riot API. This is the only file that reads
 * RIOT_API_KEY. The limiter lives on globalThis so that dev-mode hot reload
 * keeps one limiter per region instead of creating a fresh one each time.
 *
 * Note: "shared" means shared inside one server process. Several server
 * copies (for example on Vercel) would each have their own limiter.
 */

type RiotGlobals = { limiters: Map<RiotRegion, RateLimiter>; names?: NameCache };

const globals = globalThis as typeof globalThis & { __learningTftRiot?: RiotGlobals };

function limiterFor(region: RiotRegion): RateLimiter {
  globals.__learningTftRiot ??= { limiters: new Map() };
  const { limiters } = globals.__learningTftRiot;
  let limiter = limiters.get(region);
  if (!limiter) {
    limiter = new RateLimiter({ windows: RATE_LIMIT_WINDOWS, maxWaitMs: MAX_LIMITER_WAIT_MS });
    limiters.set(region, limiter);
  }
  return limiter;
}

/** The Riot client for the configured region. Throws RiotKeyError when no key is set. */
export function getRiotClient(region: RiotRegion = getRiotRegion()): RiotClient {
  const apiKey = process.env.RIOT_API_KEY?.trim();
  if (!apiKey) {
    logKeyProblem("RIOT_API_KEY is not set.", KEY_PROBLEM_LOG_INTERVAL_MS);
    throw new RiotKeyError("RIOT_API_KEY is not set.");
  }
  // League calls go to the platform host (RIOT_PLATFORM) through this same limiter.
  return createRiotClient({ apiKey, region, platform: getRiotPlatform(), limiter: limiterFor(region) });
}

/** The one in-memory cache of current Riot IDs for this server process (lib/riot/accountNames.ts). */
export function getNameCache(): NameCache {
  globals.__learningTftRiot ??= { limiters: new Map() };
  globals.__learningTftRiot.names ??= createNameCache();
  return globals.__learningTftRiot.names;
}

export { publicRiotError, isRiotError } from "./errors";
export type { RiotClient } from "./client";

/**
 * Riot API limits and sync settings. Change numbers here, not in lib/riot.
 */

/** Development and personal keys: 20 requests per second and 100 per 2 minutes, per region. */
export const RATE_LIMIT_WINDOWS = [
  { limit: 20, windowMs: 1_000 },
  { limit: 100, windowMs: 120_000 },
] as const;

/**
 * Longest a single request may wait for the rate limiter before giving up.
 * A web request should not hang for minutes; the player is told to try later.
 */
export const MAX_LIMITER_WAIT_MS = 10_000;

/** How many times to retry a request that Riot answered with 429. */
export const MAX_RATE_LIMIT_RETRIES = 2;

/** A missing, wrong or expired key is logged at most this often per server process, so page views do not flood the log. */
export const KEY_PROBLEM_LOG_INTERVAL_MS = 60_000;

/** Wait used when a 429 response has no Retry-After header. */
export const DEFAULT_RETRY_AFTER_SECONDS = 2;

/**
 * Riot's public static data and pictures. Set files are downloaded from here,
 * and unit and item pictures load from here (allowed in next.config.ts).
 */
export const DATA_DRAGON_BASE_URL = "https://ddragon.leagueoflegends.com";

/** Number of most recent match IDs asked for on each sync. */
export const SYNC_PAGE_SIZE = 20;

/** A player can sync at most once per this period. */
export const SYNC_COOLDOWN_MS = 120_000;

/**
 * Queues shown in the match list, by their name in Data Dragon's
 * tft-queues.json. Matched by name, not queueType: queueType would let
 * special modes that reuse NORMAL_TFT through.
 */
export const STANDARD_QUEUE_NAMES = ["NORMAL", "RANKED"] as const;

/**
 * Extra queue IDs to treat as standard, for queues that Data Dragon does not
 * list yet. Add an ID here by hand once its mode is known.
 */
export const EXTRA_STANDARD_QUEUE_IDS: readonly number[] = [];

/**
 * How long a player's stored league entry (rank) is used before Riot is asked
 * again. Ranks are fetched only when a page that shows them is opened.
 */
export const LEAGUE_CACHE_MAX_AGE_MS = 60 * 60_000;

/** The league queue whose tier the app shows (standard ranked, not Double Up or Hyper Roll). */
export const RANKED_QUEUE_TYPE = "RANKED_TFT";

/** Tiers that have no divisions (Riot still sends "I"). */
export const APEX_TIERS: readonly string[] = ["MASTER", "GRANDMASTER", "CHALLENGER"];

/**
 * Sample collector (milestone 4b, scripts/collect-sample.ts). It shares the
 * key with the website, so it keeps well under the key's 100 per 2 minutes:
 * these windows leave about 30 requests every 2 minutes for players' syncs.
 */
export const COLLECTOR_RATE_LIMIT_WINDOWS = [
  { limit: 15, windowMs: 1_000 },
  { limit: 70, windowMs: 120_000 },
] as const;

/** A collector request may wait this long for its own limiter (a long job, not a web page). */
export const COLLECTOR_MAX_LIMITER_WAIT_MS = 5 * 60_000;

/** 429 retries per collector request (each waits Riot's Retry-After). */
export const COLLECTOR_MAX_RATE_LIMIT_RETRIES = 5;

/**
 * Share of the key's app limit the collector leaves free judged by Riot's
 * own counters (X-App-Rate-Limit-Count), which include the website's calls.
 * Past it the collector pauses for a whole window.
 */
export const COLLECTOR_HEADROOM_SHARE = 0.15;

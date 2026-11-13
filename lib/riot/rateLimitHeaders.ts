/**
 * Riot's rate-limit headers, read after each answer. Riot sends the key's
 * limits and its current counts per window, for example
 *   X-App-Rate-Limit: 100:120,20:1        (100 per 120 s, 20 per 1 s)
 *   X-App-Rate-Limit-Count: 9:120,1:1     (9 used in the 120 s window ...)
 * The counts include every process that shares the key (the website on
 * Vercel and a collector run), which our own in-process limiter cannot see.
 */

export type RateWindowReading = { limit: number; windowSeconds: number; count: number | null };

export type RateLimitReading = {
  /** Base address the request went to (no path, no query, no key). */
  host: string;
  status: number;
  app: RateWindowReading[];
  method: RateWindowReading[];
};

/** "100:120,20:1" into a map of window seconds to value (120 → 100, 1 → 20); bad parts are skipped. */
function parsePairs(header: string | null): Map<number, number> {
  const pairs = new Map<number, number>();
  if (!header) return pairs;
  for (const part of header.split(",")) {
    const [value, seconds] = part.trim().split(":").map(Number);
    if (Number.isFinite(value) && Number.isFinite(seconds) && value >= 0 && seconds > 0) pairs.set(seconds, value);
  }
  return pairs;
}

function windows(limitHeader: string | null, countHeader: string | null): RateWindowReading[] {
  const limits = parsePairs(limitHeader);
  const counts = parsePairs(countHeader);
  return [...limits].map(([windowSeconds, limit]) => ({ limit, windowSeconds, count: counts.get(windowSeconds) ?? null }));
}

export function readRateLimitHeaders(headers: Headers, host: string, status: number): RateLimitReading {
  return {
    host,
    status,
    app: windows(headers.get("X-App-Rate-Limit"), headers.get("X-App-Rate-Limit-Count")),
    method: windows(headers.get("X-Method-Rate-Limit"), headers.get("X-Method-Rate-Limit-Count")),
  };
}

/**
 * How long to hold off so the key's app limit keeps `reserve` (a share, 0..1)
 * free for others, judged from one reading. 0 when there is room. When a
 * window is past (1 - reserve) full, wait a whole window: Riot does not say
 * when its oldest counted request leaves the window, so this errs long.
 */
export function headroomWaitMs(reading: RateLimitReading, reserve: number): number {
  let wait = 0;
  for (const { limit, windowSeconds, count } of reading.app) {
    if (count === null || limit <= 0) continue;
    if (count >= limit * (1 - reserve)) wait = Math.max(wait, windowSeconds * 1000);
  }
  return wait;
}

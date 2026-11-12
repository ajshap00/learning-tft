import type { RiotClient } from "./client";

/**
 * Current Riot IDs for PUUIDs, looked up through the Riot client (and so the
 * shared rate limiter) and kept only in memory for a short while. Used to
 * name the other players in a game's lobby when the player opens it: nothing
 * is written to the database, and only the CURRENT name is ever shown (Riot's
 * policy forbids showing past Riot IDs). Names are never logged.
 */

export type CurrentName = { gameName: string; tagLine: string | null };

/** How long a looked-up name is reused before asking Riot again. */
export const NAME_CACHE_TTL_MS = 12 * 60_000;
/** Most names kept at once; the oldest go first. */
export const NAME_CACHE_MAX = 500;

type Entry = { expires: number; value: Promise<CurrentName | null> };

export type NameCache = {
  /** Current names for these PUUIDs (null where Riot gave none or the lookup failed). */
  lookup(client: RiotClient, puuids: string[]): Promise<Map<string, CurrentName | null>>;
  size(): number;
};

export function createNameCache({
  ttlMs = NAME_CACHE_TTL_MS,
  maxSize = NAME_CACHE_MAX,
  now = Date.now,
}: { ttlMs?: number; maxSize?: number; now?: () => number } = {}): NameCache {
  const entries = new Map<string, Entry>();

  function fetchOne(client: RiotClient, puuid: string): Promise<CurrentName | null> {
    const hit = entries.get(puuid);
    if (hit && hit.expires > now()) return hit.value;
    entries.delete(puuid);

    const value = client.getAccountByPuuid(puuid).then(
      (account) => (account.gameName ? { gameName: account.gameName, tagLine: account.tagLine } : null),
      () => {
        // A failed lookup (expired key, Riot down, unknown PUUID) is not kept,
        // so the next open tries again. The error itself is not passed on.
        entries.delete(puuid);
        return null;
      },
    );
    entries.set(puuid, { expires: now() + ttlMs, value });
    while (entries.size > maxSize) {
      const oldest = entries.keys().next().value;
      if (oldest === undefined) break;
      entries.delete(oldest);
    }
    return value;
  }

  return {
    async lookup(client, puuids) {
      const unique = [...new Set(puuids.filter(Boolean))];
      const names = await Promise.all(unique.map((puuid) => fetchOne(client, puuid)));
      return new Map(unique.map((puuid, i) => [puuid, names[i]]));
    },
    size: () => entries.size,
  };
}

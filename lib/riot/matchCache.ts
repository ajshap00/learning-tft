import type { RiotClient } from "./client";
import { RiotRateLimitedError } from "./errors";
import type { RiotMatchDto } from "./types";

/** Where finished matches are kept: the database in the app, a Map in tests. */
export interface MatchCache {
  getMany(ids: string[]): Promise<Map<string, RiotMatchDto>>;
  put(match: RiotMatchDto): Promise<void>;
}

export type CachedMatchesResult = {
  matches: Map<string, RiotMatchDto>;
  fromCache: string[];
  fetched: string[];
  /** Set when the rate limit stopped fetching before every match arrived. */
  stoppedEarly?: RiotRateLimitedError;
};

/**
 * Returns the asked-for matches, checking the cache before any Riot call.
 * Only missing matches are fetched, and each one is stored as soon as it
 * arrives, so a sync cut short keeps what it already got.
 */
export async function getMatchesCached(
  ids: string[],
  {
    cache,
    client,
    prepare = (match) => match,
  }: {
    cache: MatchCache;
    client: RiotClient;
    /** Applied to a fetched match before it is stored (for example, removing names). */
    prepare?: (match: RiotMatchDto) => RiotMatchDto;
  },
): Promise<CachedMatchesResult> {
  const unique = [...new Set(ids)];
  const matches = await cache.getMany(unique);
  const fromCache = unique.filter((id) => matches.has(id));
  const fetched: string[] = [];

  for (const id of unique) {
    if (matches.has(id)) continue;
    let match: RiotMatchDto;
    try {
      match = prepare(await client.getMatch(id));
    } catch (error) {
      if (error instanceof RiotRateLimitedError) {
        return { matches, fromCache, fetched, stoppedEarly: error };
      }
      throw error;
    }
    await cache.put(match);
    matches.set(id, match);
    fetched.push(id);
  }

  return { matches, fromCache, fetched };
}

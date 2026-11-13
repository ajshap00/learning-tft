import { APEX_TIERS, LEAGUE_CACHE_MAX_AGE_MS, RANKED_QUEUE_TYPE } from "@/config/riot";
import type { RiotClient } from "./client";
import type { RiotLeagueEntryDto } from "./types";

/**
 * Players' league entries (their CURRENT rank), looked up through the Riot
 * client (and so the shared rate limiter) and kept in the database for
 * LEAGUE_CACHE_MAX_AGE_MS. Only asked for when a page that shows ranks is
 * opened, never on a schedule. A lookup that fails is not stored, so the next
 * open tries again; an empty answer (unranked) is stored like any other.
 */

/** Where league entries are kept: the database in the app, a Map in tests. */
export interface LeagueStore {
  getMany(puuids: string[]): Promise<Map<string, { entries: RiotLeagueEntryDto[]; fetchedAt: Date }>>;
  put(puuid: string, entries: RiotLeagueEntryDto[], fetchedAt: Date): Promise<void>;
}

/**
 * Entries per PUUID: fresh stored ones as they are, the rest asked from Riot.
 * When Riot cannot answer, an older stored copy is used; with none the value
 * is null ("couldn't look it up"), which is not the same as unranked (an
 * empty list). Never rejects because of Riot or the store.
 */
export async function getLeagueEntriesCached(
  puuids: string[],
  {
    store,
    client,
    now = () => new Date(),
    maxAgeMs = LEAGUE_CACHE_MAX_AGE_MS,
  }: { store: LeagueStore; client: RiotClient | null; now?: () => Date; maxAgeMs?: number },
): Promise<Map<string, RiotLeagueEntryDto[] | null>> {
  const unique = [...new Set(puuids.filter(Boolean))];
  const stored = await store.getMany(unique).catch(() => new Map<string, { entries: RiotLeagueEntryDto[]; fetchedAt: Date }>());
  const at = now();
  const result = new Map<string, RiotLeagueEntryDto[] | null>();

  await Promise.all(
    unique.map(async (puuid) => {
      const hit = stored.get(puuid);
      if (hit && at.getTime() - hit.fetchedAt.getTime() < maxAgeMs) {
        result.set(puuid, hit.entries);
        return;
      }
      if (!client) {
        result.set(puuid, hit?.entries ?? null);
        return;
      }
      try {
        const entries = await client.getLeagueEntries(puuid);
        result.set(puuid, entries);
        await store.put(puuid, entries, at).catch(() => undefined);
      } catch {
        // Expired key, rate limit, Riot down: keep any older copy. The error is not passed on.
        result.set(puuid, hit?.entries ?? null);
      }
    }),
  );
  return result;
}

/** A player's standard ranked standing, ready to show. */
export type RankedStanding =
  | { kind: "ranked"; tier: string; division: string | null; leaguePoints: number; games: number | null }
  | { kind: "unranked" };

/**
 * The standing in standard ranked (RANKED_TFT) from a player's entries, or
 * unranked when there is no such entry or it has no tier. Master and above
 * have no division. `games` is wins plus losses (ranked games this set); the
 * two are not used apart, because Riot's description of `wins` (first places)
 * does not match the live numbers.
 */
export function rankedStanding(entries: RiotLeagueEntryDto[]): RankedStanding {
  const entry = entries.find((e) => e.queueType === RANKED_QUEUE_TYPE && e.tier);
  if (!entry?.tier) return { kind: "unranked" };
  const tier = entry.tier.toUpperCase();
  const games = entry.wins !== null && entry.losses !== null ? entry.wins + entry.losses : null;
  return {
    kind: "ranked",
    tier,
    division: APEX_TIERS.includes(tier) ? null : entry.rank,
    leaguePoints: entry.leaguePoints ?? 0,
    games,
  };
}

/** "Master", "Gold" ... from Riot's upper-case tier. */
export function tierName(tier: string): string {
  return tier.charAt(0) + tier.slice(1).toLowerCase();
}

/** "Gold II · 45 LP", "Master · 134 LP" or "Unranked". */
export function rankLabel(standing: RankedStanding): string {
  if (standing.kind === "unranked") return "Unranked";
  const name = standing.division ? `${tierName(standing.tier)} ${standing.division}` : tierName(standing.tier);
  return `${name} · ${standing.leaguePoints} LP`;
}

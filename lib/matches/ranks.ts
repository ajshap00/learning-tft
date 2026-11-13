import "server-only";

import { getRiotPlatform, RIOT_REGIONS, type RiotRegion } from "@/config/regions";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaLeagueStore } from "@/lib/db/store";
import { getRiotClient, type RiotClient } from "@/lib/riot";
import { getLeagueEntriesCached, rankedStanding, type RankedStanding } from "@/lib/riot/league";
import { allSeats, type LobbyRanks } from "./lobby";

/**
 * Current ranked standings for PUUIDs: stored league entries younger than an
 * hour, the rest asked from Riot through lib/riot (rate limiter included).
 * Null where nothing could be found (no key, expired key, Riot down). Never
 * rejects.
 */
export async function lookupStandings(puuids: string[], region?: string): Promise<Map<string, RankedStanding | null>> {
  try {
    let client: RiotClient | null = null;
    try {
      client = getRiotClient(
        region && (RIOT_REGIONS as readonly string[]).includes(region) ? (region as RiotRegion) : undefined,
      );
    } catch {
      client = null;
    }
    const entries = await getLeagueEntriesCached(puuids, {
      store: createPrismaLeagueStore(getPrisma(), getRiotPlatform()),
      client,
    });
    return new Map([...entries].map(([puuid, list]) => [puuid, list ? rankedStanding(list) : null]));
  } catch {
    return new Map();
  }
}

/** Every lobby player's current standing by place, the viewer included. Started when the game page opens. */
export async function lookupLobbyRanks(raw: unknown, region: string): Promise<LobbyRanks> {
  const seats = allSeats(raw);
  if (seats.length === 0) return {};
  const found = await lookupStandings(seats.map((s) => s.puuid), region);
  return Object.fromEntries(seats.map((s) => [s.placement, found.get(s.puuid) ?? null]));
}

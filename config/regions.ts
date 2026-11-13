/**
 * Riot routing values. Version 1 supports NA only, but both values come from
 * the environment so more regions can be added later without code changes.
 *
 * - region: regional host used for account lookups and TFT match data.
 * - platform: platform host used for League (rank) endpoints (tft-league-v1).
 */

export const RIOT_REGIONS = ["americas", "europe", "asia", "sea"] as const;
export type RiotRegion = (typeof RIOT_REGIONS)[number];

export const DEFAULT_REGION: RiotRegion = "americas";
export const DEFAULT_PLATFORM = "na1";

function isRiotRegion(value: string): value is RiotRegion {
  return (RIOT_REGIONS as readonly string[]).includes(value);
}

export function getRiotRegion(env: Record<string, string | undefined> = process.env): RiotRegion {
  const value = env.RIOT_REGION?.trim().toLowerCase();
  return value && isRiotRegion(value) ? value : DEFAULT_REGION;
}

export function getRiotPlatform(env: Record<string, string | undefined> = process.env): string {
  const value = env.RIOT_PLATFORM?.trim().toLowerCase();
  return value && /^[a-z0-9]+$/.test(value) ? value : DEFAULT_PLATFORM;
}

/** Base address for a regional Riot host, for example https://americas.api.riotgames.com */
export function regionalHost(region: RiotRegion): string {
  return `https://${region}.api.riotgames.com`;
}

/** Base address for a platform Riot host, for example https://na1.api.riotgames.com */
export function platformHost(platform: string): string {
  return `https://${platform}.api.riotgames.com`;
}

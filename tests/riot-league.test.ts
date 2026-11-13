import { describe, expect, it, vi } from "vitest";
import { RATE_LIMIT_WINDOWS } from "@/config/riot";
import { createRiotClient, type RiotClient } from "@/lib/riot/client";
import { RiotKeyError, RiotResponseError } from "@/lib/riot/errors";
import { getLeagueEntriesCached, rankLabel, rankedStanding, type LeagueStore } from "@/lib/riot/league";
import { RateLimiter } from "@/lib/riot/rateLimiter";
import type { RiotLeagueEntryDto } from "@/lib/riot/types";
import { createFakeClock } from "./helpers/fakeClock";

const API_KEY = "RGAPI-test-0000-secret-key";

/** The live answer's shape (2026-11-13), with made-up numbers. */
const liveEntry = {
  puuid: "puuid-1",
  queueType: "RANKED_TFT",
  tier: "GOLD",
  rank: "II",
  leaguePoints: 45,
  wins: 30,
  losses: 20,
  veteran: false,
  inactive: false,
  freshBlood: false,
  hotStreak: true,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function setup(respond: () => Response) {
  const limiter = new RateLimiter({ windows: RATE_LIMIT_WINDOWS, maxWaitMs: 60_000, clock: createFakeClock() });
  const acquire = vi.spyOn(limiter, "acquire");
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return respond();
  });
  const client = createRiotClient({
    apiKey: API_KEY,
    region: "americas",
    platform: "na1",
    limiter,
    fetch: fetchFn as unknown as typeof fetch,
  });
  return { client, calls, acquire };
}

describe("getLeagueEntries", () => {
  it("asks the platform host's tft-league-v1 by-puuid path through the limiter, key in the header only", async () => {
    const { client, calls, acquire } = setup(() => json([liveEntry]));
    const entries = await client.getLeagueEntries("puuid/1");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://na1.api.riotgames.com/tft/league/v1/by-puuid/puuid%2F1");
    expect(calls[0].url).not.toContain(API_KEY);
    expect((calls[0].init?.headers as Record<string, string>)["X-Riot-Token"]).toBe(API_KEY);
    expect(acquire).toHaveBeenCalledTimes(1);
    expect(entries).toEqual([
      { queueType: "RANKED_TFT", tier: "GOLD", rank: "II", leaguePoints: 45, wins: 30, losses: 20 },
    ]);
  });

  it("keeps an empty list (unranked) and a turbo entry without a tier", async () => {
    const { client } = setup(() => json([]));
    expect(await client.getLeagueEntries("p")).toEqual([]);
    const turbo = setup(() => json([{ queueType: "RANKED_TFT_TURBO", ratedTier: "BLUE", ratedRating: 1200, wins: 3, losses: 9 }]));
    expect(await turbo.client.getLeagueEntries("p")).toEqual([
      { queueType: "RANKED_TFT_TURBO", tier: null, rank: null, leaguePoints: null, wins: 3, losses: 9 },
    ]);
  });

  it("rejects an answer that is not a list, and a 401 as a key error without the key in the message", async () => {
    await expect(setup(() => json({ queueType: "RANKED_TFT" })).client.getLeagueEntries("p")).rejects.toBeInstanceOf(
      RiotResponseError,
    );
    const error = await setup(() => json({ status: { status_code: 401, message: "Unauthorized" } }, 401))
      .client.getLeagueEntries("p")
      .catch((e: Error) => e);
    expect(error).toBeInstanceOf(RiotKeyError);
    expect((error as Error).message).not.toContain(API_KEY);
  });
});

function memoryStore(initial: Record<string, { entries: RiotLeagueEntryDto[]; fetchedAt: Date }> = {}) {
  const rows = new Map(Object.entries(initial));
  const store: LeagueStore = {
    async getMany(puuids) {
      return new Map(puuids.flatMap((p) => (rows.has(p) ? [[p, rows.get(p)!] as const] : [])));
    },
    async put(puuid, entries, fetchedAt) {
      rows.set(puuid, { entries, fetchedAt });
    },
  };
  return { store, rows };
}

const gold: RiotLeagueEntryDto = { queueType: "RANKED_TFT", tier: "GOLD", rank: "II", leaguePoints: 45, wins: 30, losses: 20 };
const plat: RiotLeagueEntryDto = { ...gold, tier: "PLATINUM", rank: "IV", leaguePoints: 0 };

function fakeClient(answer: (puuid: string) => Promise<RiotLeagueEntryDto[]>) {
  const getLeagueEntries = vi.fn(answer);
  return { client: { getLeagueEntries } as unknown as RiotClient, getLeagueEntries };
}

describe("getLeagueEntriesCached", () => {
  const now = new Date("2026-11-13T12:00:00Z");
  const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

  it("uses fresh stored entries without asking Riot", async () => {
    const { store } = memoryStore({ a: { entries: [gold], fetchedAt: minutesAgo(10) } });
    const { client, getLeagueEntries } = fakeClient(async () => [plat]);
    const result = await getLeagueEntriesCached(["a", "a"], { store, client, now: () => now });
    expect(getLeagueEntries).not.toHaveBeenCalled();
    expect(result.get("a")).toEqual([gold]);
  });

  it("asks Riot again once the stored copy is older than the window, and stores the answer", async () => {
    const { store, rows } = memoryStore({ a: { entries: [gold], fetchedAt: minutesAgo(61) } });
    const { client, getLeagueEntries } = fakeClient(async () => [plat]);
    const result = await getLeagueEntriesCached(["a"], { store, client, now: () => now });
    expect(getLeagueEntries).toHaveBeenCalledWith("a");
    expect(result.get("a")).toEqual([plat]);
    expect(rows.get("a")).toEqual({ entries: [plat], fetchedAt: now });
  });

  it("stores unranked (an empty list) so it is not asked again within the window", async () => {
    const { store, rows } = memoryStore();
    const { client } = fakeClient(async () => []);
    const result = await getLeagueEntriesCached(["b"], { store, client, now: () => now });
    expect(result.get("b")).toEqual([]);
    expect(rows.get("b")?.entries).toEqual([]);
  });

  it("keeps an older copy when Riot fails, gives null with none, and stores nothing", async () => {
    const { store, rows } = memoryStore({ a: { entries: [gold], fetchedAt: minutesAgo(300) } });
    const { client } = fakeClient(async () => {
      throw new RiotKeyError();
    });
    const result = await getLeagueEntriesCached(["a", "b"], { store, client, now: () => now });
    expect(result.get("a")).toEqual([gold]);
    expect(result.get("b")).toBeNull();
    expect(rows.has("b")).toBe(false);
    expect(rows.get("a")?.fetchedAt).toEqual(minutesAgo(300));
  });

  it("without a client (no key) gives stored copies only", async () => {
    const { store } = memoryStore({ a: { entries: [gold], fetchedAt: minutesAgo(300) } });
    const result = await getLeagueEntriesCached(["a", "b"], { store, client: null, now: () => now });
    expect(result.get("a")).toEqual([gold]);
    expect(result.get("b")).toBeNull();
  });
});

describe("rankedStanding and rankLabel", () => {
  it("reads standard ranked, with games as wins plus losses", () => {
    const standing = rankedStanding([{ ...gold, queueType: "RANKED_TFT_DOUBLE_UP", tier: "DIAMOND" }, gold]);
    expect(standing).toEqual({ kind: "ranked", tier: "GOLD", division: "II", leaguePoints: 45, games: 50 });
    expect(rankLabel(standing)).toBe("Gold II · 45 LP");
  });

  it("drops the division for Master and above", () => {
    const standing = rankedStanding([{ ...gold, tier: "MASTER", rank: "I", leaguePoints: 134 }]);
    expect(rankLabel(standing)).toBe("Master · 134 LP");
  });

  it("is unranked with no standard ranked entry", () => {
    expect(rankedStanding([])).toEqual({ kind: "unranked" });
    expect(rankLabel(rankedStanding([{ ...gold, queueType: "RANKED_TFT_TURBO", tier: null }]))).toBe("Unranked");
  });
});

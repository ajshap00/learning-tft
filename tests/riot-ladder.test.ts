import { describe, expect, it, vi } from "vitest";
import { RATE_LIMIT_WINDOWS } from "@/config/riot";
import { createRiotClient } from "@/lib/riot/client";
import { RiotRateLimitedError, RiotResponseError } from "@/lib/riot/errors";
import { RateLimiter } from "@/lib/riot/rateLimiter";
import { headroomWaitMs, readRateLimitHeaders, type RateLimitReading } from "@/lib/riot/rateLimitHeaders";
import { createFakeClock } from "./helpers/fakeClock";

const API_KEY = "RGAPI-test-0000-secret-key";

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" }, ...init });
}

type Responder = (url: string) => Response;

function setup(responders: Responder[], onRateLimit?: (r: RateLimitReading) => void) {
  const clock = createFakeClock();
  const limiter = new RateLimiter({ windows: RATE_LIMIT_WINDOWS, maxWaitMs: 600_000, clock });
  const urls: string[] = [];
  const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
    urls.push(String(input));
    return responders[Math.min(urls.length - 1, responders.length - 1)](String(input));
  });
  const client = createRiotClient({
    apiKey: API_KEY,
    region: "americas",
    platform: "na1",
    fetch: fetchFn as unknown as typeof fetch,
    limiter,
    maxRetries: 3,
    onRateLimit,
  });
  return { client, urls, clock };
}

// Shapes as seen live on 2026-11-13 (PUUIDs replaced).
const apexBody = {
  tier: "CHALLENGER",
  queue: "RANKED_TFT",
  entries: [
    { puuid: "p1", leaguePoints: 1500, rank: "I", wins: 90, losses: 60, veteran: true, inactive: false, freshBlood: false, hotStreak: false },
    { leaguePoints: 1400, rank: "I" },
  ],
};
const entriesBody = [
  { puuid: "p2", queueType: "RANKED_TFT", tier: "DIAMOND", rank: "I", leaguePoints: 16, wins: 158, losses: 131, veteran: false, inactive: false, freshBlood: false, hotStreak: true },
];

describe("ladder calls", () => {
  it("reads an apex ladder from the platform host, keeping only entries with a PUUID", async () => {
    const { client, urls } = setup([() => json(apexBody)]);
    await expect(client.getApexLeague("CHALLENGER")).resolves.toEqual([
      { puuid: "p1", tier: "CHALLENGER", rank: "I", leaguePoints: 1500 },
    ]);
    expect(urls[0]).toBe("https://na1.api.riotgames.com/tft/league/v1/challenger?queue=RANKED_TFT");
  });

  it("reads one entries page for a tier and division", async () => {
    const { client, urls } = setup([() => json(entriesBody)]);
    await expect(client.getLeagueEntriesPage("DIAMOND", "I", 3)).resolves.toEqual([
      { puuid: "p2", tier: "DIAMOND", rank: "I", leaguePoints: 16 },
    ]);
    expect(urls[0]).toBe("https://na1.api.riotgames.com/tft/league/v1/entries/DIAMOND/I?queue=RANKED_TFT&page=3");
  });

  it("treats an empty page as the end and rejects bad shapes and pages", async () => {
    expect(await setup([() => json([])]).client.getLeagueEntriesPage("EMERALD", "IV", 99)).toEqual([]);
    await expect(setup([() => json({ entries: "x" })]).client.getApexLeague("MASTER")).rejects.toBeInstanceOf(RiotResponseError);
    await expect(setup([() => json({})]).client.getLeagueEntriesPage("EMERALD", "IV", 1)).rejects.toBeInstanceOf(RiotResponseError);
    await expect(setup([() => json([])]).client.getLeagueEntriesPage("EMERALD", "IV", 0)).rejects.toBeInstanceOf(RangeError);
  });

  it("asks for match IDs since a time, in epoch seconds", async () => {
    const { client, urls } = setup([() => json(["NA1_1"])]);
    await client.getMatchIds("p/1", { start: 0, count: 100, startTime: 1_794_000_000.7 });
    expect(urls[0]).toBe(
      "https://americas.api.riotgames.com/tft/match/v1/matches/by-puuid/p%2F1/ids?start=0&count=100&startTime=1794000000",
    );
  });

  it("backs off by Retry-After on a 429 from a ladder call, through the shared limiter", async () => {
    const { client, urls, clock } = setup([
      () => json({ status: { message: "Rate limit exceeded" } }, { status: 429, headers: { "Retry-After": "7" } }),
      () => json(entriesBody),
    ]);
    await expect(client.getLeagueEntriesPage("DIAMOND", "II", 1)).resolves.toHaveLength(1);
    expect(urls).toHaveLength(2);
    expect(clock.now()).toBeGreaterThanOrEqual(7_000);
  });

  it("gives up after the retries and reports rate limited", async () => {
    const { client, urls } = setup([
      () => json({}, { status: 429, headers: { "Retry-After": "1" } }),
    ]);
    await expect(client.getApexLeague("MASTER")).rejects.toBeInstanceOf(RiotRateLimitedError);
    expect(urls).toHaveLength(4);
  });
});

describe("rate-limit headers", () => {
  const headers = new Headers({
    "X-App-Rate-Limit": "100:120,20:1",
    "X-App-Rate-Limit-Count": "9:120,1:1",
    "X-Method-Rate-Limit": "250:10",
    "X-Method-Rate-Limit-Count": "1:10",
  });

  it("parses limits and counts per window", () => {
    expect(readRateLimitHeaders(headers, "https://na1.api.riotgames.com", 200)).toEqual({
      host: "https://na1.api.riotgames.com",
      status: 200,
      app: [
        { limit: 100, windowSeconds: 120, count: 9 },
        { limit: 20, windowSeconds: 1, count: 1 },
      ],
      method: [{ limit: 250, windowSeconds: 10, count: 1 }],
    });
    expect(readRateLimitHeaders(new Headers({ "X-App-Rate-Limit": "junk,5:x" }), "h", 200).app).toEqual([]);
  });

  it("hands every answer's headers to the hook, without the key or query", async () => {
    const readings: RateLimitReading[] = [];
    const { client } = setup([() => json(entriesBody, { headers: headers })], (r) => readings.push(r));
    await client.getLeagueEntriesPage("DIAMOND", "I", 1);
    expect(readings).toHaveLength(1);
    expect(readings[0].app[0]).toEqual({ limit: 100, windowSeconds: 120, count: 9 });
    expect(JSON.stringify(readings)).not.toContain(API_KEY);
    expect(JSON.stringify(readings)).not.toContain("page=");
  });

  it("keeps working when the hook throws", async () => {
    const { client } = setup([() => json(entriesBody)], () => {
      throw new Error("bad hook");
    });
    await expect(client.getLeagueEntriesPage("DIAMOND", "I", 1)).resolves.toHaveLength(1);
  });

  it("asks for a pause only when the key's window is nearly full", () => {
    const reading = (count: number): RateLimitReading => ({
      host: "h",
      status: 200,
      app: [{ limit: 100, windowSeconds: 120, count }, { limit: 20, windowSeconds: 1, count: 1 }],
      method: [],
    });
    expect(headroomWaitMs(reading(70), 0.15)).toBe(0);
    expect(headroomWaitMs(reading(85), 0.15)).toBe(120_000);
    expect(headroomWaitMs({ ...reading(0), app: [{ limit: 100, windowSeconds: 120, count: null }] }, 0.15)).toBe(0);
  });
});

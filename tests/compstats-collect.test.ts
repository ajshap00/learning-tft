import { describe, expect, it } from "vitest";
import { COLLECTOR_RATE_LIMIT_WINDOWS } from "@/config/riot";
import { collectSample, countingFetch, formatSummary, type CollectSettings, type RequestCounter } from "@/lib/compstats/collect";
import { createRiotClient } from "@/lib/riot/client";
import { RateLimiter } from "@/lib/riot/rateLimiter";
import { createFakeClock } from "./helpers/fakeClock";
import { createMemorySampleStore, sampleMatch } from "./helpers/sampleFakes";

const START = Date.parse("2026-11-13T00:00:00Z");
const PLAYED = Date.parse("2026-11-12T20:00:00Z");

const ladder = {
  CHALLENGER: ["c0", "c1", "c2", "c3"],
  GRANDMASTER: ["g0", "g1", "g2", "g3"],
  MASTER: ["m0", "m1", "m2", "m3"],
};
const SEATS = ["c0", "g0", "m0", "DIAMOND-I-0", "EMERALD-IV-0", "x1", "x2", "x3"];

const settings: CollectSettings = {
  region: "americas",
  platform: "na1",
  setNumber: 18,
  currentPatch: "18.6",
  queueIds: new Set([1100]),
  targetMatches: 10,
  deadlineMs: 20 * 60_000,
  maxRequests: 500,
  idsPerPlayer: 3,
  lookbackMs: 3 * 86_400_000,
  pagesPerDivision: 1,
  maxAttempts: 3,
  maxErrorsInARow: 5,
};

type Route = (url: URL) => Response | undefined;

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" }, ...init });
}

/** A fake Riot: ladders, 3 match IDs per player (one shared by everyone), and fixture matches. */
function fakeRiot(extra: Route[] = [], matchOverrides: (id: string) => { queueId?: number } = () => ({})) {
  const urls: URL[] = [];
  const fetchFn = async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    urls.push(url);
    for (const route of extra) {
      const answer = route(url);
      if (answer) return answer;
    }
    const path = url.pathname;
    const apex = path.match(/^\/tft\/league\/v1\/(challenger|grandmaster|master)$/);
    if (apex) {
      const tier = apex[1].toUpperCase() as keyof typeof ladder;
      return json({ tier, queue: "RANKED_TFT", entries: ladder[tier].map((puuid) => ({ puuid, rank: "I", leaguePoints: 100 })) });
    }
    const paged = path.match(/^\/tft\/league\/v1\/entries\/(\w+)\/(\w+)$/);
    if (paged) {
      const [, tier, division] = paged;
      return json([0, 1].map((i) => ({ puuid: `${tier}-${division}-${i}`, tier, rank: division, leaguePoints: 10, queueType: "RANKED_TFT" })));
    }
    const ids = path.match(/^\/tft\/match\/v1\/matches\/by-puuid\/([^/]+)\/ids$/);
    if (ids) {
      const p = decodeURIComponent(ids[1]);
      return json([`NA1_${p}_a`, "NA1_shared", `NA1_${p}_b`]);
    }
    const match = path.match(/^\/tft\/match\/v1\/matches\/([^/]+)$/);
    if (match) {
      const id = decodeURIComponent(match[1]);
      return json(sampleMatch(id, SEATS, { playedAt: PLAYED, ...matchOverrides(id) }));
    }
    return json({ status: { message: "not found" } }, { status: 404 });
  };
  return { fetchFn, urls };
}

function setup(riot = fakeRiot(), windows: readonly { limit: number; windowMs: number }[] = [{ limit: 1000, windowMs: 1000 }]) {
  const clock = createFakeClock(START);
  const counter: RequestCounter = { total: 0, rateLimited: 0 };
  const limiter = new RateLimiter({ windows, maxWaitMs: 600_000, clock });
  const client = createRiotClient({
    apiKey: "RGAPI-test-key",
    region: "americas",
    platform: "na1",
    limiter,
    fetch: countingFetch(riot.fetchFn as typeof fetch, counter),
    maxRetries: 3,
  });
  const memory = createMemorySampleStore();
  const run = (overrides: Partial<CollectSettings> = {}) =>
    collectSample({ client, store: memory.store, settings: { ...settings, ...overrides }, clock, counter });
  return { clock, counter, memory, run, riot };
}

describe("collectSample", () => {
  it("stores new matches up to the target, fetching a shared match once", async () => {
    const { memory, run, counter, riot } = setup();
    const summary = await run();
    expect(summary).toMatchObject({ status: "done", stopReason: "target reached", storedTotal: 10 });
    const fetched = riot.urls.filter((u) => /\/matches\/NA1_/.test(u.pathname)).map((u) => u.pathname);
    expect(new Set(fetched).size).toBe(fetched.length);
    expect(fetched.filter((p) => p.endsWith("NA1_shared"))).toHaveLength(1);
    expect(summary.duplicateIds).toBeGreaterThan(0);
    expect(summary.requests.total).toBe(counter.total);
    expect(summary.requests.league).toBe(3 + 8);
    expect(summary.requests.total).toBe(summary.requests.league + summary.requests.ids + summary.requests.matches);
    // All 8 boards, each seat's tier where the ladder knew it.
    const [first] = memory.saved.values();
    expect(first.compact.boards).toHaveLength(8);
    expect(first.tiers.slice(0, 5)).toEqual([
      { tier: "CHALLENGER", division: null },
      { tier: "GRANDMASTER", division: null },
      { tier: "MASTER", division: null },
      { tier: "DIAMOND", division: 4 },
      { tier: "EMERALD", division: 1 },
    ]);
    expect(first.tiers.slice(5)).toEqual([null, null, null]);
    expect(first.patch).toBe("18.6");
    expect(first.patchBoundary).toBe(false);
    expect(formatSummary(summary)).toContain("New matches stored: 10");
  });

  it("asks for match IDs from the current patch's start (current.json's patch), never earlier", async () => {
    const { run, riot } = setup();
    // A long look back reaches before 18.6, so the patch start bounds it.
    await run({ targetMatches: 1, lookbackMs: 30 * 86_400_000 });
    const startTimes = riot.urls.filter((u) => u.pathname.endsWith("/ids")).map((u) => Number(u.searchParams.get("startTime")));
    expect(startTimes.length).toBeGreaterThan(0);
    expect(new Set(startTimes)).toEqual(new Set([Date.parse("2026-11-04T00:00:00-08:00") / 1000]));
    // Named as 18.5, the start moves back to that patch's even though the date is in 18.6.
    const earlier = setup();
    await earlier.run({ targetMatches: 1, lookbackMs: 30 * 86_400_000, currentPatch: "18.5" });
    const earlierStart = earlier.riot.urls.find((u) => u.pathname.endsWith("/ids"))?.searchParams.get("startTime");
    expect(Number(earlierStart)).toBe(Date.parse("2026-10-21T00:00:00-07:00") / 1000);
  });

  it("takes tiers in turn, each player once, until the players run out", async () => {
    const { run, riot } = setup();
    const summary = await run({ targetMatches: 1000 });
    // 4 per apex tier; 2 per division page for the paged tiers.
    expect(summary.idCalls).toEqual({ CHALLENGER: 4, GRANDMASTER: 4, MASTER: 4, DIAMOND: 8, EMERALD: 8 });
    const firstFive = riot.urls.filter((u) => u.pathname.endsWith("/ids")).slice(0, 5).map((u) => u.pathname.split("/")[6][0]);
    expect(new Set(firstFive).size).toBe(5);
    expect(summary.stopReason).toBe("no players or queued matches left");
  });

  it("keeps to the collector's 70 requests per 2 minutes and stops at the request budget", async () => {
    const { run, clock, counter } = setup(fakeRiot(), COLLECTOR_RATE_LIMIT_WINDOWS);
    const summary = await run({ targetMatches: 1000, maxRequests: 75 });
    expect(summary.stopReason).toBe("request budget used");
    expect(counter.total).toBe(75);
    expect(clock.now() - START).toBeGreaterThanOrEqual(120_000);
  });

  it("stops at the deadline", async () => {
    const { run } = setup(fakeRiot(), COLLECTOR_RATE_LIMIT_WINDOWS);
    const summary = await run({ targetMatches: 1000, deadlineMs: 60_000 });
    expect(summary.stopReason).toBe("deadline reached");
    expect(summary.requests.total).toBeLessThanOrEqual(71);
  });

  it("waits out a 429's Retry-After and carries on", async () => {
    let first = true;
    const riot = fakeRiot([
      (url) => {
        if (first && url.pathname.includes("/matches/NA1_")) {
          first = false;
          return json({}, { status: 429, headers: { "Retry-After": "5" } });
        }
      },
    ]);
    const { run, clock } = setup(riot);
    const summary = await run({ targetMatches: 3 });
    expect(summary).toMatchObject({ status: "done", storedTotal: 3 });
    expect(summary.requests.rateLimited).toBe(1);
    expect(clock.now() - START).toBeGreaterThanOrEqual(5_000);
  });

  it("stops cleanly when the key is rejected", async () => {
    const riot = fakeRiot([(url) => (url.pathname.includes("/by-puuid/") ? json({}, { status: 401 }) : undefined)]);
    const { run, memory } = setup(riot);
    const summary = await run();
    expect(summary.status).toBe("failed");
    expect(summary.stopReason).toMatch(/API key/);
    expect(memory.runs[0].status).toBe("failed");
  });

  it("skips games that are not ranked, once, with the reason", async () => {
    const { run, memory } = setup(fakeRiot([], (id) => (id === "NA1_shared" ? { queueId: 1090 } : {})));
    const summary = await run({ targetMatches: 4 });
    expect(summary.skipped).toEqual({ queue: 1 });
    expect(memory.matches.find((m) => m.matchId === "NA1_shared")).toMatchObject({ status: "skipped", reason: "queue 1090" });
  });

  it("marks a missing match failed and a server error for another try", async () => {
    const riot = fakeRiot([
      (url) => (url.pathname.endsWith("NA1_c0_a") || url.pathname.endsWith("NA1_g0_a") ? json({}, { status: 404 }) : undefined),
      (url) => (url.pathname.endsWith("NA1_shared") ? new Response("down", { status: 503 }) : undefined),
    ]);
    const { run, memory } = setup(riot);
    const summary = await run({ targetMatches: 6 });
    expect(memory.matches.find((m) => m.matchId === "NA1_c0_a")).toMatchObject({ status: "failed", reason: "not found (404)" });
    expect(memory.matches.find((m) => m.matchId === "NA1_shared")).toMatchObject({ status: "failed", attempts: 3 });
    expect(summary.requests.errors).toBe(3);
  });

  it("resumes: the next run drains the queue first and walks on from the saved cursors", async () => {
    const { run, memory, riot } = setup();
    const one = await run({ targetMatches: 2 });
    expect(one.queueLeft).toBeGreaterThan(0);
    const leftover = memory.matches.filter((m) => m.status === "queued").map((m) => m.matchId);
    const before = riot.urls.length;
    const two = await run({ targetMatches: leftover.length });
    const secondRunMatches = riot.urls.slice(before).filter((u) => /\/matches\/NA1_/.test(u.pathname)).map((u) => decodeURIComponent(u.pathname.split("/").pop()!));
    expect(secondRunMatches).toEqual(leftover);
    expect(two.requests.ids).toBe(0);
    expect(two.cursors.offsets.CHALLENGER).toBe(one.cursors.offsets.CHALLENGER);
    expect(memory.runs).toHaveLength(2);
  });

  it("refuses to run while another run holds the lock", async () => {
    const { run, memory } = setup();
    memory.lock();
    await expect(run()).rejects.toThrow(/in progress/);
  });

  it("never stores or reports a PUUID", async () => {
    const { run, memory } = setup();
    const summary = await run();
    const text = JSON.stringify({ summary, saved: [...memory.saved.values()].map((s) => ({ ...s, raw: Buffer.from(s.raw).toString("base64") })) });
    for (const puuid of [...SEATS, ...ladder.CHALLENGER]) expect(text).not.toContain(`"${puuid}"`);
  });
});

import { describe, expect, it, vi } from "vitest";
import { RATE_LIMIT_WINDOWS } from "@/config/riot";
import { createRiotClient } from "@/lib/riot/client";
import {
  RiotKeyError,
  RiotNotFoundError,
  RiotRateLimitedError,
  RiotResponseError,
  RiotUnavailableError,
} from "@/lib/riot/errors";
import { RateLimiter } from "@/lib/riot/rateLimiter";
import fixture from "./fixtures/match.json";
import { createFakeClock } from "./helpers/fakeClock";

const API_KEY = "RGAPI-test-0000-secret-key";

const account = { puuid: "puuid-1", gameName: "nice at pingpong", tagLine: "alex" };

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });
}

function riotError(status: number, message: string, headers: Record<string, string> = {}) {
  return json({ status: { status_code: status, message } }, { status, headers });
}

type Responder = (url: string, init?: RequestInit) => Response | Promise<Response>;

function setup(responders: Responder[]) {
  const clock = createFakeClock();
  const limiter = new RateLimiter({
    windows: RATE_LIMIT_WINDOWS,
    maxWaitMs: 60_000,
    clock,
  });
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const responder = responders[Math.min(calls.length - 1, responders.length - 1)];
    return responder(url, init);
  });
  const client = createRiotClient({
    apiKey: API_KEY,
    region: "americas",
    fetch: fetchFn as unknown as typeof fetch,
    limiter,
  });
  return { client, calls, clock };
}

async function catchError(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error as Error;
  }
  throw new Error("expected the call to fail");
}

function expectNoKey(error: Error) {
  const text = [String(error), error.message, error.stack ?? "", JSON.stringify(error)].join("\n");
  expect(text).not.toContain(API_KEY);
}

describe("createRiotClient", () => {
  it("looks up a Riot ID with spaces encoded and sends the key in X-Riot-Token", async () => {
    const { client, calls } = setup([() => json(account)]);
    await expect(client.getAccountByRiotId("nice at pingpong", "alex")).resolves.toEqual(account);
    expect(calls[0].url).toBe(
      "https://americas.api.riotgames.com/riot/account/v1/accounts/by-riot-id/nice%20at%20pingpong/alex",
    );
    const headers = new Headers(calls[0].init?.headers);
    expect(headers.get("X-Riot-Token")).toBe(API_KEY);
    expect(calls[0].init?.cache).toBe("no-store");
    expect(calls[0].url).not.toContain(API_KEY);
  });

  it("encodes characters like # and / that would break the path", async () => {
    const { client, calls } = setup([() => json(account)]);
    await client.getAccountByRiotId("a/b?c", "t#1");
    expect(calls[0].url).toContain("/by-riot-id/a%2Fb%3Fc/t%231");
  });

  it("looks up the current Riot ID for a PUUID", async () => {
    const { client, calls } = setup([() => json(account)]);
    await expect(client.getAccountByPuuid("puuid/1")).resolves.toEqual(account);
    expect(calls[0].url).toBe("https://americas.api.riotgames.com/riot/account/v1/accounts/by-puuid/puuid%2F1");
    expect(new Headers(calls[0].init?.headers).get("X-Riot-Token")).toBe(API_KEY);
  });

  it("gives null name and tag when Riot leaves them out", async () => {
    const { client } = setup([() => json({ puuid: "puuid-1", gameName: "", tagLine: null })]);
    await expect(client.getAccountByPuuid("puuid-1")).resolves.toEqual({ puuid: "puuid-1", gameName: null, tagLine: null });
  });

  it("rejects an account answer without a PUUID, and an expired key without retrying", async () => {
    const bad = setup([() => json({ gameName: "x" })]);
    expect(await catchError(bad.client.getAccountByPuuid("p"))).toBeInstanceOf(RiotResponseError);
    const expired = setup([() => riotError(403, "Forbidden")]);
    const error = await catchError(expired.client.getAccountByPuuid("p"));
    expect(error).toBeInstanceOf(RiotKeyError);
    expect(expired.calls).toHaveLength(1);
    expectNoKey(error);
  });

  it("asks for a page of match IDs", async () => {
    const { client, calls } = setup([() => json(["NA1_1", "NA1_2"])]);
    await expect(client.getMatchIds("puuid-1", { start: 0, count: 20 })).resolves.toEqual([
      "NA1_1",
      "NA1_2",
    ]);
    expect(calls[0].url).toBe(
      "https://americas.api.riotgames.com/tft/match/v1/matches/by-puuid/puuid-1/ids?start=0&count=20",
    );
  });

  it("fetches one match", async () => {
    const { client, calls } = setup([() => json(fixture)]);
    const match = await client.getMatch("NA1_5676114372");
    expect(match.metadata.match_id).toBe("NA1_5676114372");
    expect(calls[0].url).toBe(
      "https://americas.api.riotgames.com/tft/match/v1/matches/NA1_5676114372",
    );
  });

  it("waits for Retry-After on 429, then retries", async () => {
    const { client, calls, clock } = setup([
      () => riotError(429, "Rate limit exceeded", { "Retry-After": "3" }),
      () => json(account),
    ]);
    await expect(client.getAccountByRiotId("a", "b")).resolves.toEqual(account);
    expect(calls).toHaveLength(2);
    expect(clock.now()).toBeGreaterThanOrEqual(3_000);
  });

  it("uses a short default wait when a 429 has no Retry-After", async () => {
    const { client, calls, clock } = setup([
      () => riotError(429, "Rate limit exceeded"),
      () => json(account),
    ]);
    await expect(client.getAccountByRiotId("a", "b")).resolves.toEqual(account);
    expect(calls).toHaveLength(2);
    expect(clock.now()).toBe(2_000);
  });

  it("stops retrying after a few 429s and reports rate limited", async () => {
    const { client, calls } = setup([
      () => riotError(429, "Rate limit exceeded", { "Retry-After": "1" }),
    ]);
    const error = await catchError(client.getAccountByRiotId("a", "b"));
    expect(error).toBeInstanceOf(RiotRateLimitedError);
    expect(calls).toHaveLength(3);
    expectNoKey(error);
  });

  it.each([401, 403])("treats %i as a key problem", async (status) => {
    const { client } = setup([() => riotError(status, "Forbidden")]);
    const error = await catchError(client.getAccountByRiotId("a", "b"));
    expect(error).toBeInstanceOf(RiotKeyError);
    expectNoKey(error);
  });

  it("reads Riot's 404 error body", async () => {
    const { client } = setup([
      () => riotError(404, "Data not found - No results found for player with riot id a#b"),
    ]);
    const error = await catchError(client.getAccountByRiotId("a", "b"));
    expect(error).toBeInstanceOf(RiotNotFoundError);
    expect((error as RiotNotFoundError).riotMessage).toContain("No results found");
    expectNoKey(error);
  });

  it.each([500, 502, 503, 504])("treats %i as Riot being down", async (status) => {
    const { client } = setup([() => new Response("oops", { status })]);
    const error = await catchError(client.getMatch("NA1_1"));
    expect(error).toBeInstanceOf(RiotUnavailableError);
    expectNoKey(error);
  });

  it("treats a network failure as Riot being down, without leaking the key", async () => {
    const { client } = setup([
      () => {
        throw new TypeError(`fetch failed (header X-Riot-Token: ${API_KEY})`);
      },
    ]);
    const error = await catchError(client.getMatch("NA1_1"));
    expect(error).toBeInstanceOf(RiotUnavailableError);
    expectNoKey(error);
  });

  it("rejects an answer with the wrong shape", async () => {
    const { client } = setup([() => json({ hello: "world" })]);
    const error = await catchError(client.getAccountByRiotId("a", "b"));
    expect(error).toBeInstanceOf(RiotResponseError);
  });

  it("rejects an answer that is not JSON", async () => {
    const { client } = setup([() => new Response("<html>", { status: 200 })]);
    const error = await catchError(client.getMatchIds("p", { start: 0, count: 20 }));
    expect(error).toBeInstanceOf(RiotResponseError);
  });

  it("goes through the rate limiter for every request", async () => {
    const { client, clock } = setup([() => json(["NA1_1"])]);
    for (let i = 0; i < 21; i++) await client.getMatchIds("p", { start: 0, count: 1 });
    expect(clock.now()).toBe(1_000);
  });
});

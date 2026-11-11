import { describe, expect, it } from "vitest";
import { RiotRateLimitedError, RiotUnavailableError } from "@/lib/riot/errors";
import { getMatchesCached } from "@/lib/riot/matchCache";
import { createFakeRiot, createMemoryCache, makeMatch } from "./helpers/riotFakes";

const a = makeMatch("NA1_A");
const b = makeMatch("NA1_B");
const c = makeMatch("NA1_C");

describe("getMatchesCached", () => {
  it("makes zero Riot calls when every match is already stored", async () => {
    const { cache } = createMemoryCache([a, b]);
    const { client, calls } = createFakeRiot({ matches: [a, b] });
    const result = await getMatchesCached(["NA1_A", "NA1_B"], { cache, client });
    expect(calls.match).toEqual([]);
    expect([...result.matches.keys()].sort()).toEqual(["NA1_A", "NA1_B"]);
    expect(result.fromCache.sort()).toEqual(["NA1_A", "NA1_B"]);
    expect(result.fetched).toEqual([]);
  });

  it("fetches only the missing matches and stores each one", async () => {
    const { cache, puts } = createMemoryCache([a]);
    const { client, calls } = createFakeRiot({ matches: [a, b, c] });
    const result = await getMatchesCached(["NA1_A", "NA1_B", "NA1_C"], { cache, client });
    expect(calls.match).toEqual(["NA1_B", "NA1_C"]);
    expect(puts).toEqual(["NA1_B", "NA1_C"]);
    expect(result.matches.size).toBe(3);
    expect(result.fetched).toEqual(["NA1_B", "NA1_C"]);
  });

  it("stores the prepared copy when a prepare step is given", async () => {
    const { cache, stored } = createMemoryCache();
    const { client } = createFakeRiot({ matches: [a] });
    await getMatchesCached(["NA1_A"], {
      cache,
      client,
      prepare: (m) => ({ ...m, info: { ...m.info, marker: "prepared" } }),
    });
    expect(stored.get("NA1_A")?.info.marker).toBe("prepared");
  });

  it("returns what it has when the rate limit stops it early", async () => {
    const { cache, puts } = createMemoryCache();
    const { client } = createFakeRiot({
      matches: [a, b, c],
      failOnMatch: (_id, n) => (n === 2 ? new RiotRateLimitedError(30) : undefined),
    });
    const result = await getMatchesCached(["NA1_A", "NA1_B", "NA1_C"], { cache, client });
    expect(puts).toEqual(["NA1_A"]);
    expect(result.matches.size).toBe(1);
    expect(result.stoppedEarly).toBeInstanceOf(RiotRateLimitedError);
  });

  it("lets other Riot errors through, keeping what was already stored", async () => {
    const { cache, puts } = createMemoryCache();
    const { client } = createFakeRiot({
      matches: [a, b],
      failOnMatch: (_id, n) => (n === 2 ? new RiotUnavailableError() : undefined),
    });
    await expect(getMatchesCached(["NA1_A", "NA1_B"], { cache, client })).rejects.toBeInstanceOf(
      RiotUnavailableError,
    );
    expect(puts).toEqual(["NA1_A"]);
  });

  it("does not fetch the same ID twice", async () => {
    const { cache } = createMemoryCache();
    const { client, calls } = createFakeRiot({ matches: [a] });
    await getMatchesCached(["NA1_A", "NA1_A"], { cache, client });
    expect(calls.match).toEqual(["NA1_A"]);
  });
});

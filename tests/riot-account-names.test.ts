import { describe, expect, it, vi } from "vitest";
import { createNameCache, NAME_CACHE_TTL_MS } from "@/lib/riot/accountNames";
import type { RiotClient } from "@/lib/riot/client";
import { RiotKeyError } from "@/lib/riot/errors";

function fakeClient(answer: (puuid: string) => Promise<{ puuid: string; gameName: string | null; tagLine: string | null }>) {
  const getAccountByPuuid = vi.fn(answer);
  const client = { getAccountByPuuid } as unknown as RiotClient;
  return { client, getAccountByPuuid };
}

const named = (puuid: string) => Promise.resolve({ puuid, gameName: `name-${puuid}`, tagLine: "tag" });

describe("createNameCache", () => {
  it("looks each PUUID up once and reuses it inside the window", async () => {
    let time = 0;
    const cache = createNameCache({ now: () => time });
    const { client, getAccountByPuuid } = fakeClient(named);
    const first = await cache.lookup(client, ["a", "b", "a"]);
    expect(first.get("a")).toEqual({ gameName: "name-a", tagLine: "tag" });
    expect(getAccountByPuuid).toHaveBeenCalledTimes(2);
    time = NAME_CACHE_TTL_MS - 1;
    await cache.lookup(client, ["a", "b"]);
    expect(getAccountByPuuid).toHaveBeenCalledTimes(2);
  });

  it("asks again once the window has passed", async () => {
    let time = 0;
    const cache = createNameCache({ now: () => time });
    const { client, getAccountByPuuid } = fakeClient(named);
    await cache.lookup(client, ["a"]);
    time = NAME_CACHE_TTL_MS + 1;
    await cache.lookup(client, ["a"]);
    expect(getAccountByPuuid).toHaveBeenCalledTimes(2);
  });

  it("gives null for failed lookups and does not keep them", async () => {
    const cache = createNameCache();
    const { client, getAccountByPuuid } = fakeClient(() => Promise.reject(new RiotKeyError("expired", 403)));
    const result = await cache.lookup(client, ["a"]);
    expect(result.get("a")).toBeNull();
    expect(cache.size()).toBe(0);
    await cache.lookup(client, ["a"]);
    expect(getAccountByPuuid).toHaveBeenCalledTimes(2);
  });

  it("gives null when Riot returns no name", async () => {
    const cache = createNameCache();
    const { client } = fakeClient((puuid) => Promise.resolve({ puuid, gameName: null, tagLine: null }));
    expect((await cache.lookup(client, ["a"])).get("a")).toBeNull();
  });

  it("keeps at most the set number of names, dropping the oldest", async () => {
    const cache = createNameCache({ maxSize: 2 });
    const { client, getAccountByPuuid } = fakeClient(named);
    await cache.lookup(client, ["a", "b", "c"]);
    expect(cache.size()).toBe(2);
    await cache.lookup(client, ["a"]);
    expect(getAccountByPuuid).toHaveBeenCalledTimes(4);
  });
});

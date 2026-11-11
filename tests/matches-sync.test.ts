import { describe, expect, it } from "vitest";
import type { PlayerMatchRecord } from "@/lib/matches/extract";
import { syncMatches, type SyncAccount, type SyncStore } from "@/lib/matches/sync";
import { RiotKeyError, RiotRateLimitedError } from "@/lib/riot/errors";
import type { RiotMatchDto } from "@/lib/riot/types";
import { createFakeRiot, createMemoryCache, LINKED_PUUID, makeMatch } from "./helpers/riotFakes";

const STANDARD = new Set([1090, 1100]);
const NOW = new Date("2026-11-11T12:00:00Z");

function createStore(initialMatches: RiotMatchDto[] = []) {
  const memory = createMemoryCache(initialMatches);
  const playerMatches = new Map<string, PlayerMatchRecord & { matchId: string }>();
  const synced: { accountId: string; at: Date }[] = [];
  const store: SyncStore = {
    ...memory.cache,
    async playerMatchIds(userId, matchIds) {
      return new Set(matchIds.filter((id) => playerMatches.has(`${userId}:${id}`)));
    },
    async savePlayerMatch(userId, matchId, record) {
      playerMatches.set(`${userId}:${matchId}`, { ...record, matchId });
    },
    async markSynced(accountId, at) {
      synced.push({ accountId, at });
    },
  };
  return { store, memory, playerMatches, synced };
}

function account(overrides: Partial<SyncAccount> = {}): SyncAccount {
  return { id: "acct-1", userId: "user-1", puuid: LINKED_PUUID, lastSyncAt: null, ...overrides };
}

const ranked1 = makeMatch("NA1_1", { queueId: 1100 });
const ranked2 = makeMatch("NA1_2", { queueId: 1100 });
const unknownMode = makeMatch("NA1_3", { queueId: 1230 });

describe("syncMatches", () => {
  it("refuses within 2 minutes of the last sync, without calling Riot", async () => {
    const { store, synced } = createStore();
    const { client, calls } = createFakeRiot({ matches: [ranked1] });
    const result = await syncMatches({
      account: account({ lastSyncAt: new Date(NOW.getTime() - 60_000) }),
      riot: client,
      store,
      now: NOW,
      standardQueueIds: STANDARD,
    });
    expect(result).toEqual({ status: "cooldown", retryAfterSeconds: 60 });
    expect(calls.ids).toBe(0);
    expect(calls.match).toEqual([]);
    expect(synced).toEqual([]);
  });

  it("syncs again once 2 minutes have passed", async () => {
    const { store } = createStore();
    const { client, calls } = createFakeRiot({ matches: [ranked1] });
    const result = await syncMatches({
      account: account({ lastSyncAt: new Date(NOW.getTime() - 120_000) }),
      riot: client,
      store,
      now: NOW,
      standardQueueIds: STANDARD,
    });
    expect(result.status).toBe("synced");
    expect(calls.ids).toBe(1);
  });

  it("stores new games, counting other-mode games separately", async () => {
    const { store, playerMatches, synced } = createStore();
    const { client, calls } = createFakeRiot({ matches: [ranked1, ranked2, unknownMode] });
    const result = await syncMatches({
      account: account(),
      riot: client,
      store,
      now: NOW,
      standardQueueIds: STANDARD,
    });
    expect(result).toEqual({
      status: "synced",
      newGames: 3,
      newStandardGames: 2,
      newOtherModeGames: 1,
      fetchedFromRiot: 3,
      reusedFromCache: 0,
      partial: false,
    });
    expect(calls.match).toHaveLength(3);
    expect(playerMatches.size).toBe(3);
    expect(playerMatches.get("user-1:NA1_1")).toMatchObject({ placement: 7, lastRound: 28 });
    expect(synced).toEqual([{ accountId: "acct-1", at: NOW }]);
  });

  it("removes other players' names before storing the match", async () => {
    const { store, memory } = createStore();
    const { client } = createFakeRiot({ matches: [ranked1] });
    await syncMatches({ account: account(), riot: client, store, now: NOW, standardQueueIds: STANDARD });
    const stored = JSON.stringify(memory.stored.get("NA1_1"));
    expect(stored).not.toContain("Other Player");
    expect(stored).toContain("Practice Player");
  });

  it("skips games this player already has, with no match calls", async () => {
    const { store } = createStore();
    const { client, calls } = createFakeRiot({ matches: [ranked1, ranked2] });
    await syncMatches({ account: account(), riot: client, store, now: NOW, standardQueueIds: STANDARD });
    calls.match.length = 0;

    const later = new Date(NOW.getTime() + 5 * 60_000);
    const result = await syncMatches({
      account: account({ lastSyncAt: NOW }),
      riot: client,
      store,
      now: later,
      standardQueueIds: STANDARD,
    });
    expect(calls.match).toEqual([]);
    expect(result).toMatchObject({ status: "synced", newGames: 0, fetchedFromRiot: 0 });
  });

  it("reuses matches already stored by someone else, with no match calls", async () => {
    const { store, playerMatches } = createStore([ranked1]);
    const { client, calls } = createFakeRiot({ matches: [ranked1] });
    const result = await syncMatches({
      account: account(),
      riot: client,
      store,
      now: NOW,
      standardQueueIds: STANDARD,
    });
    expect(calls.match).toEqual([]);
    expect(result).toMatchObject({ newGames: 1, fetchedFromRiot: 0, reusedFromCache: 1 });
    expect(playerMatches.has("user-1:NA1_1")).toBe(true);
  });

  it("keeps what it got when the rate limit stops it early", async () => {
    const { store, playerMatches, synced } = createStore();
    const { client } = createFakeRiot({
      matches: [ranked1, ranked2, unknownMode],
      failOnMatch: (_id, n) => (n === 2 ? new RiotRateLimitedError(30) : undefined),
    });
    const result = await syncMatches({
      account: account(),
      riot: client,
      store,
      now: NOW,
      standardQueueIds: STANDARD,
    });
    expect(result).toMatchObject({
      status: "synced",
      newGames: 1,
      partial: true,
      retryAfterSeconds: 30,
    });
    expect(playerMatches.size).toBe(1);
    expect(synced).toHaveLength(1);
  });

  it("does not start the cooldown when the first Riot call fails", async () => {
    const { store, synced } = createStore();
    const { client } = createFakeRiot({});
    client.getMatchIds = async () => {
      throw new RiotKeyError();
    };
    await expect(
      syncMatches({ account: account(), riot: client, store, now: NOW, standardQueueIds: STANDARD }),
    ).rejects.toBeInstanceOf(RiotKeyError);
    expect(synced).toEqual([]);
  });

  it("asks Riot for the configured page size", async () => {
    const { store } = createStore();
    const ids = Array.from({ length: 30 }, (_, i) => `NA1_${i}`);
    const { client } = createFakeRiot({ ids, matches: ids.map((id) => makeMatch(id)) });
    const result = await syncMatches({
      account: account(),
      riot: client,
      store,
      now: NOW,
      standardQueueIds: STANDARD,
      pageSize: 20,
    });
    expect(result).toMatchObject({ newGames: 20 });
  });
});

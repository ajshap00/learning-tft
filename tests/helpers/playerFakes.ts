import type { ClaimStore, ClaimTx } from "@/lib/player/claim";
import type { ForgetStore } from "@/lib/player/forget";
import type { LinkStore, LinkTx, RiotLinkDetails } from "@/lib/player/link";
import type { RiotMatchDto } from "@/lib/riot/types";
import { makeMatch } from "./riotFakes";

type FakeRiotAccount = RiotLinkDetails & { linkedAt: Date; lastSyncAt: Date | null };
type FakePlayerMatch = { id: string; userId: string; matchId: string; grade: string };

/** The tables the player stores touch, as plain Maps. */
export type FakeDb = {
  /** User ID to how many sign-in methods (Account rows) it has: 0 for a guest. */
  users: Map<string, number>;
  /** User ID to its one Riot link. */
  riotAccounts: Map<string, FakeRiotAccount>;
  /** PlayerMatch ID to row; (userId, matchId) is unique. */
  playerMatches: Map<string, FakePlayerMatch>;
  matches: Map<string, RiotMatchDto>;
  /** "platform:puuid" keys. */
  leagueEntries: Set<string>;
};

export function emptyDb(): FakeDb {
  return {
    users: new Map(),
    riotAccounts: new Map(),
    playerMatches: new Map(),
    matches: new Map(),
    leagueEntries: new Set(),
  };
}

/** A match whose stored participants carry these PUUIDs and names. */
export function storedMatch(id: string, players: { puuid: string; name?: string }[]): RiotMatchDto {
  const match = makeMatch(id);
  match.info.participants = match.info.participants.slice(0, players.length).map((p, i) => {
    const { riotIdGameName, riotIdTagline, ...rest } = p;
    void riotIdGameName;
    void riotIdTagline;
    const name = players[i].name;
    return { ...rest, puuid: players[i].puuid, ...(name ? { riotIdGameName: name, riotIdTagline: "TAG" } : {}) };
  });
  return match;
}

export function link(db: FakeDb, userId: string, puuid: string, gameName = `${puuid}-name`) {
  db.riotAccounts.set(userId, {
    puuid,
    gameName,
    tagLine: "TAG",
    platform: "na1",
    region: "americas",
    linkedAt: new Date("2026-11-01T00:00:00Z"),
    lastSyncAt: new Date("2026-11-02T00:00:00Z"),
  });
}

let nextId = 0;
export function addGame(db: FakeDb, userId: string, matchId: string) {
  const id = `pm-${++nextId}`;
  db.playerMatches.set(id, { id, userId, matchId, grade: `grade-of-${id}` });
  return id;
}

export function gamesOf(db: FakeDb, userId: string): string[] {
  return [...db.playerMatches.values()].filter((pm) => pm.userId === userId).map((pm) => pm.matchId).sort();
}

function cloneDb(db: FakeDb): FakeDb {
  return {
    users: new Map(db.users),
    riotAccounts: new Map([...db.riotAccounts].map(([k, v]) => [k, { ...v }])),
    playerMatches: new Map([...db.playerMatches].map(([k, v]) => [k, { ...v }])),
    matches: new Map(db.matches),
    leagueEntries: new Set(db.leagueEntries),
  };
}

function restore(db: FakeDb, saved: FakeDb) {
  Object.assign(db, saved);
}

/**
 * One fake behind every player store, enforcing what Postgres does: unique
 * (userId, matchId) and RiotAccount.userId, Restrict on deleting a match
 * that still has games, cascades from User, and rollback when a
 * transaction throws. `calls` records every method name, in order.
 */
export function createPlayerFake(db: FakeDb = emptyDb()) {
  const calls: string[] = [];

  const forget: ForgetStore = {
    async deletePlayerMatches(userId, matchIds) {
      for (const [id, pm] of db.playerMatches) {
        if (pm.userId === userId && matchIds.includes(pm.matchId)) db.playerMatches.delete(id);
      }
    },
    async deleteUnlinkedMatches(matchIds) {
      const linked = new Set([...db.playerMatches.values()].map((pm) => pm.matchId));
      for (const id of matchIds) if (!linked.has(id)) db.matches.delete(id);
    },
    async getMatchRaws(matchIds) {
      return new Map(matchIds.filter((id) => db.matches.has(id)).map((id) => [id, db.matches.get(id)!]));
    },
    async saveMatchRaw(matchId, raw) {
      if (!db.matches.has(matchId)) throw new Error(`no match ${matchId}`);
      db.matches.set(matchId, raw);
    },
    async isPuuidLinked(puuid) {
      return [...db.riotAccounts.values()].some((a) => a.puuid === puuid);
    },
    async deleteLeagueEntries(puuid) {
      for (const key of db.leagueEntries) if (key.endsWith(`:${puuid}`)) db.leagueEntries.delete(key);
    },
  };

  const listMatchIds = async (userId: string) =>
    [...db.playerMatches.values()].filter((pm) => pm.userId === userId).map((pm) => pm.matchId);

  const tx: ClaimTx & LinkTx = {
    ...forget,
    async isGuest(userId) {
      return db.users.get(userId) === 0;
    },
    async userExists(userId) {
      return db.users.has(userId);
    },
    async getRiotAccount(userId) {
      const account = db.riotAccounts.get(userId);
      return account ? { puuid: account.puuid, gameName: account.gameName, tagLine: account.tagLine } : null;
    },
    listMatchIds,
    async moveRiotAccount(fromUserId, toUserId) {
      const account = db.riotAccounts.get(fromUserId);
      if (!account) return;
      if (db.riotAccounts.has(toUserId)) throw new Error("unique RiotAccount.userId");
      db.riotAccounts.delete(fromUserId);
      db.riotAccounts.set(toUserId, account);
    },
    async deleteRiotAccount(userId) {
      db.riotAccounts.delete(userId);
    },
    async movePlayerMatches(fromUserId, toUserId, matchIds) {
      const have = new Set(await listMatchIds(toUserId));
      for (const pm of db.playerMatches.values()) {
        if (pm.userId !== fromUserId || !matchIds.includes(pm.matchId)) continue;
        if (have.has(pm.matchId)) throw new Error("unique (userId, matchId)");
        pm.userId = toUserId;
      }
    },
    async deleteUser(userId) {
      db.users.delete(userId);
      db.riotAccounts.delete(userId);
      for (const [id, pm] of db.playerMatches) if (pm.userId === userId) db.playerMatches.delete(id);
    },
    async createRiotAccount(userId, details) {
      if (db.riotAccounts.has(userId)) throw new Error("unique RiotAccount.userId");
      db.riotAccounts.set(userId, { ...details, linkedAt: new Date(), lastSyncAt: null });
    },
    async updateRiotAccount(userId, details, { relinked }) {
      const account = db.riotAccounts.get(userId);
      if (!account) throw new Error(`no Riot account for ${userId}`);
      db.riotAccounts.set(userId, {
        ...account,
        ...details,
        ...(relinked ? { linkedAt: new Date(), lastSyncAt: null } : {}),
      });
    },
  };

  const recorded = new Proxy(tx, {
    get(target, key, receiver) {
      const value = Reflect.get(target, key, receiver);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        calls.push(String(key));
        return value(...args);
      };
    },
  });

  // Matches can't be deleted while games link them (Restrict).
  const checkRestrict = () => {
    for (const pm of db.playerMatches.values()) {
      if (!db.matches.has(pm.matchId)) throw new Error(`game ${pm.id} lost its match ${pm.matchId}`);
    }
  };

  const store: ClaimStore & LinkStore = {
    async transaction<T>(work: (tx: ClaimTx & LinkTx) => Promise<T>): Promise<T> {
      const saved = cloneDb(db);
      try {
        const result = await work(recorded);
        checkRestrict();
        return result;
      } catch (error) {
        restore(db, saved);
        throw error;
      }
    },
  };

  return { db, store, forgetStore: recorded as ForgetStore, calls };
}

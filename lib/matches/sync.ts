import { SYNC_COOLDOWN_MS, SYNC_PAGE_SIZE } from "@/config/riot";
import type { RiotClient } from "@/lib/riot/client";
import { getMatchesCached, type MatchCache } from "@/lib/riot/matchCache";
import { removeOtherPlayersNames, toPlayerMatchRecord, type PlayerMatchRecord } from "./extract";

/** Storage the sync needs. The database in the app, Maps in tests. */
export interface SyncStore extends MatchCache {
  /** Which of these matches this user already has a PlayerMatch for. */
  playerMatchIds(userId: string, matchIds: string[]): Promise<Set<string>>;
  savePlayerMatch(userId: string, matchId: string, record: PlayerMatchRecord): Promise<void>;
  markSynced(riotAccountId: string, at: Date): Promise<void>;
}

export type SyncAccount = {
  id: string;
  userId: string;
  puuid: string;
  lastSyncAt: Date | null;
};

export type SyncResult =
  | { status: "cooldown"; retryAfterSeconds: number }
  | {
      status: "synced";
      newGames: number;
      newStandardGames: number;
      newOtherModeGames: number;
      fetchedFromRiot: number;
      reusedFromCache: number;
      /** True when the rate limit stopped the sync before every new game was fetched. */
      partial: boolean;
      retryAfterSeconds?: number;
    };

/**
 * Fetches the player's recent match IDs and stores any games they do not
 * have yet. Matches already in the database are reused without a Riot call.
 * Limited to once per cooldown period; the period starts once Riot answers
 * the first call.
 */
export async function syncMatches({
  account,
  riot,
  store,
  now,
  standardQueueIds,
  pageSize = SYNC_PAGE_SIZE,
  cooldownMs = SYNC_COOLDOWN_MS,
}: {
  account: SyncAccount;
  riot: RiotClient;
  store: SyncStore;
  now: Date;
  standardQueueIds: ReadonlySet<number>;
  pageSize?: number;
  cooldownMs?: number;
}): Promise<SyncResult> {
  if (account.lastSyncAt) {
    const elapsed = now.getTime() - account.lastSyncAt.getTime();
    if (elapsed < cooldownMs) {
      return { status: "cooldown", retryAfterSeconds: Math.ceil((cooldownMs - elapsed) / 1000) };
    }
  }

  const ids = await riot.getMatchIds(account.puuid, { start: 0, count: pageSize });
  await store.markSynced(account.id, now);

  const have = await store.playerMatchIds(account.userId, ids);
  const missing = ids.filter((id) => !have.has(id));

  const { matches, fromCache, fetched, stoppedEarly } = await getMatchesCached(missing, {
    cache: store,
    client: riot,
    prepare: (match) => removeOtherPlayersNames(match, account.puuid),
  });

  let newStandardGames = 0;
  let newOtherModeGames = 0;
  for (const id of missing) {
    const match = matches.get(id);
    if (!match) continue;
    const record = toPlayerMatchRecord(match, account.puuid);
    if (!record) continue;
    await store.savePlayerMatch(account.userId, id, record);
    if (standardQueueIds.has(match.info.queue_id)) newStandardGames++;
    else newOtherModeGames++;
  }

  return {
    status: "synced",
    newGames: newStandardGames + newOtherModeGames,
    newStandardGames,
    newOtherModeGames,
    fetchedFromRiot: fetched.length,
    reusedFromCache: fromCache.length,
    partial: stoppedEarly !== undefined,
    ...(stoppedEarly ? { retryAfterSeconds: stoppedEarly.retryAfterSeconds } : {}),
  };
}

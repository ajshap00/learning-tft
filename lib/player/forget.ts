import { hasPlayerName, removePlayerName } from "@/lib/matches/extract";
import type { RiotMatchDto } from "@/lib/riot/types";

/**
 * Storage the cleanup needs. The database in the app (lib/db/store.ts,
 * inside the caller's transaction), Maps in tests.
 */
export interface ForgetStore {
  /** Deletes this user's games (PlayerMatch rows) for these matches. Their grades go with them. */
  deletePlayerMatches(userId: string, matchIds: string[]): Promise<void>;
  /** Deletes those of these matches that no PlayerMatch links to, in one step. */
  deleteUnlinkedMatches(matchIds: string[]): Promise<void>;
  /** The stored raw JSON of those of these matches that still exist. */
  getMatchRaws(matchIds: string[]): Promise<Map<string, RiotMatchDto>>;
  saveMatchRaw(matchId: string, raw: RiotMatchDto): Promise<void>;
  /** Whether any user still has this PUUID linked as their Riot ID. */
  isPuuidLinked(puuid: string): Promise<boolean>;
  /** Deletes the cached ranks for this PUUID, on every platform. */
  deleteLeagueEntries(puuid: string): Promise<void>;
}

/**
 * Forgets what we stored about one Riot account once no user of ours links
 * it any more: used when a guest's games are dropped on sign-in, when a
 * different Riot ID replaces the old one (without `userId`: the user keeps
 * those games as history), and on delete account.
 *
 * - With `userId`, first deletes that user's games for these matches.
 * - Deletes matches nobody has a game for any more (the spec's privacy rule).
 * - Removes this PUUID's Riot ID from matches other users still have, unless
 *   another user has this same Riot ID linked (PUUIDs are not unique across
 *   users, and that player's name is theirs to keep).
 * - Deletes the cached ranks for this PUUID.
 *
 * Call it after the user's own Riot link is gone or replaced, inside the same
 * transaction, so `isPuuidLinked` only sees other users.
 */
export async function forgetPlayerData(
  store: ForgetStore,
  { userId, puuid, matchIds }: { userId?: string; puuid: string; matchIds: string[] },
): Promise<void> {
  if (userId && matchIds.length > 0) await store.deletePlayerMatches(userId, matchIds);
  if (matchIds.length > 0) {
    await store.deleteUnlinkedMatches(matchIds);
    if (!(await store.isPuuidLinked(puuid))) {
      const kept = await store.getMatchRaws(matchIds);
      for (const [id, raw] of kept) {
        if (hasPlayerName(raw, puuid)) await store.saveMatchRaw(id, removePlayerName(raw, puuid));
      }
    }
  }
  await store.deleteLeagueEntries(puuid);
}

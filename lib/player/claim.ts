import { forgetPlayerData, type ForgetStore } from "./forget";

/** The Riot link fields the claim needs. */
export type ClaimRiotAccount = { puuid: string; gameName: string; tagLine: string };

/** Storage the claim needs, inside one transaction. */
export interface ClaimTx extends ForgetStore {
  /**
   * Whether this user exists and is a guest (has never signed in). The
   * database version also locks the row until the transaction ends, so two
   * claims of the same guest run one after the other.
   */
  isGuest(userId: string): Promise<boolean>;
  userExists(userId: string): Promise<boolean>;
  getRiotAccount(userId: string): Promise<ClaimRiotAccount | null>;
  /** Every match ID this user has a game for. */
  listMatchIds(userId: string): Promise<string[]>;
  /** Gives the account this guest's Riot link, unchanged (lastSyncAt included). */
  moveRiotAccount(fromUserId: string, toUserId: string): Promise<void>;
  deleteRiotAccount(userId: string): Promise<void>;
  /** Gives these games to the other user. The rows keep their IDs, so their grades follow. */
  movePlayerMatches(fromUserId: string, toUserId: string, matchIds: string[]): Promise<void>;
  /** Deletes the user and, through the database, anything still tied to it. */
  deleteUser(userId: string): Promise<void>;
}

/** The database in the app (lib/db/store.ts), Maps in tests. */
export interface ClaimStore {
  transaction<T>(work: (tx: ClaimTx) => Promise<T>): Promise<T>;
}

export type ClaimResult = {
  /**
   * none: the guest had no Riot ID (or there was no guest to claim).
   * moved: the guest's Riot ID and games now belong to the account.
   * merged-same: both had the same Riot ID; the account gained the games it lacked.
   * kept-account: the account had a different Riot ID, which it keeps; the guest's was dropped.
   */
  outcome: "none" | "moved" | "merged-same" | "kept-account";
  /** The guest's Riot ID that was dropped (kept-account only), for a one-time note. */
  droppedRiotId?: { gameName: string; tagLine: string };
};

/**
 * Moves a guest's Riot ID and games into the account that just signed in
 * (docs/archive/milestone-4-plan.md, section 5), then deletes the guest. Everything
 * happens in one transaction. Safe to run twice: a guest that is already
 * gone, or a user that is not a guest, is left alone.
 */
export async function claimGuest(
  store: ClaimStore,
  { guestId, userId }: { guestId: string; userId: string },
): Promise<ClaimResult> {
  if (guestId === userId) return { outcome: "none" };

  return store.transaction(async (tx) => {
    if (!(await tx.isGuest(guestId)) || !(await tx.userExists(userId))) return { outcome: "none" };

    const guestRiot = await tx.getRiotAccount(guestId);
    if (!guestRiot) {
      // A guest only gets games by linking a Riot ID, so there is nothing to move.
      await tx.deleteUser(guestId);
      return { outcome: "none" };
    }

    const accountRiot = await tx.getRiotAccount(userId);
    const guestGames = await tx.listMatchIds(guestId);

    if (accountRiot && accountRiot.puuid !== guestRiot.puuid) {
      await tx.deleteRiotAccount(guestId);
      await forgetPlayerData(tx, { userId: guestId, puuid: guestRiot.puuid, matchIds: guestGames });
      await tx.deleteUser(guestId);
      return {
        outcome: "kept-account",
        droppedRiotId: { gameName: guestRiot.gameName, tagLine: guestRiot.tagLine },
      };
    }

    // Same Riot ID, or the account has none: the account gains the games it
    // lacks. Games it already has stay as they are; the guest's copies go
    // with the guest row.
    const accountGames = new Set(await tx.listMatchIds(userId));
    const missing = guestGames.filter((id) => !accountGames.has(id));
    if (missing.length > 0) await tx.movePlayerMatches(guestId, userId, missing);
    if (!accountRiot) await tx.moveRiotAccount(guestId, userId);
    await tx.deleteUser(guestId);
    return { outcome: accountRiot ? "merged-same" : "moved" };
  });
}

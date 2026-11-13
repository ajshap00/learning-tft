import type { RiotAccountDto } from "@/lib/riot/types";
import { forgetPlayerData, type ForgetStore } from "./forget";

/** The Riot link fields saved for a user. */
export type RiotLinkDetails = {
  puuid: string;
  gameName: string;
  tagLine: string;
  platform: string;
  region: string;
};

/** Storage linking needs, inside one transaction. */
export interface LinkTx extends ForgetStore {
  getRiotAccount(userId: string): Promise<{ puuid: string } | null>;
  createRiotAccount(userId: string, details: RiotLinkDetails): Promise<void>;
  /** Updates the link; `relinked` also resets linkedAt to now and clears lastSyncAt. */
  updateRiotAccount(userId: string, details: RiotLinkDetails, options: { relinked: boolean }): Promise<void>;
  /** Every match ID this user has a game for. */
  listMatchIds(userId: string): Promise<string[]>;
}

/** The database in the app (lib/db/store.ts), Maps in tests. */
export interface LinkStore {
  transaction<T>(work: (tx: LinkTx) => Promise<T>): Promise<T>;
}

/**
 * Saves the user's one linked Riot account. Linking a different account
 * replaces the old link, removes the user's games from the old account and
 * forgets the old account's data (lib/player/forget.ts): matches nobody else
 * has are deleted, and the old Riot ID is removed from the ones others have.
 */
export async function saveRiotLink(
  store: LinkStore,
  userId: string,
  account: RiotAccountDto,
  where: { platform: string; region: string },
): Promise<{ replaced: boolean }> {
  const details: RiotLinkDetails = {
    puuid: account.puuid,
    gameName: account.gameName,
    tagLine: account.tagLine,
    platform: where.platform,
    region: where.region,
  };

  return store.transaction(async (tx) => {
    const existing = await tx.getRiotAccount(userId);
    if (!existing) {
      await tx.createRiotAccount(userId, details);
      return { replaced: false };
    }

    if (existing.puuid === account.puuid) {
      // Same account; the name or tag may have changed since it was linked.
      await tx.updateRiotAccount(userId, details, { relinked: false });
      return { replaced: false };
    }

    const oldGames = await tx.listMatchIds(userId);
    await tx.updateRiotAccount(userId, details, { relinked: true });
    await forgetPlayerData(tx, { userId, puuid: existing.puuid, matchIds: oldGames });
    return { replaced: true };
  });
}

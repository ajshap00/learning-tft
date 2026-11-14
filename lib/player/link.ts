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
 * replaces the old link but keeps the user's games and coaching grades from
 * the old one as account history (owner, 2026-11-14); only deleting the
 * account removes them (lib/player/delete.ts). The old account's Riot ID is
 * removed from those matches and its cached ranks go (lib/player/forget.ts),
 * unless another user links it. Stored games know their own player
 * (`ownPuuid` in lib/matches/extract.ts), so they stay graded and shown.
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

    const games = await tx.listMatchIds(userId);
    await tx.updateRiotAccount(userId, details, { relinked: true });
    // No userId: the user's games stay; only the old Riot ID and cached ranks go.
    await forgetPlayerData(tx, { puuid: existing.puuid, matchIds: games });
    return { replaced: true };
  });
}

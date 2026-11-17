import type { ClaimTx } from "./claim";
import { forgetPlayerData, type ForgetStore } from "./forget";

/** Storage deleting a player needs, inside one transaction (the claim store's database version fits). */
export type DeleteTx = ForgetStore & Pick<ClaimTx, "getRiotAccount" | "listMatchIds" | "deleteUser">;

export interface DeleteStore {
  transaction<T>(work: (tx: DeleteTx) => Promise<T>): Promise<T>;
}

/**
 * Deletes a player and everything tied to them (docs/archive/milestone-4-plan.md,
 * section 6): the User row, and through the database their Riot link,
 * games, grades, lesson progress, quiz answers, sign-in methods and
 * sessions. Then the shared cleanup: matches nobody else has are deleted,
 * their Riot ID is removed from matches others keep, and their cached ranks
 * go. Works the same for a signed-in user and a guest. One transaction.
 */
export async function deletePlayer(store: DeleteStore, userId: string): Promise<{ deleted: boolean }> {
  return store.transaction(async (tx) => {
    const riot = await tx.getRiotAccount(userId);
    const matchIds = await tx.listMatchIds(userId);
    await tx.deleteUser(userId);
    if (riot) await forgetPlayerData(tx, { puuid: riot.puuid, matchIds });
    return { deleted: true };
  });
}

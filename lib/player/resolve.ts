import { isUserId } from "./userId";

/** What resolving the current player needs to know about one user row. */
export type PlayerRow<R> = {
  id: string;
  /** How many sign-in methods (Account rows) the user has. None means guest. */
  accounts: number;
  riotAccount: R | null;
};

export type ResolvedPlayer<R> = {
  userId: string;
  riotAccount: R | null;
  /** True when this player came from a sign-in session, false for a guest cookie. */
  signedIn: boolean;
};

/**
 * Who the current player is (docs/archive/milestone-4-plan.md, section 6): the
 * signed-in user first; otherwise the guest cookie, but only when that row is
 * a guest (no sign-in methods), so a copied or leftover cookie can never act
 * as a signed-in account. Pure: the lookup is passed in.
 */
export async function resolvePlayer<R>(
  { sessionUserId, guestCookie }: { sessionUserId: string | null | undefined; guestCookie: string | null | undefined },
  loadUser: (userId: string) => Promise<PlayerRow<R> | null>,
): Promise<ResolvedPlayer<R> | null> {
  if (sessionUserId) {
    const user = await loadUser(sessionUserId);
    return user ? { userId: user.id, riotAccount: user.riotAccount, signedIn: true } : null;
  }
  const guestId = guestUserId(guestCookie);
  if (!guestId) return null;
  const guest = await loadUser(guestId);
  return guest && guest.accounts === 0 ? { userId: guest.id, riotAccount: guest.riotAccount, signedIn: false } : null;
}

/** The guest cookie's user ID when it has the shape of one; never touches the database. */
export function guestUserId(cookie: string | null | undefined): string | null {
  return cookie && isUserId(cookie) ? cookie : null;
}

import type { Session } from "next-auth";
import type { ClaimResult } from "@/lib/player/claim";
import { UNVERIFIED_EMAIL_ERRORS } from "./sign-in";

/**
 * The Auth.js callbacks we own, as plain functions so tests can call them
 * without Auth.js or a database.
 */

/**
 * Whether this sign-in may go ahead. The email decides which account is
 * yours, so it must be one the provider has checked: Discord can hand over
 * an address its owner never confirmed (`verified`), and Google says so with
 * `email_verified`. A missing flag counts as not checked. Returning a path
 * makes Auth.js send the browser there, so /sign-in shows our own message
 * instead of the general "not allowed" one.
 */
export function signInCallback({
  account,
  profile,
}: {
  account?: { provider?: string } | null;
  profile?: Record<string, unknown> | null;
}): true | string {
  switch (account?.provider) {
    case "discord":
      return profile?.verified === true ? true : `/sign-in?error=${UNVERIFIED_EMAIL_ERRORS.discord}`;
    case "google":
      return profile?.email_verified === true ? true : `/sign-in?error=${UNVERIFIED_EMAIL_ERRORS.google}`;
    default:
      return true;
  }
}

/**
 * What a session shows the page and `/api/auth/session`: the user's ID and
 * email, and when it ends. A fresh object, so nothing else Auth.js passes in
 * (the session token, the user row's other columns) ever leaks out.
 */
export function sessionCallback({
  session,
  user,
}: {
  session: { expires: Date | string };
  user: { id: string; email?: string | null };
}): Session {
  const expires = session.expires instanceof Date ? session.expires.toISOString() : session.expires;
  return { user: { id: user.id, email: user.email ?? null }, expires };
}

/** What the sign-in event needs, passed in so tests use fakes (lib/auth/index.ts wires the real ones). */
export type ClaimOnSignInTools = {
  /** The guest user ID in this browser's cookie, or null. */
  readGuestId: () => Promise<string | null>;
  claim: (ids: { guestId: string; userId: string }) => Promise<ClaimResult>;
  clearGuestCookie: () => Promise<void>;
  /** Keeps the one-time note for Profile (does nothing for a claim that moved nothing). */
  saveClaimNote: (result: ClaimResult) => Promise<void>;
  /** Told the error's name only, never the user. */
  logError: (detail: string) => void;
};

/**
 * Auth.js `events.signIn`: moves this browser's guest data (Riot ID and
 * games) into the account that just signed in, then forgets the guest
 * cookie. Safe to repeat (claimGuest leaves anything but a guest alone), and
 * it runs again from POST /api/account/import, so a failure here is logged
 * and swallowed: signing in must never break because of it.
 */
export async function claimOnSignIn(
  { user }: { user: { id?: string | null } },
  tools: ClaimOnSignInTools,
): Promise<ClaimResult | null> {
  try {
    const guestId = await tools.readGuestId();
    if (!guestId || !user.id) return null;
    const result = await tools.claim({ guestId, userId: user.id });
    await tools.clearGuestCookie();
    await tools.saveClaimNote(result);
    return result;
  } catch (error) {
    tools.logError(error instanceof Error ? error.name : "non-error thrown");
    return null;
  }
}

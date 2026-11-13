import type { Session } from "next-auth";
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

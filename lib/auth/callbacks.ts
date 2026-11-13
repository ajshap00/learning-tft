import type { Session } from "next-auth";

/**
 * The Auth.js callbacks we own, as plain functions so tests can call them
 * without Auth.js or a database.
 *
 * Step 6 of docs/milestone-4-plan.md adds `events.signIn` here (moving guest
 * data into the account with `claimGuest`, lib/player/claim.ts).
 */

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

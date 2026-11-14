import "server-only";

/**
 * Who may use the features powered by the Riot API key (docs/technical-spec.md,
 * "Riot access"). Riot allows a development or personal key only for the
 * developer and a small private group, so linking, match sync, coaching
 * grades, ranks and the lobby are open only to the emails in the server-only
 * RIOT_TESTERS list (comma-separated, any case, spaces ignored). A missing or
 * empty list lets nobody in. Guests have no email, so they never match.
 * Sign-in providers already refuse unverified emails (lib/auth/callbacks.ts).
 */

/** The allowlist as lower-case emails. Read from the environment each call, so a change needs no code. */
export function riotTesterEmails(raw: string | undefined = process.env.RIOT_TESTERS): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.length > 0),
  );
}

/** True only for a signed-in user whose email is on RIOT_TESTERS. */
export function canUseRiot(
  user: { email?: string | null } | null | undefined,
  raw: string | undefined = process.env.RIOT_TESTERS,
): boolean {
  const email = user?.email?.trim().toLowerCase();
  if (!email) return false;
  return riotTesterEmails(raw).has(email);
}

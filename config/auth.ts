/**
 * Sign-in settings (Auth.js database sessions). Change lengths here, not in lib/auth.
 */

/** A sign-in lasts 30 days from the last visit. */
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

/** The 30 days are pushed back at most once a day, so most page loads only read the session row. */
export const SESSION_UPDATE_AGE_SECONDS = 24 * 60 * 60;

/** What we ask Discord for: who you are and your email address, nothing else. */
export const DISCORD_SCOPE = "identify email";

/** The one-time note about what moved into the account on sign-in waits this long for a page to show it. */
export const CLAIM_NOTE_MAX_AGE_SECONDS = 5 * 60;

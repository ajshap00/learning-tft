import "server-only";

import { cookies } from "next/headers";
import { CLAIM_NOTE_MAX_AGE_SECONDS } from "@/config/auth";
import { decodeClaimNote, encodeClaimNote, type ClaimNote } from "./claim-note";
import type { ClaimResult } from "./claim";
import { guestUserId } from "./resolve";

/**
 * The app's own cookies, all httpOnly. Reading works anywhere on the server;
 * setting and deleting only in route handlers and server actions.
 */

/** Holds the guest's user ID (a User row with no sign-in methods). Not signed. */
export const GUEST_COOKIE = "ltft_guest";
/** The one-time note about guest data moved into the account (see claim-note.ts). */
export const CLAIM_COOKIE = "ltft_claim";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function options(maxAge: number) {
  return { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge } as const;
}

/** The guest user ID from the cookie, if it looks valid. Does not touch the database. */
export async function readGuestUserId(): Promise<string | null> {
  return guestUserId((await cookies()).get(GUEST_COOKIE)?.value);
}

export async function setGuestCookie(userId: string): Promise<void> {
  (await cookies()).set(GUEST_COOKIE, userId, options(ONE_YEAR_SECONDS));
}

export async function clearGuestCookie(): Promise<void> {
  (await cookies()).delete(GUEST_COOKIE);
}

/** Saves the claim's note for Profile to show once; a claim that moved nothing saves none. */
export async function saveClaimNote(result: ClaimResult): Promise<void> {
  const value = encodeClaimNote(result);
  if (value) (await cookies()).set(CLAIM_COOKIE, value, options(CLAIM_NOTE_MAX_AGE_SECONDS));
}

export async function readClaimNote(): Promise<ClaimNote | null> {
  return decodeClaimNote((await cookies()).get(CLAIM_COOKIE)?.value);
}

export async function clearClaimNote(): Promise<void> {
  (await cookies()).delete(CLAIM_COOKIE);
}

/** Both Auth.js session cookie names (plain on http, __Secure- on https). */
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

/** Removes the sign-in session cookie, for when its session row is already gone (account deleted). */
export async function clearSessionCookies(): Promise<void> {
  const jar = await cookies();
  for (const name of SESSION_COOKIES) {
    // A __Secure- cookie can only be replaced by one marked secure.
    if (jar.has(name)) jar.set(name, "", { ...options(0), secure: name.startsWith("__Secure-") || options(0).secure });
  }
}

import "server-only";

import { cookies } from "next/headers";
import { getPrisma } from "@/lib/db/prisma";
import type { RiotAccount } from "@/lib/generated/prisma/client";

/**
 * Until accounts arrive (milestone 4), a player is a "guest" User row whose
 * ID is kept in an httpOnly cookie. All data hangs off that user ID, so
 * milestone 4 only adds an email and password to the same row.
 */

export const GUEST_COOKIE = "ltft_guest";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The guest user ID from the cookie, if it looks valid. Does not touch the database. */
export async function readGuestUserId(): Promise<string | null> {
  const value = (await cookies()).get(GUEST_COOKIE)?.value;
  return value && UUID.test(value) ? value : null;
}

export type CurrentPlayer = { userId: string; riotAccount: RiotAccount | null };

/** The current guest and their linked Riot account. Safe to call from pages. */
export async function getCurrentPlayer(): Promise<CurrentPlayer | null> {
  const userId = await readGuestUserId();
  if (!userId) return null;
  const user = await getPrisma().user.findUnique({
    where: { id: userId },
    select: { id: true, riotAccount: true },
  });
  return user ? { userId: user.id, riotAccount: user.riotAccount } : null;
}

/**
 * The current guest's user ID, creating the guest (and setting the cookie)
 * when there is none. Cookies can only be set from route handlers and server
 * functions, so only call this from there.
 */
export async function getOrCreateGuestUserId(): Promise<string> {
  const prisma = getPrisma();
  const existing = await readGuestUserId();
  if (existing) {
    const user = await prisma.user.findUnique({ where: { id: existing }, select: { id: true } });
    if (user) return user.id;
  }

  const user = await prisma.user.create({ data: {}, select: { id: true } });
  (await cookies()).set(GUEST_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  });
  return user.id;
}

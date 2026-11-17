import "server-only";

import { connection } from "next/server";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { getPrisma } from "@/lib/db/prisma";
import type { RiotAccount } from "@/lib/generated/prisma/client";
import { readGuestUserId } from "./cookies";
import { resolvePlayer, type PlayerRow } from "./resolve";

/**
 * The current player, in one place (docs/archive/milestone-4-plan.md, section 6).
 * A signed-in user (Auth.js session) comes first. Without one, a "guest"
 * User row whose ID is kept in the httpOnly `ltft_guest` cookie, accepted
 * only while that row has no sign-in methods. Every page and route that
 * shows a player's data asks here; none takes a user ID from the browser.
 * No new guests are made: linking a Riot ID is for signed-in private testers
 * (lib/access/riot-gate.ts). Existing guest rows still resolve here, so a
 * guest's data can be claimed on sign-in or deleted from Settings.
 */

export type SessionUser = { id: string; email: string | null };

/** The signed-in user, or null. Read once per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Per request, never prerendered: Auth.js draws random numbers before it
  // reads the cookie, which Cache Components only allows after this.
  await connection();
  const session = await auth();
  const id = session?.user?.id;
  return id ? { id, email: session.user?.email ?? null } : null;
});

async function loadPlayerRow(userId: string): Promise<PlayerRow<RiotAccount> | null> {
  const user = await getPrisma().user.findUnique({
    where: { id: userId },
    select: { id: true, riotAccount: true, _count: { select: { accounts: true } } },
  });
  return user ? { id: user.id, riotAccount: user.riotAccount, accounts: user._count.accounts } : null;
}

export type CurrentPlayer = { userId: string; riotAccount: RiotAccount | null; signedIn: boolean };

/** The current player and their linked Riot account, or null. Safe to call from pages; read once per request. */
export const getCurrentPlayer = cache(async (): Promise<CurrentPlayer | null> => {
  const [user, guestCookie] = await Promise.all([getSessionUser(), readGuestUserId()]);
  return resolvePlayer({ sessionUserId: user?.id, guestCookie }, loadPlayerRow);
});

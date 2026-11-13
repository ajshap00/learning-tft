import "server-only";

import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Discord from "next-auth/providers/discord";
import Google from "next-auth/providers/google";
import { DISCORD_SCOPE, SESSION_MAX_AGE_SECONDS, SESSION_UPDATE_AGE_SECONDS } from "@/config/auth";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaClaimStore } from "@/lib/db/store";
import { claimGuest } from "@/lib/player/claim";
import { clearGuestCookie, readGuestUserId, saveClaimNote } from "@/lib/player/cookies";
import { wrapAdapter } from "./adapter";
import { claimOnSignIn, sessionCallback, signInCallback } from "./callbacks";
import { providerCredentials } from "./sign-in";

/**
 * Auth.js: sign in with Google or Discord, sessions kept in the database
 * (Session table), so signing out ends a session at once.
 *
 * A provider is only switched on once both its ID and secret are set in the
 * environment, so the site runs before the owner registers the apps.
 * The same email on Google and Discord joins one account (owner's choice,
 * 2026-11-13). Auth.js calls this `allowDangerousEmailAccountLinking`. It is
 * safe here only because the signIn callback (lib/auth/callbacks.ts) refuses
 * any Google or Discord email the provider has not verified, and Auth.js runs
 * that callback before it links accounts: keep that check if you touch this.
 *
 * Built lazily (a function, read per request), so importing this file never
 * opens a database connection, at build time included.
 */
export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const google = providerCredentials("google");
  const discord = providerCredentials("discord");
  return {
    adapter: wrapAdapter(PrismaAdapter(getPrisma())),
    providers: [
      ...(google ? [Google({ ...google, allowDangerousEmailAccountLinking: true })] : []),
      // Discord now sends iss=https://discord.com on the callback (RFC 9207). Auth.js's Discord provider has no
      // issuer, so it compares against its placeholder and fails with "unexpected iss"; naming Discord's real
      // issuer fixes that (token and userinfo URLs are explicit, so no discovery request is made).
      ...(discord ? [Discord({ ...discord, issuer: "https://discord.com", allowDangerousEmailAccountLinking: true, authorization: { params: { scope: DISCORD_SCOPE } } })] : []),
    ],
    session: { strategy: "database", maxAge: SESSION_MAX_AGE_SECONDS, updateAge: SESSION_UPDATE_AGE_SECONDS },
    pages: { signIn: "/sign-in", error: "/sign-in" },
    callbacks: { signIn: signInCallback, session: sessionCallback },
    events: {
      async signIn(message) {
        await claimOnSignIn(message, {
          readGuestId: readGuestUserId,
          claim: (ids) => claimGuest(createPrismaClaimStore(getPrisma()), ids),
          clearGuestCookie,
          saveClaimNote,
          logError: (detail) => console.error(`[auth/claim] ${detail}`),
        });
      },
    },
  };
});

import "server-only";

import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Discord from "next-auth/providers/discord";
import Google from "next-auth/providers/google";
import { DISCORD_SCOPE, SESSION_MAX_AGE_SECONDS, SESSION_UPDATE_AGE_SECONDS } from "@/config/auth";
import { getPrisma } from "@/lib/db/prisma";
import { wrapAdapter } from "./adapter";
import { sessionCallback, signInCallback } from "./callbacks";
import { providerCredentials } from "./sign-in";

/**
 * Auth.js: sign in with Google or Discord, sessions kept in the database
 * (Session table), so signing out ends a session at once.
 *
 * A provider is only switched on once both its ID and secret are set in the
 * environment, so the site runs before the owner registers the apps.
 * `allowDangerousEmailAccountLinking` stays off (the default): the same email
 * on the other provider gets OAuthAccountNotLinked, shown on /sign-in.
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
      ...(google ? [Google(google)] : []),
      ...(discord ? [Discord({ ...discord, authorization: { params: { scope: DISCORD_SCOPE } } })] : []),
    ],
    session: { strategy: "database", maxAge: SESSION_MAX_AGE_SECONDS, updateAge: SESSION_UPDATE_AGE_SECONDS },
    pages: { signIn: "/sign-in", error: "/sign-in" },
    callbacks: { signIn: signInCallback, session: sessionCallback },
    // events.signIn: step 6 calls claimGuest here (lib/player/claim.ts).
  };
});

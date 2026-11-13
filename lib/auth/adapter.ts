import type { Adapter } from "next-auth/adapters";

/**
 * Narrows what Auth.js stores, on top of any base adapter (in practice
 * `PrismaAdapter(getPrisma())`, see lib/auth/index.ts):
 * - `createUser` passes on only the email and when it was verified, plus the
 *   random ID Auth.js made up (the Prisma adapter drops it and the database
 *   makes its own). Never the provider's name or picture.
 * - `linkAccount` passes on only who the account is (provider, the
 *   provider's ID for you, account type). The token fields are left out, so
 *   every token column stays null: we never call Google's or Discord's APIs,
 *   so we keep none of their tokens. Built from an allowlist, so an
 *   unexpected extra field from a provider never reaches the database.
 * Pure: no database or Auth.js runtime here, so tests pass a fake base.
 */
export function wrapAdapter(base: Adapter): Adapter {
  const { createUser, linkAccount } = base;
  if (!createUser || !linkAccount) throw new Error("The base adapter must support createUser and linkAccount.");
  return {
    ...base,
    createUser: (user) => createUser({ id: user.id, email: user.email, emailVerified: user.emailVerified }),
    linkAccount: (account) =>
      linkAccount({
        userId: account.userId,
        type: account.type,
        provider: account.provider,
        providerAccountId: account.providerAccountId,
      }),
  };
}

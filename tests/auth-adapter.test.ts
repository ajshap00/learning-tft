import { describe, expect, it, vi } from "vitest";
import type { Adapter, AdapterAccount, AdapterUser } from "next-auth/adapters";
import { wrapAdapter } from "@/lib/auth/adapter";

function fakeBase() {
  const calls = { createUser: [] as unknown[], linkAccount: [] as unknown[] };
  const base: Adapter = {
    createUser: vi.fn(async (user: AdapterUser) => {
      calls.createUser.push(user);
      return { ...user, id: "db-made-id" };
    }),
    linkAccount: vi.fn(async (account: AdapterAccount) => {
      calls.linkAccount.push(account);
      return account;
    }),
    getUser: vi.fn(async () => null),
  };
  return { base, calls };
}

const TOKEN_FIELDS = [
  "refresh_token",
  "access_token",
  "expires_at",
  "token_type",
  "scope",
  "id_token",
  "session_state",
] as const;

describe("wrapAdapter createUser", () => {
  it("passes on only the email and its verified time (plus Auth.js's throwaway id), never name or picture", async () => {
    const { base, calls } = fakeBase();
    const verified = new Date("2026-11-13T12:00:00Z");
    const profile = {
      id: "random-uuid",
      email: "player@example.com",
      emailVerified: verified,
      name: "Real Name",
      image: "https://example.com/face.png",
    } as AdapterUser;

    const created = await wrapAdapter(base).createUser!(profile);

    expect(calls.createUser).toEqual([{ id: "random-uuid", email: "player@example.com", emailVerified: verified }]);
    expect(Object.keys(calls.createUser[0] as object).sort()).toEqual(["email", "emailVerified", "id"]);
    expect(created.id).toBe("db-made-id");
  });
});

describe("wrapAdapter linkAccount", () => {
  it("keeps who the account is and drops every token", async () => {
    const { base, calls } = fakeBase();
    const account = {
      userId: "u1",
      type: "oidc",
      provider: "google",
      providerAccountId: "1234567890",
      refresh_token: "r",
      access_token: "a",
      expires_at: 1_800_000_000,
      token_type: "bearer",
      scope: "openid email profile",
      id_token: "jwt",
      session_state: "s",
    } as AdapterAccount;

    await wrapAdapter(base).linkAccount!(account);

    const saved = calls.linkAccount[0] as Record<string, unknown>;
    expect(saved).toEqual({ userId: "u1", type: "oidc", provider: "google", providerAccountId: "1234567890" });
    for (const field of TOKEN_FIELDS) expect(saved[field] ?? null).toBeNull();
  });

  it("never forwards unexpected extra fields from a provider's token response", async () => {
    const { base, calls } = fakeBase();
    const account = {
      userId: "u1",
      type: "oauth",
      provider: "discord",
      providerAccountId: "42",
      expires_in: 604800,
      refresh_token_expires_in: 99,
    } as unknown as AdapterAccount;

    await wrapAdapter(base).linkAccount!(account);

    expect(Object.keys(calls.linkAccount[0] as object).sort()).toEqual([
      "provider",
      "providerAccountId",
      "type",
      "userId",
    ]);
  });
});

describe("wrapAdapter", () => {
  it("leaves the other methods as the base adapter's", () => {
    const { base } = fakeBase();
    expect(wrapAdapter(base).getUser).toBe(base.getUser);
  });

  it("refuses a base adapter without createUser or linkAccount", () => {
    expect(() => wrapAdapter({})).toThrow();
  });
});

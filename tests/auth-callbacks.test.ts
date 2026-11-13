import { describe, expect, it } from "vitest";
import { sessionCallback, signInCallback } from "@/lib/auth/callbacks";
import { signInErrorMessage } from "@/lib/auth/sign-in";

describe("signInCallback", () => {
  const discord = { provider: "discord" };
  const google = { provider: "google" };

  it("lets a Discord sign-in through only when Discord has checked the email", () => {
    expect(signInCallback({ account: discord, profile: { verified: true, email: "a@b.c" } })).toBe(true);
    for (const profile of [{ verified: false }, {}, { verified: "true" }, null, undefined]) {
      const result = signInCallback({ account: discord, profile });
      expect(result).toBe("/sign-in?error=DiscordEmailUnverified");
    }
  });

  it("lets a Google sign-in through only when Google has checked the email", () => {
    expect(signInCallback({ account: google, profile: { email_verified: true } })).toBe(true);
    for (const profile of [{ email_verified: false }, {}, { verified: true }, null]) {
      expect(signInCallback({ account: google, profile })).toBe("/sign-in?error=GoogleEmailUnverified");
    }
  });

  it("sends a refused sign-in to a page with a plain message", () => {
    const path = signInCallback({ account: discord, profile: { verified: false } }) as string;
    const code = new URL(path, "http://localhost").searchParams.get("error");
    expect(signInErrorMessage(code)).toBe("Verify your email in Discord first, then try again.");
    const googlePath = signInCallback({ account: google, profile: { email_verified: false } }) as string;
    expect(signInErrorMessage(new URL(googlePath, "http://localhost").searchParams.get("error"))).toMatch(/Google/);
  });

  it("does not stand in the way of other sign-in kinds", () => {
    expect(signInCallback({ account: { provider: "dev" }, profile: null })).toBe(true);
    expect(signInCallback({ account: null })).toBe(true);
  });
});

describe("sessionCallback", () => {
  const expires = new Date("2026-12-13T00:00:00Z");
  const user = {
    id: "u1",
    email: "player@example.com",
    emailVerified: new Date("2026-11-13T00:00:00Z"),
    createdAt: new Date("2026-11-01T00:00:00Z"),
    tipsEnabled: true,
    name: "Real Name",
    image: "https://example.com/face.png",
  };

  it("exposes only the user's id and email, and when the session ends", () => {
    const result = sessionCallback({
      // What Auth.js passes with database sessions: the session row plus the user.
      session: { expires, sessionToken: "secret-token", userId: "u1", user } as never,
      user,
    });

    expect(result).toEqual({ user: { id: "u1", email: "player@example.com" }, expires: expires.toISOString() });
    expect(Object.keys(result).sort()).toEqual(["expires", "user"]);
    expect(Object.keys(result.user!).sort()).toEqual(["email", "id"]);
  });

  it("never passes the session token or the user's other columns through", () => {
    const result = sessionCallback({
      session: { expires, sessionToken: "secret-token", userId: "u1" } as never,
      user,
    });
    const text = JSON.stringify(result);
    for (const leaked of ["secret-token", "sessionToken", "userId", "tipsEnabled", "Real Name", "face.png"]) {
      expect(text).not.toContain(leaked);
    }
  });

  it("keeps an expiry that is already a string", () => {
    const result = sessionCallback({ session: { expires: "2026-12-13T00:00:00.000Z" }, user: { id: "u1", email: null } });
    expect(result).toEqual({ user: { id: "u1", email: null }, expires: "2026-12-13T00:00:00.000Z" });
  });
});

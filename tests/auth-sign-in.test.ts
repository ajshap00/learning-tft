import { describe, expect, it } from "vitest";
import {
  isSignInProviderId,
  providerCredentials,
  providerReady,
  safeNext,
  signInErrorMessage,
} from "@/lib/auth/sign-in";

describe("safeNext", () => {
  it("keeps a path on this site", () => {
    expect(safeNext("/settings")).toBe("/settings");
    expect(safeNext("/matches/EUW1_123?tab=lobby")).toBe("/matches/EUW1_123?tab=lobby");
    expect(safeNext("/")).toBe("/");
  });

  it("sends anything else home", () => {
    for (const bad of [
      "//evil.com",
      "/\\evil.com",
      "/%09/evil.com".replace("%09", "\t"),
      "https://evil.com",
      "evil.com",
      "javascript:alert(1)",
      "",
      " /settings",
      "/a b",
      "/x\ny",
      "/" + "a".repeat(600),
      null,
      undefined,
      42,
    ]) {
      expect(safeNext(bad)).toBe("/");
    }
  });
});

describe("providers", () => {
  it("knows only Google and Discord", () => {
    expect(isSignInProviderId("google")).toBe(true);
    expect(isSignInProviderId("discord")).toBe(true);
    expect(isSignInProviderId("github")).toBe(false);
    expect(isSignInProviderId(undefined)).toBe(false);
  });

  it("is ready only when both the ID and the secret are set", () => {
    expect(providerReady("google", {})).toBe(false);
    expect(providerReady("google", { AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "" })).toBe(false);
    expect(providerReady("google", { AUTH_GOOGLE_ID: "  ", AUTH_GOOGLE_SECRET: "s" })).toBe(false);
    expect(providerReady("google", { AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "s" })).toBe(true);
    expect(providerReady("discord", { AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "s" })).toBe(false);
    expect(providerCredentials("discord", { AUTH_DISCORD_ID: "d", AUTH_DISCORD_SECRET: "x" })).toEqual({
      clientId: "d",
      clientSecret: "x",
    });
  });
});

describe("signInErrorMessage", () => {
  it("explains the other-button case plainly", () => {
    expect(signInErrorMessage("OAuthAccountNotLinked")).toBe(
      "You signed in with the other button before. Use that one.",
    );
  });

  it("has a general line for unknown codes and nothing when there is no error", () => {
    expect(signInErrorMessage("SomethingNew")).toMatch(/try again/);
    expect(signInErrorMessage(undefined)).toBeNull();
    expect(signInErrorMessage("")).toBeNull();
    expect(signInErrorMessage(["a"])).toBeNull();
  });
});

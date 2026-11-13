import { describe, expect, it } from "vitest";
import { sessionCallback } from "@/lib/auth/callbacks";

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

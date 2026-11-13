import { describe, expect, it } from "vitest";
import { claimNoteText, decodeClaimNote, encodeClaimNote } from "@/lib/player/claim-note";
import { guestUserId, resolvePlayer, type PlayerRow } from "@/lib/player/resolve";

const SIGNED_IN = "11111111-1111-4111-8111-111111111111";
const GUEST = "22222222-2222-4222-8222-222222222222";
const OTHER_ACCOUNT = "33333333-3333-4333-8333-333333333333";

function lookup(rows: PlayerRow<string>[]) {
  const asked: string[] = [];
  const load = async (id: string) => {
    asked.push(id);
    return rows.find((r) => r.id === id) ?? null;
  };
  return { load, asked };
}

const rows: PlayerRow<string>[] = [
  { id: SIGNED_IN, accounts: 1, riotAccount: "riot-of-account" },
  { id: GUEST, accounts: 0, riotAccount: "riot-of-guest" },
  { id: OTHER_ACCOUNT, accounts: 2, riotAccount: null },
];

describe("resolvePlayer", () => {
  it("takes the signed-in user first, even with a guest cookie", async () => {
    const { load, asked } = lookup(rows);
    const player = await resolvePlayer({ sessionUserId: SIGNED_IN, guestCookie: GUEST }, load);
    expect(player).toEqual({ userId: SIGNED_IN, riotAccount: "riot-of-account", signedIn: true });
    expect(asked).toEqual([SIGNED_IN]);
  });

  it("falls back to the guest cookie when nobody is signed in", async () => {
    const { load } = lookup(rows);
    expect(await resolvePlayer({ sessionUserId: null, guestCookie: GUEST }, load)).toEqual({
      userId: GUEST,
      riotAccount: "riot-of-guest",
      signedIn: false,
    });
  });

  it("refuses a guest cookie that points at a user with a sign-in method", async () => {
    // A copied or leftover cookie must never act as a signed-in account
    // (it would let /api/riot/link relink that account's Riot ID).
    const { load } = lookup(rows);
    expect(await resolvePlayer({ sessionUserId: undefined, guestCookie: OTHER_ACCOUNT }, load)).toBeNull();
    expect(await resolvePlayer({ sessionUserId: undefined, guestCookie: SIGNED_IN }, load)).toBeNull();
  });

  it("gives null for a missing row or a cookie that is not a user ID, without asking the database for junk", async () => {
    const { load, asked } = lookup(rows);
    expect(await resolvePlayer({ sessionUserId: null, guestCookie: "44444444-4444-4444-8444-444444444444" }, load)).toBeNull();
    expect(await resolvePlayer({ sessionUserId: null, guestCookie: "not-a-uuid'; drop table" }, load)).toBeNull();
    expect(await resolvePlayer({ sessionUserId: null, guestCookie: "" }, load)).toBeNull();
    expect(await resolvePlayer({ sessionUserId: null, guestCookie: null }, load)).toBeNull();
    expect(asked).toEqual(["44444444-4444-4444-8444-444444444444"]);
  });

  it("gives null when the session's user row is gone", async () => {
    const { load } = lookup(rows);
    expect(await resolvePlayer({ sessionUserId: "55555555-5555-4555-8555-555555555555", guestCookie: GUEST }, load)).toBeNull();
  });
});

describe("guestUserId", () => {
  it("accepts only the shape of a user ID", () => {
    expect(guestUserId(GUEST)).toBe(GUEST);
    expect(guestUserId("abc")).toBeNull();
    expect(guestUserId(undefined)).toBeNull();
  });
});

describe("claim note", () => {
  it("round-trips each outcome that moved something, and saves nothing when nothing moved", () => {
    expect(encodeClaimNote({ outcome: "none" })).toBeNull();
    expect(decodeClaimNote(encodeClaimNote({ outcome: "moved" }))).toEqual({ outcome: "moved" });
    expect(decodeClaimNote(encodeClaimNote({ outcome: "merged-same" }))).toEqual({ outcome: "merged-same" });
    const kept = encodeClaimNote({ outcome: "kept-account", droppedRiotId: { gameName: "Old Name", tagLine: "EUW" } });
    expect(decodeClaimNote(kept)).toEqual({ outcome: "kept-account", dropped: "Old Name#EUW" });
  });

  it("ignores a cookie it did not write", () => {
    for (const bad of [undefined, "", "not json", "{}", '{"outcome":"none"}', '{"outcome":"kept-account"}', "x".repeat(500)]) {
      expect(decodeClaimNote(bad)).toBeNull();
    }
  });

  it("says plainly which Riot ID the account kept", () => {
    expect(claimNoteText({ outcome: "kept-account", dropped: "Old#EUW" }, "Mine#NA1")).toBe(
      "This browser had Old#EUW linked. Your account keeps Mine#NA1. You can change it on the Riot ID page.",
    );
    expect(claimNoteText({ outcome: "moved" }, "Mine#NA1")).toMatch(/now saved to your account/);
  });
});

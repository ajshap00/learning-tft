import { describe, expect, it } from "vitest";
import { claimGuest } from "@/lib/player/claim";
import { addGame, createPlayerFake, emptyDb, gamesOf, link, storedMatch } from "./helpers/playerFakes";

const GUEST = "guest";
const ACCOUNT = "account";

/** A guest (no email) and a signed-in account (with an email). */
function setup() {
  const db = emptyDb();
  db.users.set(GUEST, null);
  db.users.set(ACCOUNT, "me@example.com");
  return createPlayerFake(db);
}

function addMatch(fake: ReturnType<typeof setup>, id: string, puuid: string, name: string) {
  fake.db.matches.set(id, storedMatch(id, [{ puuid, name }, { puuid: "stranger" }]));
}

describe("claimGuest", () => {
  it("deletes an empty guest and changes nothing else", async () => {
    const fake = setup();
    link(fake.db, ACCOUNT, "B");
    const result = await claimGuest(fake.store, { guestId: GUEST, userId: ACCOUNT });
    expect(result).toEqual({ outcome: "none" });
    expect(fake.db.users.has(GUEST)).toBe(false);
    expect(fake.db.riotAccounts.get(ACCOUNT)?.puuid).toBe("B");
  });

  it("moves the guest's Riot ID and games to an account without one; grades follow", async () => {
    const fake = setup();
    link(fake.db, GUEST, "A");
    const syncedAt = fake.db.riotAccounts.get(GUEST)!.lastSyncAt;
    addMatch(fake, "M1", "A", "Ann");
    addMatch(fake, "M2", "A", "Ann");
    const g1 = addGame(fake.db, GUEST, "M1");
    const g2 = addGame(fake.db, GUEST, "M2");

    const result = await claimGuest(fake.store, { guestId: GUEST, userId: ACCOUNT });

    expect(result).toEqual({ outcome: "moved" });
    expect(fake.db.users.has(GUEST)).toBe(false);
    expect(fake.db.riotAccounts.has(GUEST)).toBe(false);
    expect(fake.db.riotAccounts.get(ACCOUNT)).toMatchObject({ puuid: "A", lastSyncAt: syncedAt });
    expect(gamesOf(fake.db, ACCOUNT)).toEqual(["M1", "M2"]);
    // Same rows, so the grades hanging off them are untouched.
    expect(fake.db.playerMatches.get(g1)).toMatchObject({ userId: ACCOUNT, grade: `grade-of-${g1}` });
    expect(fake.db.playerMatches.get(g2)).toMatchObject({ userId: ACCOUNT, grade: `grade-of-${g2}` });
    expect(fake.db.matches.size).toBe(2);
  });

  it("same Riot ID on both: keeps the account's link and adds only the games it lacks", async () => {
    const fake = setup();
    link(fake.db, GUEST, "A", "Guest copy");
    link(fake.db, ACCOUNT, "A", "Account copy");
    addMatch(fake, "M1", "A", "Ann");
    addMatch(fake, "M2", "A", "Ann");
    addMatch(fake, "M3", "A", "Ann");
    const accountM1 = addGame(fake.db, ACCOUNT, "M1");
    addGame(fake.db, ACCOUNT, "M2");
    addGame(fake.db, GUEST, "M2"); // collides with the account's M2
    const guestM3 = addGame(fake.db, GUEST, "M3");
    fake.db.leagueEntries.add("na1:A");

    const result = await claimGuest(fake.store, { guestId: GUEST, userId: ACCOUNT });

    expect(result).toEqual({ outcome: "merged-same" });
    expect(fake.db.riotAccounts.get(ACCOUNT)?.gameName).toBe("Account copy");
    expect(fake.db.riotAccounts.has(GUEST)).toBe(false);
    expect(gamesOf(fake.db, ACCOUNT)).toEqual(["M1", "M2", "M3"]);
    expect(fake.db.playerMatches.size).toBe(3);
    expect(fake.db.playerMatches.get(accountM1)?.userId).toBe(ACCOUNT);
    expect(fake.db.playerMatches.get(guestM3)?.userId).toBe(ACCOUNT);
    expect(fake.db.users.has(GUEST)).toBe(false);
    // Nothing to forget: the Riot ID is still linked.
    expect(fake.db.matches.size).toBe(3);
    expect(JSON.stringify(fake.db.matches.get("M2"))).toContain("Ann");
    expect(fake.db.leagueEntries.has("na1:A")).toBe(true);
    expect(fake.calls).not.toContain("deleteLeagueEntries");
  });

  it("different Riot IDs: the account's wins, the guest's is dropped and forgotten", async () => {
    const fake = setup();
    link(fake.db, GUEST, "A", "Ann");
    link(fake.db, ACCOUNT, "B", "Bo");
    addMatch(fake, "M1", "A", "Ann"); // only the guest had it
    fake.db.matches.set("M2", storedMatch("M2", [{ puuid: "A", name: "Ann" }, { puuid: "B", name: "Bo" }]));
    addGame(fake.db, GUEST, "M1");
    addGame(fake.db, GUEST, "M2");
    addGame(fake.db, ACCOUNT, "M2");
    fake.db.leagueEntries.add("na1:A");
    fake.db.leagueEntries.add("na1:B");

    const result = await claimGuest(fake.store, { guestId: GUEST, userId: ACCOUNT });

    expect(result).toEqual({ outcome: "kept-account", droppedRiotId: { gameName: "Ann", tagLine: "TAG" } });
    expect(fake.db.riotAccounts.get(ACCOUNT)?.puuid).toBe("B");
    expect(fake.db.riotAccounts.has(GUEST)).toBe(false);
    expect(fake.db.users.has(GUEST)).toBe(false);
    expect(gamesOf(fake.db, ACCOUNT)).toEqual(["M2"]);
    expect(fake.db.playerMatches.size).toBe(1);
    // The cleanup ran: orphan match gone, shared match without the guest's name, ranks cleared.
    expect(fake.calls).toContain("deleteUnlinkedMatches");
    expect(fake.db.matches.has("M1")).toBe(false);
    expect(JSON.stringify(fake.db.matches.get("M2"))).not.toContain("Ann");
    expect(JSON.stringify(fake.db.matches.get("M2"))).toContain("Bo");
    expect([...fake.db.leagueEntries]).toEqual(["na1:B"]);
  });

  it("a second run does nothing", async () => {
    const fake = setup();
    link(fake.db, GUEST, "A");
    addMatch(fake, "M1", "A", "Ann");
    addGame(fake.db, GUEST, "M1");
    await claimGuest(fake.store, { guestId: GUEST, userId: ACCOUNT });
    fake.calls.length = 0;

    const again = await claimGuest(fake.store, { guestId: GUEST, userId: ACCOUNT });

    expect(again).toEqual({ outcome: "none" });
    expect(fake.calls).toEqual(["isGuest"]);
    expect(gamesOf(fake.db, ACCOUNT)).toEqual(["M1"]);
    expect(fake.db.riotAccounts.get(ACCOUNT)?.puuid).toBe("A");
  });

  it("refuses a 'guest' that has signed in, touching nothing", async () => {
    const fake = setup();
    fake.db.users.set("other-account", "other@example.com");
    link(fake.db, "other-account", "A");
    addMatch(fake, "M1", "A", "Ann");
    addGame(fake.db, "other-account", "M1");

    const result = await claimGuest(fake.store, { guestId: "other-account", userId: ACCOUNT });

    expect(result).toEqual({ outcome: "none" });
    expect(fake.calls).toEqual(["isGuest"]);
    expect(fake.db.users.has("other-account")).toBe(true);
    expect(gamesOf(fake.db, "other-account")).toEqual(["M1"]);
    expect(fake.db.riotAccounts.has(ACCOUNT)).toBe(false);
  });

  it("does nothing when the account is missing or is the guest itself", async () => {
    const fake = setup();
    link(fake.db, GUEST, "A");
    expect(await claimGuest(fake.store, { guestId: GUEST, userId: "missing" })).toEqual({ outcome: "none" });
    expect(await claimGuest(fake.store, { guestId: GUEST, userId: GUEST })).toEqual({ outcome: "none" });
    expect(fake.db.users.has(GUEST)).toBe(true);
    expect(fake.db.riotAccounts.get(GUEST)?.puuid).toBe("A");
  });
});

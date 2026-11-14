import { describe, expect, it } from "vitest";
import { deletePlayer } from "@/lib/player/delete";
import { saveRiotLink } from "@/lib/player/link";
import { addGame, createPlayerFake, emptyDb, gamesOf, link, storedMatch } from "./helpers/playerFakes";

const WHERE = { platform: "na1", region: "americas" };

function setup() {
  const db = emptyDb();
  db.users.set("u1", 0);
  return createPlayerFake(db);
}

describe("saveRiotLink", () => {
  it("creates the first link", async () => {
    const { db, store } = setup();
    const result = await saveRiotLink(store, "u1", { puuid: "A", gameName: "Ann", tagLine: "NA1" }, WHERE);
    expect(result).toEqual({ replaced: false });
    expect(db.riotAccounts.get("u1")).toMatchObject({ puuid: "A", gameName: "Ann", lastSyncAt: null });
  });

  it("updates the name of the same account, keeping its games and sync time", async () => {
    const { db, store } = setup();
    link(db, "u1", "A");
    db.matches.set("M1", storedMatch("M1", [{ puuid: "A", name: "Ann" }]));
    addGame(db, "u1", "M1");
    const result = await saveRiotLink(store, "u1", { puuid: "A", gameName: "Renamed", tagLine: "NA1" }, WHERE);
    expect(result).toEqual({ replaced: false });
    expect(db.riotAccounts.get("u1")).toMatchObject({ gameName: "Renamed", lastSyncAt: expect.any(Date) });
    expect(gamesOf(db, "u1")).toEqual(["M1"]);
  });

  it("replacing with a different account keeps the user's games as history, forgetting only the old name and ranks", async () => {
    const { db, store } = setup();
    db.users.set("u2", 0);
    link(db, "u1", "A");
    link(db, "u2", "B");
    db.matches.set("M1", storedMatch("M1", [{ puuid: "A", name: "Ann" }]));
    db.matches.set("M2", storedMatch("M2", [{ puuid: "A", name: "Ann" }, { puuid: "B", name: "Bo" }]));
    addGame(db, "u1", "M1");
    addGame(db, "u1", "M2");
    addGame(db, "u2", "M2");
    db.leagueEntries.add("na1:A");

    const result = await saveRiotLink(store, "u1", { puuid: "C", gameName: "Cat", tagLine: "NA1" }, WHERE);

    expect(result).toEqual({ replaced: true });
    expect(db.riotAccounts.get("u1")).toMatchObject({ puuid: "C", gameName: "Cat", lastSyncAt: null });
    expect(gamesOf(db, "u1")).toEqual(["M1", "M2"]);
    expect(db.matches.has("M1")).toBe(true);
    expect(JSON.stringify(db.matches.get("M1"))).not.toContain("Ann");
    expect(JSON.stringify(db.matches.get("M2"))).not.toContain("Ann");
    expect(JSON.stringify(db.matches.get("M2"))).toContain("Bo");
    expect(gamesOf(db, "u2")).toEqual(["M2"]);
    expect(db.leagueEntries.has("na1:A")).toBe(false);
  });

  it("deleting the account after a Riot ID change still removes the kept games and their unshared matches", async () => {
    const { db, store } = setup();
    db.users.set("u2", 0);
    link(db, "u1", "A");
    link(db, "u2", "B");
    db.matches.set("M1", storedMatch("M1", [{ puuid: "A", name: "Ann" }]));
    db.matches.set("M2", storedMatch("M2", [{ puuid: "A", name: "Ann" }, { puuid: "B", name: "Bo" }]));
    addGame(db, "u1", "M1");
    addGame(db, "u1", "M2");
    addGame(db, "u2", "M2");
    await saveRiotLink(store, "u1", { puuid: "C", gameName: "Cat", tagLine: "NA1" }, WHERE);

    await deletePlayer(store, "u1");

    expect(db.users.has("u1")).toBe(false);
    expect(gamesOf(db, "u1")).toEqual([]);
    expect(db.matches.has("M1")).toBe(false);
    expect(JSON.stringify(db.matches.get("M2"))).not.toContain("Ann");
    expect(gamesOf(db, "u2")).toEqual(["M2"]);
  });
});

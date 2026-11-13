import { describe, expect, it } from "vitest";
import { hasPlayerName } from "@/lib/matches/extract";
import { deletePlayer } from "@/lib/player/delete";
import { addGame, createPlayerFake, emptyDb, gamesOf, link, storedMatch } from "./helpers/playerFakes";

function setup() {
  const db = emptyDb();
  db.users.set("me", 1);
  db.users.set("other", 0);
  return createPlayerFake(db);
}

describe("deletePlayer", () => {
  it("deletes the user, their games, their unshared matches and cached ranks; shared matches lose only their name", async () => {
    const fake = setup();
    link(fake.db, "me", "P");
    link(fake.db, "other", "Q");
    fake.db.matches.set("M1", storedMatch("M1", [{ puuid: "P", name: "Me" }]));
    fake.db.matches.set("M2", storedMatch("M2", [{ puuid: "P", name: "Me" }, { puuid: "Q", name: "Other" }]));
    addGame(fake.db, "me", "M1");
    addGame(fake.db, "me", "M2");
    addGame(fake.db, "other", "M2");
    fake.db.leagueEntries.add("na1:P");
    fake.db.leagueEntries.add("na1:Q");

    expect(await deletePlayer(fake.store, "me")).toEqual({ deleted: true });

    expect(fake.db.users.has("me")).toBe(false);
    expect(fake.db.riotAccounts.has("me")).toBe(false);
    expect(gamesOf(fake.db, "me")).toEqual([]);
    expect(fake.db.matches.has("M1")).toBe(false);
    expect(fake.db.matches.has("M2")).toBe(true);
    expect(hasPlayerName(fake.db.matches.get("M2")!, "P")).toBe(false);
    expect(hasPlayerName(fake.db.matches.get("M2")!, "Q")).toBe(true);
    expect([...fake.db.leagueEntries]).toEqual(["na1:Q"]);
    expect(gamesOf(fake.db, "other")).toEqual(["M2"]);
  });

  it("deletes a guest with no Riot ID without touching anything else", async () => {
    const fake = setup();
    link(fake.db, "me", "P");
    await deletePlayer(fake.store, "other");
    expect(fake.db.users.has("other")).toBe(false);
    expect(fake.db.riotAccounts.get("me")?.puuid).toBe("P");
    expect(fake.calls).not.toContain("deleteLeagueEntries");
  });
});

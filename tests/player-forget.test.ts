import { describe, expect, it } from "vitest";
import { forgetPlayerData } from "@/lib/player/forget";
import { addGame, createPlayerFake, emptyDb, gamesOf, link, storedMatch } from "./helpers/playerFakes";

const OLD = "puuid-old";
const OTHER = "puuid-other";

/** User u1 had OLD linked and played M1 (alone) and M2 (with OTHER, whose user u2 also has it). */
function setup() {
  const db = emptyDb();
  db.users.set("u1", null);
  db.users.set("u2", null);
  link(db, "u2", OTHER);
  db.matches.set("M1", storedMatch("M1", [{ puuid: OLD, name: "Old Name" }, { puuid: "p3" }]));
  db.matches.set("M2", storedMatch("M2", [{ puuid: OLD, name: "Old Name" }, { puuid: OTHER, name: "Kept" }]));
  db.matches.set("M3", storedMatch("M3", [{ puuid: OTHER, name: "Kept" }]));
  addGame(db, "u1", "M1");
  addGame(db, "u1", "M2");
  addGame(db, "u2", "M2");
  addGame(db, "u2", "M3");
  db.leagueEntries.add(`na1:${OLD}`);
  db.leagueEntries.add(`euw1:${OLD}`);
  db.leagueEntries.add(`na1:${OTHER}`);
  return createPlayerFake(db);
}

describe("forgetPlayerData", () => {
  it("deletes the user's games and a match nobody else has", async () => {
    const { db, forgetStore } = setup();
    await forgetPlayerData(forgetStore, { userId: "u1", puuid: OLD, matchIds: ["M1", "M2"] });
    expect(gamesOf(db, "u1")).toEqual([]);
    expect(db.matches.has("M1")).toBe(false);
  });

  it("keeps a match someone else has, without this player's name", async () => {
    const { db, forgetStore } = setup();
    await forgetPlayerData(forgetStore, { userId: "u1", puuid: OLD, matchIds: ["M1", "M2"] });
    const m2 = db.matches.get("M2")!;
    expect(JSON.stringify(m2)).not.toContain("Old Name");
    expect(m2.info.participants.find((p) => p.puuid === OLD)?.placement).toBeDefined();
    expect(m2.info.participants.find((p) => p.puuid === OTHER)?.riotIdGameName).toBe("Kept");
    expect(gamesOf(db, "u2")).toEqual(["M2", "M3"]);
    expect(db.matches.has("M3")).toBe(true);
  });

  it("deletes this player's cached ranks on every platform, and only theirs", async () => {
    const { db, forgetStore } = setup();
    await forgetPlayerData(forgetStore, { userId: "u1", puuid: OLD, matchIds: ["M1", "M2"] });
    expect([...db.leagueEntries]).toEqual([`na1:${OTHER}`]);
  });

  it("works when the caller already deleted the games (no userId)", async () => {
    const { db, forgetStore } = setup();
    for (const [id, pm] of db.playerMatches) if (pm.userId === "u1") db.playerMatches.delete(id);
    await forgetPlayerData(forgetStore, { puuid: OLD, matchIds: ["M1", "M2"] });
    expect(db.matches.has("M1")).toBe(false);
    expect(JSON.stringify(db.matches.get("M2"))).not.toContain("Old Name");
  });

  it("keeps the name when another user still has this same Riot ID linked", async () => {
    const { db, forgetStore } = setup();
    link(db, "u2", OLD);
    await forgetPlayerData(forgetStore, { userId: "u1", puuid: OLD, matchIds: ["M1", "M2"] });
    expect(db.matches.has("M1")).toBe(false);
    expect(JSON.stringify(db.matches.get("M2"))).toContain("Old Name");
  });

  it("only rewrites matches that still hold the name", async () => {
    const { forgetStore, calls } = setup();
    await forgetPlayerData(forgetStore, { userId: "u1", puuid: OLD, matchIds: ["M1", "M2"] });
    await forgetPlayerData(forgetStore, { puuid: OLD, matchIds: ["M2"] });
    expect(calls.filter((c) => c === "saveMatchRaw")).toHaveLength(1);
  });

  it("with no games, only clears the cached ranks", async () => {
    const { db, forgetStore, calls } = setup();
    await forgetPlayerData(forgetStore, { userId: "u1", puuid: OLD, matchIds: [] });
    expect(calls).toEqual(["deleteLeagueEntries"]);
    expect(gamesOf(db, "u1")).toEqual(["M1", "M2"]);
  });
});

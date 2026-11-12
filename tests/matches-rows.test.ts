import { describe, expect, it } from "vitest";
import { describeSyncResult, toPlayerGames, type StoredGame } from "@/lib/matches/rows";
import { unknownUnit } from "@/lib/sets/catalog";

const STANDARD = new Set([1090, 1100]);
const label = (id: number) => (id === 1100 ? "Ranked" : id === 1090 ? "Normal" : "Other mode");

function game(matchId: string, queueId: number, day: number, lastRound = 28): StoredGame {
  return {
    matchId,
    placement: 3,
    level: 8,
    lastRound,
    match: { queueId, playedAt: new Date(Date.UTC(2026, 10, day)) },
  };
}

describe("toPlayerGames", () => {
  it("shows standard games newest first and counts the rest", () => {
    const result = toPlayerGames(
      [game("A", 1100, 1), game("B", 1230, 5), game("C", 1090, 3, 13)],
      STANDARD,
      label,
    );
    expect(result.games.map((g) => g.matchId)).toEqual(["C", "A"]);
    expect(result.otherModeCount).toBe(1);
    expect(result.games[0]).toEqual({
      matchId: "C",
      placement: 3,
      level: 8,
      lastStage: "3-2",
      playedAt: "2026-11-03T00:00:00.000Z",
      queueLabel: "Normal",
      grade: null,
      mainUnit: null,
      tryNext: null,
    });
  });

  it("adds the coaching grade letter and number when there is one", () => {
    const graded = { ...game("A", 1100, 1), grade: { letter: "B", overall: 67.9 } };
    const odd = { ...game("B", 1100, 2), grade: { letter: "Z", overall: 10 } };
    const result = toPlayerGames([graded, odd], STANDARD, label);
    expect(result.games.find((g) => g.matchId === "A")?.grade).toEqual({ letter: "B", overall: 67.9 });
    expect(result.games.find((g) => g.matchId === "B")?.grade).toBeNull();
  });

  it("pictures each game with its most valuable unit", () => {
    const info = {
      cheap: { ...unknownUnit("cheap"), name: "Cheap", cost: 1, splashUrl: "https://example.test/cheap.png" },
      rare: { ...unknownUnit("rare"), name: "Rare", cost: 5 },
    };
    const withTeam = {
      ...game("A", 1100, 1),
      match: { queueId: 1100, playedAt: new Date(Date.UTC(2026, 10, 1)), setNumber: 18 },
      // A 2-star 1-cost (value 3) loses to a 1-star 5-cost (value 5); unknown units are skipped.
      units: [{ characterId: "cheap", stars: 2 }, { characterId: "rare", stars: 1 }, { characterId: "mystery", stars: 3 }, "junk"],
    };
    const unitInfo = (set: number, id: string) => (set === 18 ? info[id as keyof typeof info] : undefined);
    const [row] = toPlayerGames([withTeam], STANDARD, label, unitInfo).games;
    expect(row.mainUnit).toEqual(info.rare);
    expect(toPlayerGames([withTeam], STANDARD, label).games[0].mainUnit).toBeNull();
  });

  it("names the subject to try next from the stored summary", () => {
    const summary = { praise: { area: null, text: "x" }, nextTime: { area: "gold", text: "y" }, lessonId: "gold" };
    const withFix = { ...game("A", 1100, 1), grade: { letter: "B", overall: 67.9, summary } };
    const noFix = { ...game("B", 1100, 2), grade: { letter: "S", overall: 95, summary: { ...summary, nextTime: null } } };
    const odd = { ...game("C", 1100, 3), grade: { letter: "A", overall: 80, summary: { nextTime: { area: "nonsense" } } } };
    const rows = toPlayerGames([withFix, noFix, odd], STANDARD, label).games;
    expect(rows.find((g) => g.matchId === "A")?.tryNext).toBe("Gold");
    expect(rows.find((g) => g.matchId === "B")?.tryNext).toBeNull();
    expect(rows.find((g) => g.matchId === "C")?.tryNext).toBeNull();
  });
});

const synced = {
  status: "synced" as const,
  newGames: 0,
  newStandardGames: 0,
  newOtherModeGames: 0,
  fetchedFromRiot: 0,
  reusedFromCache: 0,
  partial: false,
};

describe("describeSyncResult", () => {
  it("explains the 2-minute limit", () => {
    expect(describeSyncResult({ status: "cooldown", retryAfterSeconds: 95 })).toEqual({
      tone: "info",
      message: "You checked for new games a moment ago. You can check again in about 2 minutes.",
    });
  });

  it("says when there is nothing new", () => {
    expect(describeSyncResult(synced).message).toBe(
      "You're up to date. No new games since last time.",
    );
  });

  it("counts new games and mentions other modes", () => {
    const { tone, message } = describeSyncResult({
      ...synced,
      newGames: 20,
      newStandardGames: 18,
      newOtherModeGames: 2,
    });
    expect(tone).toBe("success");
    expect(message).toBe(
      "Found 18 new games. 2 games from other modes were saved but aren't shown.",
    );
  });

  it("uses singular words for one game", () => {
    const { message } = describeSyncResult({
      ...synced,
      newGames: 2,
      newStandardGames: 1,
      newOtherModeGames: 1,
    });
    expect(message).toBe("Found 1 new game. 1 game from other modes was saved but isn't shown.");
  });

  it("says when the rate limit cut the sync short", () => {
    const { message } = describeSyncResult({
      ...synced,
      newGames: 5,
      newStandardGames: 5,
      partial: true,
      retryAfterSeconds: 40,
    });
    expect(message).toBe(
      "Found 5 new games. Riot asked us to slow down, so some games are still waiting. Check again in about 40 seconds.",
    );
  });
});

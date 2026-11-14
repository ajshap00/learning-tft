import { describe, expect, it } from "vitest";
import {
  hasPlayerName,
  ownPuuid,
  patchFromGameVersion,
  removeOtherPlayersNames,
  removePlayerName,
  toMatchRecord,
  toPlayerMatchRecord,
} from "@/lib/matches/extract";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "./fixtures/match.json";
import { LINKED_PUUID } from "./helpers/riotFakes";

const match = fixture as RiotMatchDto;
const linked = match.info.participants.find((p) => p.puuid === LINKED_PUUID)!;

describe("toMatchRecord", () => {
  it("reads the match fields, leaving the patch empty", () => {
    const record = toMatchRecord(match, "americas");
    expect(record).toEqual({
      id: "NA1_5676114372",
      region: "americas",
      setNumber: 18,
      patch: null,
      queueId: 1100,
      playedAt: new Date(1794172479885),
      raw: match,
    });
  });
});

describe("patchFromGameVersion", () => {
  it("returns null for the placeholder text Riot sends today", () => {
    expect(patchFromGameVersion("TFT Unreal Version ?.?.?.?")).toBeNull();
    expect(patchFromGameVersion(undefined)).toBeNull();
  });

  it("reads major.minor from the older format, in case Riot brings it back", () => {
    expect(
      patchFromGameVersion("Version 15.4.660.6131 (Feb 11 2025/10:11:54) [PUBLIC] <Releases/15.4>"),
    ).toBe("15.4");
  });
});

describe("toPlayerMatchRecord", () => {
  it("reads the linked player's numbers", () => {
    const record = toPlayerMatchRecord(match, LINKED_PUUID);
    expect(record).toMatchObject({
      placement: 7,
      level: 8,
      lastRound: 28,
      goldLeft: linked.gold_left,
      damageToPlayers: 0,
      playersEliminated: 0,
    });
    expect(record?.units).toHaveLength(linked.units.length);
    expect(record?.units[0]).toEqual({
      characterId: linked.units[0].character_id,
      stars: linked.units[0].tier,
      rarity: linked.units[0].rarity,
      items: linked.units[0].itemNames ?? [],
    });
    expect(record?.traits).toHaveLength(linked.traits.length);
    expect(record?.traits[0]).toEqual({
      name: linked.traits[0].name,
      numUnits: linked.traits[0].num_units,
      style: linked.traits[0].style,
      tierCurrent: linked.traits[0].tier_current,
      tierTotal: linked.traits[0].tier_total,
    });
  });

  it("returns null when the player is not in the match", () => {
    expect(toPlayerMatchRecord(match, "someone-else")).toBeNull();
  });
});

describe("removeOtherPlayersNames", () => {
  it("keeps the linked player's name and drops everyone else's", () => {
    const clean = removeOtherPlayersNames(match, LINKED_PUUID);
    for (const p of clean.info.participants) {
      if (p.puuid === LINKED_PUUID) {
        expect(p.riotIdGameName).toBe("Practice Player");
        expect(p.riotIdTagline).toBe("TEST");
      } else {
        expect(p).not.toHaveProperty("riotIdGameName");
        expect(p).not.toHaveProperty("riotIdTagline");
      }
    }
    expect(JSON.stringify(clean)).not.toContain("Other Player");
  });

  it("keeps all eight players' numbers for lobby comparison", () => {
    const clean = removeOtherPlayersNames(match, LINKED_PUUID);
    expect(clean.info.participants).toHaveLength(8);
    expect(clean.info.participants.map((p) => p.placement).sort()).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);
  });

  it("does not change the original", () => {
    removeOtherPlayersNames(match, LINKED_PUUID);
    expect(JSON.stringify(match)).toContain("Other Player");
  });
});

describe("removePlayerName", () => {
  const other = match.info.participants.find((p) => p.puuid !== LINKED_PUUID)!;

  it("drops only that player's name, keeping their numbers and everyone else", () => {
    const clean = removePlayerName(match, LINKED_PUUID);
    const own = clean.info.participants.find((p) => p.puuid === LINKED_PUUID)!;
    expect(own).not.toHaveProperty("riotIdGameName");
    expect(own).not.toHaveProperty("riotIdTagline");
    expect(own.placement).toBe(linked.placement);
    expect(clean.info.participants).toHaveLength(8);
    const otherAfter = clean.info.participants.find((p) => p.puuid === other.puuid)!;
    expect(otherAfter.riotIdGameName).toBe(other.riotIdGameName);
    expect(JSON.stringify(clean)).not.toContain("Practice Player");
  });

  it("does not change the original", () => {
    removePlayerName(match, LINKED_PUUID);
    expect(linked.riotIdGameName).toBe("Practice Player");
  });

  it("leaves a match without that player, or without a player list, as it was", () => {
    expect(removePlayerName(match, "someone-else")).toEqual(match);
    const broken = { metadata: match.metadata, info: {} } as unknown as RiotMatchDto;
    expect(removePlayerName(broken, LINKED_PUUID)).toEqual(broken);
  });
});

describe("hasPlayerName", () => {
  it("says whether the stored match still holds that player's name", () => {
    expect(hasPlayerName(match, LINKED_PUUID)).toBe(true);
    expect(hasPlayerName(removePlayerName(match, LINKED_PUUID), LINKED_PUUID)).toBe(false);
    expect(hasPlayerName(match, "someone-else")).toBe(false);
    expect(hasPlayerName({ info: {} } as unknown as RiotMatchDto, LINKED_PUUID)).toBe(false);
  });
});

describe("ownPuuid", () => {
  const game = { placement: linked.placement, level: linked.level, lastRound: linked.last_round };

  it("is the linked PUUID when the player is in the game", () => {
    expect(ownPuuid(match, game, LINKED_PUUID)).toBe(LINKED_PUUID);
  });

  it("finds the seat of a game kept from a Riot ID linked before", () => {
    expect(ownPuuid(match, game, "new-account")).toBe(LINKED_PUUID);
  });

  it("finds the old seat even when the new account sat in the same lobby", () => {
    const other = match.info.participants.find((p) => p.puuid !== LINKED_PUUID)!;
    expect(ownPuuid(match, game, other.puuid)).toBe(LINKED_PUUID);
  });

  it("gives every seat of the fixture a single match", () => {
    for (const p of match.info.participants) {
      expect(ownPuuid(match, { placement: p.placement, level: p.level, lastRound: p.last_round }, "x")).toBe(p.puuid);
    }
  });

  it("is null when no participant fits, or the stored JSON has no participants", () => {
    expect(ownPuuid(match, { ...game, placement: 99 }, "x")).toBeNull();
    expect(ownPuuid({} as RiotMatchDto, game, LINKED_PUUID)).toBeNull();
  });
});

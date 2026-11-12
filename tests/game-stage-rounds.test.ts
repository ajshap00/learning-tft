import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { parseRoundList, stageRounds } from "@/lib/game/stage-rounds";

describe("stage tracker rounds from data/rules.json", () => {
  it("reads the augment rounds list", () => {
    expect(parseRoundList("2-1, 3-2 and 4-2")).toEqual(["2-1", "3-2", "4-2"]);
    expect(parseRoundList("")).toEqual([]);
  });

  it("gives one round per round of the stage, ending with the monster round", () => {
    const rounds = stageRounds("3-5");
    expect(rounds).toHaveLength(rules.monsterRound);
    expect(rounds.map((r) => r.name)[0]).toBe("3-1");
    expect(rounds[rules.carouselRound - 1].kind).toBe("carousel");
    expect(rounds[rules.monsterRound - 1].kind).toBe("monster");
  });

  it("marks augment rounds and fights, and which rounds are past, now and next", () => {
    const rounds = stageRounds("3-5", { carouselRound: 4, monsterRound: 7, augmentRounds: "2-1, 3-2 and 4-2" });
    expect(rounds.map((r) => r.kind)).toEqual(["fight", "augment", "fight", "carousel", "fight", "fight", "monster"]);
    expect(rounds.map((r) => r.when)).toEqual(["past", "past", "past", "past", "now", "next", "next"]);
  });

  it("returns nothing for a malformed stage", () => {
    expect(stageRounds("soon")).toEqual([]);
  });
});

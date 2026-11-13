import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { firstPlayerFightStage, lossDamage, stageBaseDamage } from "@/lib/game/player-damage";

describe("firstPlayerFightStage", () => {
  it("skips stage 1, which is the opening encounter and monster rounds", () => {
    expect(rules.openingEncounterRound).toBe("1-1");
    expect(stageBaseDamage(1)).toBe(0);
    expect(firstPlayerFightStage()).toBe(2);
  });

  it("is the first stage where a lost fight costs health", () => {
    const first = firstPlayerFightStage();
    expect(stageBaseDamage(first)).toBeGreaterThan(0);
    for (let stage = 1; stage < first; stage++) expect(stageBaseDamage(stage)).toBe(0);
    expect(lossDamage(first, 4)).toBe(stageBaseDamage(first) + 4 * rules.playerDamagePerUnit);
  });
});

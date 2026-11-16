import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { enemyTeamCap, fightRoundsBefore, firstPlayerFightStage, healthProblem, healthRange, lossDamage, stageBaseDamage, streakResults } from "@/lib/game/player-damage";
import { getLevelling, roundKey } from "@/lib/levelling";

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

describe("healthRange: the health the damage rules can reach by a round", () => {
  it("counts the player fights before a round, skipping stage 1, carousels and monster rounds", () => {
    expect(fightRoundsBefore("2-1")).toEqual([]);
    expect(fightRoundsBefore("3-2").map((f) => `${f.stage}-${f.round}`)).toEqual(["2-1", "2-2", "2-3", "2-5", "2-6", "3-1"]);
    expect(fightRoundsBefore("4-2")).toHaveLength(11);
  });

  it("caps the enemy units left standing at the level reached by then plus enemyUnitsAbovePace", () => {
    // The assumption, generous on purpose: the whole enemy team survives, and it is one level ahead of the
    // fastest pace in data/levelling.json with one extra team slot.
    const pace = getLevelling().normal;
    const levelBy = (round: string) => Math.max(...pace.filter((r) => Math.min(...[r.winning, r.mixed, r.losing].map(roundKey)) <= roundKey(round)).map((r) => r.level));
    for (const round of ["2-1", "2-5", "3-2", "4-1", "5-3"]) {
      const [stage, at] = round.split("-").map(Number);
      expect(enemyTeamCap({ stage, round: at }), round).toBe(levelBy(round) + rules.enemyUnitsAbovePace);
    }
    expect(rules.enemyUnitsAbovePace).toBeGreaterThanOrEqual(1);
  });

  it("is everything lost to the biggest boards at the low end, and only the stated losses at the high end", () => {
    const worst = fightRoundsBefore("3-3").reduce((sum, f) => sum + lossDamage(f.stage, enemyTeamCap(f)), 0);
    expect(healthRange("3-3")).toEqual({ min: rules.startingHealth - worst, max: rules.startingHealth, fights: 7 });
    // Two stated losses at 3-1 and 3-2 cost at least the base plus one unit each; earlier fights unknown.
    expect(healthRange("3-3", "LL").max).toBe(rules.startingHealth - 2 * lossDamage(3, 1));
    // A stated win costs nothing.
    expect(healthRange("3-3", "W".repeat(7))).toMatchObject({ min: rules.startingHealth, max: rules.startingHealth });
  });

  it("writes a streak as results, with the fight before it going the other way", () => {
    expect(streakResults(0, 6)).toBe("");
    expect(streakResults(-3, 3)).toBe("LLL");
    expect(streakResults(-3, 6)).toBe("WLLL");
    expect(streakResults(2, 6)).toBe("LWW");
  });

  it("names the impossible: 27 at 3-3 (audit L-12), more results than fights, health above the stated losses", () => {
    expect(healthProblem("3-3", 27)).toMatch(/lower than the damage rules allow/);
    expect(healthProblem("3-3", 45)).toBeNull();
    expect(healthProblem("2-2", 100, "LL")).toMatch(/2 results, but only 1 player fights/);
    expect(healthProblem("3-2", 95, "LLL")).toMatch(/higher than 3 lost fights allow/);
  });
});

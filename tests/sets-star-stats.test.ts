import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { scaleByStar, statsByStar } from "@/lib/sets/star-stats";

describe("health and attack damage per star", () => {
  it("uses the multipliers in data/rules.json", () => {
    expect(rules.healthStarMultipliers).toEqual([1, 1.8, 3.24]);
    expect(rules.attackDamageStarMultipliers).toEqual([1, 1.5, 2.25]);
  });

  it("scales health 1 / 1.8 / 3.24 and rounds to whole numbers", () => {
    expect(statsByStar({ health: 650, attackDamage: null }).health).toEqual([650, 1170, 2106]);
    expect(scaleByStar(555, rules.healthStarMultipliers)).toEqual([555, 999, 1798]);
  });

  it("keeps saved per-star attack damage, else scales the 1-star value by 1.5 per star", () => {
    expect(statsByStar({ health: null, attackDamage: 40, attackDamageByStar: [40, 60, 90] }).attackDamage).toEqual([40, 60, 90]);
    expect(statsByStar({ health: null, attackDamage: 40 }).attackDamage).toEqual([40, 60, 90]);
    expect(statsByStar({ health: null, attackDamage: null })).toEqual({ health: null, attackDamage: null });
  });

  it("works out attack damage when saved per-star values disagree with the multipliers", () => {
    expect(statsByStar({ health: 650, attackDamage: 30, attackDamageByStar: [30, 45, 45] }).attackDamage).toEqual([30, 45, 68]);
    expect(statsByStar({ health: null, attackDamage: 50, attackDamageByStar: [50, 75, 112.5] }).attackDamage).toEqual([50, 75, 113]);
  });

  it("shows a 700-health unit as 700 / 1260 / 2268", () => {
    expect(statsByStar({ health: 700, attackDamage: null }).health).toEqual([700, 1260, 2268]);
  });
});

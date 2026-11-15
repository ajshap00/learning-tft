import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { lessonValues } from "@/lib/lessons";
import { ruleExamplePlaceholders } from "@/lib/lessons/rule-examples";

describe("ruleExamplePlaceholders", () => {
  const v = ruleExamplePlaceholders();

  it("gives the 2-star and 3-star multipliers against one copy", () => {
    expect(v.healthMultiplier2Star).toBe(rules.healthStarMultipliers[1]);
    expect(v.attackDamageMultiplier2Star).toBe(rules.attackDamageStarMultipliers[1]);
    expect(String(v.healthMultiplier2Star)).toBe("1.8");
    expect(String(v.attackDamageMultiplier2Star)).toBe("1.5");
    expect(v.healthMultiplier3Star).toBe(Math.round(rules.healthStarMultipliers[2] * 10) / 10);
    expect(v).not.toHaveProperty("healthMultiplier1Star");
  });

  it("rounds a multiplier to one decimal and drops a trailing zero", () => {
    const w = ruleExamplePlaceholders({ ...rules, healthStarMultipliers: [1, 1.849, 3.24], attackDamageStarMultipliers: [1, 2, 4] });
    expect(String(w.healthMultiplier2Star)).toBe("1.8");
    expect(String(w.attackDamageMultiplier2Star)).toBe("2");
  });

  it("counts the copies left in the pool and the copies still needed", () => {
    expect(v.poolLeftCost3With10Taken).toBe(rules.poolCopiesCost3 - 10);
    expect(v.poolLeftCost4With8Taken).toBe(rules.poolCopiesCost4 - 8);
    expect(v.poolLeftCost5With2Taken).toBe(rules.poolCopiesCost5 - 2);
    expect(v.toThreeStarWith2Held).toBe(rules.copiesForThreeStar - 2);
    expect(v.toTwoStarWith1Held).toBe(rules.copiesToUpgrade - 1);
    expect(v).not.toHaveProperty("toTwoStarWith4Held");
  });

  it("works out interest steps and a 2-star's cost and sell price", () => {
    expect(v.interestStep2Gold).toBe(2 * rules.interestPerGold);
    expect(v.interestStep3Gold).toBe(3 * rules.interestPerGold);
    expect(v.goldBelowInterestStep3).toBe(3 * rules.interestPerGold - 1);
    expect(v.twoStarCost3Gold).toBe(rules.copiesToUpgrade * 3);
    expect(v.twoStarCost3Sell).toBe(rules.copiesToUpgrade * 3 - rules.upgradedSellLoss);
    const w = ruleExamplePlaceholders({ ...rules, fullSellBackCost: 3 });
    expect(w.twoStarCost3Sell).toBe(w.twoStarCost3Gold);
  });

  it("never goes below 0 when more copies are taken than the pool holds", () => {
    const w = ruleExamplePlaceholders({ ...rules, poolCopiesCost3: 9 });
    expect(w.poolLeftCost3With10Taken).toBe(0);
  });

  it("is part of what lesson text can name", () => {
    const values = lessonValues();
    for (const [key, value] of Object.entries(v)) expect(values[key], key).toBe(value);
  });
});

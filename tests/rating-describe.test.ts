import { describe, expect, it } from "vitest";
import { AREA_INFO, LETTER_LABELS } from "@/content/grading";
import { areaFactLine, listText, notEnoughDataLine, placeText, selfChecks, strengthComparison } from "@/lib/rating/describe";
import { gradeGame } from "@/lib/rating/grade";
import type { AreaFacts, GradedArea } from "@/lib/rating/types";
import { components, defensive, finished, input, offensive, player, roundOfStage, unit, units } from "./helpers/ratingFakes";

function area<K extends GradedArea["area"]>(name: K, facts: AreaFacts[K]): GradedArea {
  return { area: name, status: "graded", score: 50, letter: "C", facts } as GradedArea;
}

const ITEM_FACTS: AreaFacts["items"] = {
  looseComponents: 0,
  looseOn: [],
  unitsWithFinishedItems: 2,
  hasFullCarry: true,
  hasFrontLine: true,
  carryRuleApplies: true,
  carry: { name: "Jinx", cost: 4, stars: 2 },
  tank: { name: "Vi", cost: 3, stars: 2 },
  wrongRole: [],
  penalties: { looseComponents: 0, noFullCarry: 0, noFrontLine: 0, wrongRole: 0 },
};

const BANNED = /\b(bad|wrong|rank|ranked|ranking|rating|mmr|elo)\b/i;

describe("detail screen wording", () => {
  it("writes a fact line with a number for every graded area", () => {
    const games = [
      player({ placement: 1, goldLeft: 40, units: [unit(4, 2, finished(3)), ...units(7, 3, 2)] }),
      player({ placement: 6, goldLeft: 12, lastRound: roundOfStage(4, 2), level: 7, units: [unit(1, 1, components(1)), ...units(6, 2, 1)] }),
      player({ placement: 3, goldLeft: 0, units: [unit(4, 2, offensive(3)), unit(3, 2, defensive(2)), unit(2, 2, components(2)), ...units(5, 3, 2)] }),
    ];
    for (const me of games) {
      const areas = gradeGame(input(me)).areas.filter((a): a is GradedArea => a.status === "graded");
      expect(areas.length).toBe(6);
      for (const area of areas) {
        const line = areaFactLine(area);
        expect(line).toMatch(/\d/);
        expect(line).not.toMatch(BANNED);
      }
    }
  });

  it("turns leftover gold into shop refreshes and experience buys from the rules", () => {
    expect(areaFactLine(area("gold", { goldLeft: 39, placement: 5 }))).toBe(
      "Ended with 39 gold: 19 shop refreshes or 9 experience buys left unspent.",
    );
    expect(areaFactLine(area("gold", { goldLeft: 40, placement: 1 }))).toMatch(/^Won with 40 gold/);
  });

  it("names the board style and the level to aim for", () => {
    const highCost = { kind: "high-cost", rerollCost: null } as const;
    expect(areaFactLine(area("levelling", { level: 7, expectedLevel: 8, stage: 5, style: highCost }))).toBe(
      "Level 7 in stage 5 on a high-cost board: aim for 8.",
    );
    expect(
      areaFactLine(area("levelling", { level: 7, expectedLevel: 7, stage: 5, style: { kind: "reroll", rerollCost: 2 } })),
    ).toBe("Level 7 in stage 5 on a 2-cost reroll board: on pace (the goal is 7).");
  });

  it("names the best upgrade", () => {
    expect(
      areaFactLine(area("upgrades", { upgradeValue: 18, top4MedianUpgradeValue: 23, best: { name: "Ashe", cost: 5, stars: 2 } })),
    ).toBe("Upgrades worth 18 against about 23 for the top 4. Best: Ashe, a 2-star 5-cost unit.");
  });

  it("names the biggest item problem with its units, or the carry and tank", () => {
    expect(areaFactLine(area("items", ITEM_FACTS))).toBe("Your carry Jinx held damage items and your tank Vi defensive ones.");
    const wrong = { ...ITEM_FACTS, wrongRole: [{ unit: "Lux", items: ["Bramble Vest", "Warmog's Armor"] }], penalties: { ...ITEM_FACTS.penalties, wrongRole: 15 } };
    expect(areaFactLine(area("items", wrong))).toBe(
      "Defensive items on Lux (Bramble Vest and Warmog's Armor), a back-line damage dealer: give them to your front line, like Vi.",
    );
    const loose = { ...ITEM_FACTS, looseComponents: 2, looseOn: ["Shen", "Sett"], penalties: { ...ITEM_FACTS.penalties, looseComponents: 30 } };
    expect(areaFactLine(area("items", loose))).toMatch(/^2 item parts left unbuilt on Shen and Sett/);
    const bare = { ...ITEM_FACTS, tank: null, hasFrontLine: false, penalties: { ...ITEM_FACTS.penalties, noFrontLine: 10 } };
    expect(areaFactLine(area("items", bare))).toMatch(/^No unit held 2 defensive items/);
  });

  it("says how many places the fights won or lost against team strength", () => {
    expect(areaFactLine(area("positioning", { placement: 3, expectedPlacement: 5, boardsRanked: 8 }))).toBe(
      "Your team was about the 5th strongest of 8 and you finished 3rd: your fights won you 2 places.",
    );
    expect(areaFactLine(area("positioning", { placement: 6, expectedPlacement: 3, boardsRanked: 8 }))).toMatch(/but you finished 6th/);
  });

  it("names the core units in the scouting line", () => {
    expect(areaFactLine(area("scouting", { contesters: 1, coreUnitIds: ["a", "b", "c"], coreNames: ["A", "B", "C"] }))).toBe(
      "1 other player also held 2 or more of A, B and C, so copies were harder to find.",
    );
  });

  it("joins names in plain English", () => {
    expect(listText(["A"])).toBe("A");
    expect(listText(["A", "B"])).toBe("A and B");
    expect(listText(["A", "B", "C"])).toBe("A, B and C");
  });

  it("writes self-checks that name the carry and the gold held", () => {
    const checks = selfChecks([area("items", ITEM_FACTS), area("gold", { goldLeft: 12, placement: 5 })]);
    expect(checks[0]).toMatch(/did Jinx die before it cast/);
    expect(checks[1]).toMatch(/the 12 gold you held at the end/);
    expect(checks.some((c) => /bench/.test(c))).toBe(true);
    expect(checks.some((c) => /later update/.test(c))).toBe(true);
    expect(selfChecks([])[0]).toMatch(/your main damage dealer/);
  });

  it("compares team strength with the top 4 in percent", () => {
    expect(strengthComparison(64, 112.5)).toBe("about 57% as strong as");
    expect(strengthComparison(100, 100)).toBe("about as strong as");
    expect(strengthComparison(94, 100)).toBe("about 94% as strong as");
    expect(strengthComparison(107, 96.5)).toBe("about 11% stronger than");
  });

  it("words expected places, including ties", () => {
    expect(placeText(3)).toBe("3rd");
    expect(placeText(3.5)).toBe("3rd to 4th");
  });

  it("explains every 'not enough data' reason", () => {
    for (const reason of ["sparse-board", "no-lobby-data", "too-short"] as const) {
      expect(notEnoughDataLine(reason)).toMatch(/left out/);
    }
  });

  it("never uses banned words in area names, letter labels or self-checks", () => {
    const text = [
      ...Object.values(AREA_INFO).flatMap((a) => [a.name, a.measures]),
      ...Object.values(LETTER_LABELS),
      ...selfChecks([area("items", ITEM_FACTS), area("gold", { goldLeft: 12, placement: 5 })]),
      ...selfChecks([]),
    ].join(" ");
    expect(text).not.toMatch(BANNED);
  });
});

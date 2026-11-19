import { describe, expect, it } from "vitest";
import { AREA_INFO, LETTER_LABELS } from "@/content/grading";
import { areaFactLine, notEnoughDataLine, placeText, selfChecks, strengthComparison } from "@/lib/rating/describe";
import { gradeGame } from "@/lib/rating/grade";
import type { AreaFacts, GradedArea } from "@/lib/rating/types";
import { components, defensive, finished, input, itemFacts, offensive, player, roundOfStage, unit, units } from "./helpers/ratingFakes";
import { listWords } from "@/lib/format";

function area<K extends GradedArea["area"]>(name: K, facts: AreaFacts[K]): GradedArea {
  return { area: name, status: "graded", score: 50, letter: "C", facts } as GradedArea;
}

const ITEM_FACTS = itemFacts();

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

  it("turns leftover gold into rerolls and experience buys from the rules", () => {
    expect(areaFactLine(area("gold", { goldLeft: 39, placement: 5 }))).toBe(
      "Ended with 39 gold: 19 rerolls or 9 experience buys left unspent.",
    );
    expect(areaFactLine(area("gold", { goldLeft: 40, placement: 1 }))).toMatch(/^Won with 40 gold/);
  });

  it("names the board style and the level to aim for", () => {
    const highCost = { kind: "high-cost", rerollCost: null } as const;
    expect(areaFactLine(area("levelling", { level: 7, expectedLevel: 8, stage: 5, style: highCost }))).toBe(
      "Level 7 in stage 5 on a high-cost board: the goal for a game that long is 8.",
    );
    expect(
      areaFactLine(area("levelling", { level: 7, expectedLevel: 7, stage: 5, style: { kind: "reroll", rerollCost: 2 } })),
    ).toBe("Level 7 in stage 5 on a 2-cost reroll board: right for how long you lasted (the goal is 7).");
  });

  it("names the best upgrade", () => {
    expect(
      areaFactLine(area("upgrades", { upgradeValue: 18, top4MedianUpgradeValue: 23, best: { name: "Ashe", cost: 5, stars: 2 } })),
    ).toBe("Upgrades worth 18 against about 23 for the top 4. Best: Ashe, a 2-star 5-cost unit.");
  });

  it("names the biggest item problem with its units, or the carry and tank", () => {
    expect(areaFactLine(area("items", ITEM_FACTS))).toBe("Your carry Jinx held 3 items and your tank Vi defensive ones.");
    const wrong = itemFacts({ wrongRole: [{ unit: "Lux", items: ["Bramble Vest", "Warmog's Armor"] }], penalties: { wrongRole: 15 } });
    expect(areaFactLine(area("items", wrong))).toBe(
      "Defensive items on Lux (Bramble Vest and Warmog's Armor), a back-line damage dealer: give them to your front line, like Vi.",
    );
    const loose = itemFacts({ looseComponents: 2, looseOn: ["Shen", "Sett"], penalties: { looseComponents: 30 } });
    expect(areaFactLine(area("items", loose))).toMatch(/^2 components left unbuilt on Shen and Sett/);
    const bare = itemFacts({ frontLineDefensive: 1, hasFrontLine: false, penalties: { noFrontLine: 10 } });
    expect(areaFactLine(area("items", bare))).toMatch(/^Your front line held 1 defensive item: give your tanks 3 or more/);
    const few = itemFacts({ finishedItems: 8, top4MedianFinishedItems: 13, penalties: { fewItems: 23 } });
    expect(areaFactLine(area("items", few))).toMatch(/^Your team held 8 finished items against about 13 for the top 4\. Teams that last longer/);
    // Any other rule that took points off speaks first, even when the item count took off more.
    const both = itemFacts({ frontLineDefensive: 2, hasFrontLine: false, penalties: { fewItems: 23, noFrontLine: 5 } });
    expect(areaFactLine(area("items", both))).toMatch(/^Your front line held 2 defensive items/);
    const short = itemFacts({ carryItems: 1, hasFullCarry: false, penalties: { noFullCarry: 20 } });
    expect(areaFactLine(area("items", short))).toMatch(/^Your main carry Jinx held 1 finished item: stack 3 on it/);
    const damage = itemFacts({ wrongDamage: { unit: "Lux", damage: "magic", items: ["Deathblade", "Infinity Edge"] }, penalties: { wrongDamage: 10 } });
    expect(areaFactLine(area("items", damage))).toBe(
      "Lux deals magic damage but held attack items (Deathblade and Infinity Edge): give it ability power items instead.",
    );
    const low = itemFacts({ lowValue: [{ unit: "Poppy", items: ["Bramble Vest"] }], penalties: { lowValue: 5 } });
    expect(areaFactLine(area("items", low))).toMatch(/^Items on Poppy, a 1-star unit \(Bramble Vest\): put them on units/);
  });

  it("says how many places above or below team strength you finished", () => {
    expect(areaFactLine(area("positioning", { placement: 3, expectedPlacement: 5, boardsRanked: 8 }))).toBe(
      "Your team was about the 5th strongest of 8 and you finished 3rd, 2 places higher than its strength suggested.",
    );
    expect(areaFactLine(area("positioning", { placement: 6, expectedPlacement: 3, boardsRanked: 8 }))).toBe(
      "Your team was about the 3rd strongest of 8 but you finished 6th, 3 places lower than its strength suggested.",
    );
  });

  it("names the core units in the contested-units line, as overlap between final teams", () => {
    expect(areaFactLine(area("scouting", { contesters: 1, coreUnitIds: ["a", "b", "c"], coreNames: ["A", "B", "C"] }))).toBe(
      "1 other final team also held 2 or more of A, B and C. Units in more than one team share the same copies.",
    );
    expect(areaFactLine(area("scouting", { contesters: 0, coreUnitIds: ["a"], coreNames: ["A"] }))).toBe(
      "No other final team held 2 or more of A.",
    );
  });

  it("joins names in plain English", () => {
    expect(listWords(["A"])).toBe("A");
    expect(listWords(["A", "B"])).toBe("A and B");
    expect(listWords(["A", "B", "C"])).toBe("A, B and C");
  });

  it("writes self-checks that name the carry and the gold held", () => {
    const checks = selfChecks([area("items", ITEM_FACTS), area("gold", { goldLeft: 12, placement: 5 })]);
    expect(checks[0]).toMatch(/no unit positions, no timing, no scouting and no shop history/);
    expect(checks[1]).toMatch(/did Jinx die before it cast/);
    expect(checks[2]).toMatch(/the 12 gold you held at the end/);
    expect(checks.some((c) => /^Contested units compares final teams only/.test(c))).toBe(true);
    expect(checks.some((c) => /the making the most of your team grade is a rough guide/.test(c))).toBe(true);
    expect(checks.some((c) => /bench/.test(c))).toBe(true);
    expect(checks.some((c) => /later update/.test(c))).toBe(true);
    expect(selfChecks([])[1]).toMatch(/your main damage dealer/);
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
    for (const reason of ["sparse-board", "no-lobby-data", "too-short", "not-recorded"] as const) {
      expect(notEnoughDataLine(reason)).toMatch(/left out/);
    }
    expect(notEnoughDataLine("not-recorded")).toMatch(/doesn.t say how much gold you had left/);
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

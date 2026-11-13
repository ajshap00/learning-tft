import { describe, expect, it } from "vitest";
import { REPORT } from "@/config/rating";
import { subjectFacts, toSubjectDetail } from "@/lib/matches/subject-report";
import type { AreaResult, GradedArea, GradeLetter } from "@/lib/rating/types";

const STD = { kind: "standard", rerollCost: null } as const;

function gold(score: number, letter: GradeLetter, goldLeft: number): GradedArea {
  return { area: "gold", status: "graded", score, letter, facts: { goldLeft, placement: 4 } };
}

describe("toSubjectDetail", () => {
  it("is null when no game graded the subject", () => {
    const results: AreaResult[] = [{ area: "gold", status: "not-enough-data", reason: "too-short" }];
    expect(toSubjectDetail("gold", results)).toBeNull();
  });

  it("counts letters and finds the best and lowest game", () => {
    const detail = toSubjectDetail("gold", [gold(100, "S", 2), gold(35, "D", 40), gold(80, "A", 12)])!;
    expect(detail.games).toBe(3);
    expect(detail.best).toBe(100);
    expect(detail.lowest).toBe(35);
    expect(detail.letters).toEqual({ S: 1, A: 1, B: 0, C: 0, D: 1 });
    expect(detail.trend).toBeNull();
  });

  it("compares recent games with earlier ones once there are enough", () => {
    const recent = Array.from({ length: REPORT.trendRecentGames }, () => gold(90, "S", 3));
    const earlier = Array.from({ length: REPORT.trendMinGames - REPORT.trendRecentGames }, () => gold(60, "B", 25));
    expect(toSubjectDetail("gold", [...recent, ...earlier])!.trend).toEqual({
      recent: 90,
      earlier: 60,
      recentGames: REPORT.trendRecentGames,
      direction: "up",
    });
    expect(toSubjectDetail("gold", [...earlier, ...earlier, ...recent])!.trend?.direction).toBe("down");
    expect(toSubjectDetail("gold", [...recent, ...recent])!.trend?.direction).toBe("steady");
  });
});

describe("subjectFacts", () => {
  it("quotes real gold numbers", () => {
    const facts = subjectFacts("gold", [gold(100, "S", 2), gold(35, "D", 40), gold(80, "A", 12)]);
    expect(facts[0]).toBe("You ended with about 18 gold on average.");
    expect(facts[1]).toBe("You ended with 9 gold or less in 1 of 3 games.");
    expect(facts[2]).toBe("The most you had left over in one game was 40 gold.");
  });

  it("says how often the level kept pace", () => {
    const facts = subjectFacts("levelling", [
      { area: "levelling", status: "graded", score: 100, letter: "S", facts: { level: 8, expectedLevel: 8, stage: 5, style: STD } },
      { area: "levelling", status: "graded", score: 65, letter: "B", facts: { level: 6, expectedLevel: 7, stage: 4, style: STD } },
      { area: "levelling", status: "graded", score: 30, letter: "D", facts: { level: 5, expectedLevel: 7, stage: 4, style: STD } },
    ]);
    expect(facts).toEqual([
      "Your level was on pace or ahead in 1 of 3 games.",
      "You were 1 level behind in 1 of 3 games.",
      "You were 2 or more levels behind in 1 of 3 games.",
    ]);
  });

  it("compares upgrades with the top 4", () => {
    const facts = subjectFacts("upgrades", [
      { area: "upgrades", status: "graded", score: 100, letter: "S", facts: { upgradeValue: 8, top4MedianUpgradeValue: 6, best: null } },
      { area: "upgrades", status: "graded", score: 50, letter: "C", facts: { upgradeValue: 4, top4MedianUpgradeValue: 6, best: null } },
    ]);
    expect(facts[0]).toMatch(/upgrades were worth 6 on average.*averaged 6\./);
    expect(facts[1]).toBe("Your upgrades were worth as much as the top 4's, or more, in 1 of 2 games.");
  });

  it("counts unbuilt item parts and full carries in longer games", () => {
    const base = {
      looseOn: [],
      unitsWithFinishedItems: 3,
      hasFrontLine: true,
      carry: null,
      tank: null,
      wrongRole: [],
      penalties: { looseComponents: 0, noFullCarry: 0, noFrontLine: 0, wrongRole: 0 },
    };
    const facts = subjectFacts("items", [
      { area: "items", status: "graded", score: 100, letter: "S", facts: { ...base, looseComponents: 0, hasFullCarry: true, carryRuleApplies: true } },
      { area: "items", status: "graded", score: 50, letter: "C", facts: { ...base, looseComponents: 2, hasFullCarry: false, carryRuleApplies: true } },
      { area: "items", status: "graded", score: 85, letter: "A", facts: { ...base, looseComponents: 1, hasFullCarry: false, carryRuleApplies: false } },
    ]);
    expect(facts).toEqual([
      "Every item part was built in 1 of 3 games.",
      "3 item parts were left unbuilt across these games.",
      "One unit held 3 finished items in 1 of the 2 games that reached stage 4.",
    ]);
  });

  it("says how places compared with team strength, without the banned word", () => {
    const facts = subjectFacts("positioning", [
      { area: "positioning", status: "graded", score: 100, letter: "S", facts: { placement: 2, expectedPlacement: 5, boardsRanked: 8 } },
      { area: "positioning", status: "graded", score: 75, letter: "A", facts: { placement: 4, expectedPlacement: 4, boardsRanked: 8 } },
      { area: "positioning", status: "graded", score: 50, letter: "C", facts: { placement: 6, expectedPlacement: 4, boardsRanked: 8 } },
    ]);
    expect(facts[0]).toBe(
      "You finished higher than your team's strength suggested in 1 of 3 games, about where it suggested in 1, and lower in 1.",
    );
    expect(facts[1]).toBe("On average you finished about where your team's strength suggested.");
    expect(facts.join(" ")).not.toMatch(/\brank/i);
  });

  it("says how often the player's units were uncontested", () => {
    const facts = subjectFacts("scouting", [
      { area: "scouting", status: "graded", score: 100, letter: "S", facts: { contesters: 0, coreUnitIds: ["a"], coreNames: ["A"] } },
      { area: "scouting", status: "graded", score: 45, letter: "C", facts: { contesters: 2, coreUnitIds: ["b"], coreNames: ["B"] } },
    ]);
    expect(facts).toEqual([
      "Nobody else was building around your strongest units in 1 of 2 games.",
      "In your most crowded game, 2 other players were building around the same units.",
    ]);
  });
});

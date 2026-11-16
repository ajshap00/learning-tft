import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { getLevelling } from "@/lib/levelling";
import { gradeGame } from "@/lib/rating/grade";
import { idleUnits, lobbyLine, teamNotes } from "@/lib/rating/notes";
import type { GradeTrait, LobbyBoard } from "@/lib/rating/types";
import { defensive, input, offensive, player, unit, units } from "./helpers/ratingFakes";

// docs/rating-spec.md: never rank, rating, MMR, ELO; docs/lesson-content.md: never "bad" or "wrong".
const BANNED = /\b(bad|wrong|rank|ranked|ranking|rating|mmr|elo)\b/i;

const activeTrait = (name: string, numUnits: number, breakpoints: number[], tierCurrent = 1): GradeTrait => ({
  name,
  label: name.replace("T_", ""),
  numUnits,
  style: tierCurrent > 0 ? 1 : 0,
  tierCurrent,
  breakpoints,
});

describe("team notes", () => {
  // A 3-cost tank: a 4- or 5-cost item holder would rule out the low-cost carry note (spending-check RB6).
  const tank = unit(3, 2, defensive(2), { name: "Tank", traits: ["T_Guard"] });

  it("names a cheap 1-star unit that adds to no active trait, and the trait one unit short", () => {
    const idle = unit(1, 1, [], { name: "Teemo", traits: ["T_Lonely"] });
    const me = player({
      units: [tank, idle, ...units(6, 3, 2).map((u) => ({ ...u, traits: ["T_Guard"] }))],
      traits: [activeTrait("T_Guard", 3, [2, 4, 6]), activeTrait("T_Lonely", 1, [2, 4], 0)],
    });
    expect(idleUnits(input(me)).map((u) => u.name)).toEqual(["Teemo"]);
    expect(teamNotes(input(me))[0]).toBe(
      "Teemo (a 1-star 1-cost unit) added to no active trait. Every unit should earn its place: a different Guard unit there would take Guard to 4.",
    );
  });

  it("counts an emblem's trait, and never calls an upgraded, itemized or costly unit idle", () => {
    const emblemHolder = unit(1, 1, [{ id: "E", isComponent: false, kind: "flexible", trait: "T_Guard" }], { traits: ["T_Lonely"] });
    const me = player({
      units: [emblemHolder, unit(1, 2, [], { traits: ["T_Lonely"] }), unit(4, 1, [], { traits: ["T_Lonely"] }), ...units(5, 3, 2)],
      traits: [activeTrait("T_Guard", 2, [2, 4])],
    });
    expect(idleUnits(input(me))).toEqual([]);
  });

  it("notes a low-cost carry below 3 stars with the guide's roll level", () => {
    const carry = unit(2, 2, offensive(3), { name: "Camille" });
    const me = player({ units: [carry, tank, ...units(6, 3, 2)] });
    const stayAt = getLevelling().reroll.find((r) => r.cost === 2)!.stayAt;
    expect(teamNotes(input(me))).toEqual([
      `Your carry Camille was a 2-star 2-cost unit. Low-cost carries usually need 3 stars to keep up late: the leveling guide's plan for 2-cost carries is to stay at level ${stayAt} and slow roll until they reach 3 stars, rolling down if your health gets low or the plan's window ends with the carry still 1-star.`,
    ]);
  });

  it("tells a 3-cost carry to roll for its 2-star before the slow roll", () => {
    const carry = unit(3, 1, offensive(3), { name: "Camille" });
    const me = player({ units: [carry, tank, ...units(6, 3, 2)] });
    const stayAt = getLevelling().reroll.find((r) => r.cost === 3)!.stayAt;
    expect(teamNotes(input(me))).toEqual([
      `Your carry Camille was a 1-star 3-cost unit. Low-cost carries usually need 3 stars to keep up late: the leveling guide's plan for 3-cost carries is to stay at level ${stayAt}, roll for their 2-star first (even below ${rules.maxInterestGold} gold), and slow roll until they reach 3 stars, rolling down if your health gets low.`,
    ]);
  });

  it("keeps the reroll note off a board where a 4- or 5-cost unit holds items", () => {
    const carry = unit(2, 2, offensive(3), { name: "Camille" });
    expect(teamNotes(input(player({ units: [carry, unit(4, 2, offensive(1)), tank, ...units(5, 3, 2)] })))).toEqual([]);
    expect(teamNotes(input(player({ units: [carry, unit(5, 1, defensive(2)), tank, ...units(5, 3, 2)] })))).toEqual([]);
  });

  it("has nothing to say about a 3-star low-cost carry, a 4-cost carry or a sparse board", () => {
    expect(teamNotes(input(player({ units: [unit(2, 3, offensive(3)), tank, ...units(6, 3, 2)] })))).toEqual([]);
    expect(teamNotes(input(player({ units: [unit(4, 2, offensive(3)), tank, ...units(6, 3, 2)] })))).toEqual([]);
    expect(teamNotes(input(player({ level: 9, units: [unit(1, 1, [], { traits: ["T_X"] })] })))).toEqual([]);
  });
});

describe("lobby line", () => {
  it("says the level half the lobby reached and compares the team with the top 4's median", () => {
    const me = player({ placement: 6, level: 8, units: units(8, 3, 2) }); // value 72
    const lobby: LobbyBoard[] = [
      me,
      ...[1, 2, 3, 4].map((placement) => ({ placement, level: 9, units: units(9, 4, 2) })), // value 108
      ...[5, 7, 8].map((placement) => ({ placement, level: 7, units: units(7, 2, 2) })),
    ];
    expect(lobbyLine(input(me, lobby))).toBe(
      "Half the lobby reached level 9 or higher (you: 8). Your final team was about 67% as strong as a typical top-4 team, counting unit cost and stars.",
    );
  });

  it("is stored with the grade and never uses banned words", () => {
    const grade = gradeGame(input(player({ placement: 5 })));
    expect(grade.summary.lobby).toMatch(/^Half the lobby reached level \d+/);
    expect(grade.summary.lobby).not.toMatch(BANNED);
    expect(Array.isArray(grade.summary.teamNotes)).toBe(true);
  });
});

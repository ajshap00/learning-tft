import { describe, expect, it } from "vitest";
import { buildRoleRules, ruleLines } from "../scripts/lib/role-rules.mjs";
import { JOB_PLACE, roleChart } from "@/lib/lessons/role-chart";
import { unknownUnit, type UnitView } from "@/lib/sets/catalog";
import { jobRules, parseRole, ROLE_JOBS, tidyRuleCase } from "@/lib/sets/roles";

const unit = (id: string, cost: number, role?: UnitView["role"]): UnitView => ({
  ...unknownUnit(id),
  name: id,
  cost,
  ...(role ? { role } : {}),
});

describe("parseRole", () => {
  it("splits a raw role into damage type and job", () => {
    expect(parseRole("ADTank")).toEqual({ damage: "attack", job: "tank" });
    expect(parseRole("APCaster")).toEqual({ damage: "magic", job: "caster" });
    expect(parseRole("HFighter")).toEqual({ damage: "hybrid", job: "fighter" });
    expect(parseRole("ADSpecialist")).toEqual({ damage: "attack", job: "specialist" });
  });

  it("reads the older job names and variants", () => {
    expect(parseRole("ADCarry")).toEqual({ damage: "attack", job: "marksman" });
    expect(parseRole("APReaper")).toEqual({ damage: "magic", job: "assassin" });
    expect(parseRole("APCasterHighMana")).toEqual({ damage: "magic", job: "caster" });
    expect(parseRole("ADCarryCrit")).toEqual({ damage: "attack", job: "marksman" });
  });

  it("falls back to unknown", () => {
    for (const raw of [null, undefined, "", "Tank", "TutorialADCarry", "XXTank"]) expect(parseRole(raw)).toBe("unknown");
  });
});

describe("role rules", () => {
  it("keeps the rule lines and drops the recommended-items line", () => {
    expect(
      ruleLines("Attacks grant 5 Mana.<br>Gain Mana from taking damage.<br>More likely to be targeted.<br><br><tftitemrules>Recommended Items:</tftitemrules>"),
    ).toEqual(["Attacks grant 5 Mana.", "Gain Mana from taking damage.", "More likely to be targeted."]);
  });

  it("reads role entries from the map and string table", () => {
    const map = {
      a: { __type: "TFTCharacterRoleData", name: "ADTank", RolesRevampedCharacterRoleNameTra: "Name_ADTank", RolesRevampedDescriptionTra: "Desc_ADTank" },
      b: { __type: "TFTCharacterRoleData", name: "Old", CharacterRoleNameTra: "x" },
      c: { __type: "Other", name: "APCaster" },
    };
    const strings = { entries: { name_adtank: "Attack Tank", desc_adtank: "Gain Mana from taking damage." } };
    expect(buildRoleRules(map, strings)).toEqual({ ADTank: { name: "Attack Tank", rule: ["Gain Mana from taking damage."] } });
    expect(buildRoleRules(null, strings)).toEqual({});
  });

  it("gives one rule per job, preferring the plain role", () => {
    const rules = jobRules({
      APCasterHighMana: { name: "x", rule: ["variant"] },
      APCaster: { name: "Magic Caster", rule: ["plain"] },
      Weird: { name: "?", rule: ["no"] },
    });
    expect(rules).toEqual({ caster: ["plain"] });
  });
});

describe("roleChart", () => {
  const units = [
    unit("Beta", 3, { damage: "attack", job: "tank" }),
    unit("Alpha", 3, { damage: "attack", job: "tank" }),
    unit("Cheap", 1, { damage: "attack", job: "tank" }),
    unit("Mage", 2, { damage: "magic", job: "caster" }),
    unit("Both", 4, { damage: "hybrid", job: "assassin" }),
    unit("Guess", 2, { damage: "attack", job: "tank", estimated: true }),
    unit("Nobody", 1),
  ];
  const chart = roleChart(units, { ADTank: { name: "Attack Tank", rule: ["Gain Mana from taking damage."] } });

  it("has a row per job in teaching order", () => {
    expect(chart.rows.map((r) => r.job)).toEqual([...ROLE_JOBS]);
  });

  it("groups units by job and damage, cheapest first then by name", () => {
    const tank = chart.rows.find((r) => r.job === "tank")!;
    expect(tank.units.attack.map((u) => u.name)).toEqual(["Cheap", "Guess", "Alpha", "Beta"]);
    expect(tank.units.attack.find((u) => u.name === "Guess")?.role?.estimated).toBe(true);
    expect(tank.units.magic).toEqual([]);
    expect(chart.rows.find((r) => r.job === "caster")!.units.magic.map((u) => u.name)).toEqual(["Mage"]);
    expect(chart.rows.find((r) => r.job === "assassin")!.units.hybrid.map((u) => u.name)).toEqual(["Both"]);
  });

  it("leaves out units without a role and counts them", () => {
    expect(chart.game).toBe(5);
    expect(chart.estimated).toBe(1);
    expect(chart.unknown).toBe(1);
    expect(chart.rows.flatMap((r) => [...r.units.attack, ...r.units.magic, ...r.units.hybrid]).map((u) => u.name)).not.toContain("Nobody");
  });

  it("carries the saved rule, or null for jobs without one", () => {
    expect(chart.rows.find((r) => r.job === "tank")!.rule).toEqual(["Gain Mana from taking damage."]);
    expect(chart.rows.find((r) => r.job === "fighter")!.rule).toBeNull();
  });

  it("places front-line jobs in front and back-line jobs behind", () => {
    const rows = (job: keyof typeof JOB_PLACE) => new Set(JOB_PLACE[job].spaces.map(([r]) => r));
    expect([...rows("tank")]).toEqual([0]);
    expect([...rows("fighter")].every((r) => r <= 1)).toBe(true);
    expect([...rows("marksman")].every((r) => r >= 2)).toBe(true);
    // Casters stand in the back row, not the row in front of it (owner, 2026-11-12).
    expect([...rows("caster")]).toEqual([3]);
    // Assassins have no fixed spot: it depends on the unit's ability (owner, 2026-11-15).
    expect(JOB_PLACE.assassin.spaces).toEqual([]);
    expect(JOB_PLACE.specialist.spaces).toEqual([]);
  });
});

describe("tidyRuleCase", () => {
  it("lower-cases capitalised words inside a sentence, keeping sentence starts", () => {
    expect(tidyRuleCase("Gain 2 Mana Regen.")).toBe("Gain 2 mana regen.");
    expect(tidyRuleCase("Gain 5-30% Attack Speed (based on Stage).")).toBe("Gain 5-30% attack speed (based on stage).");
    expect(tidyRuleCase("Attacks grant 10 Mana. More likely to be targeted.")).toBe("Attacks grant 10 mana. More likely to be targeted.");
    expect(tidyRuleCase("Specialists generate resources in a unique way.")).toBe("Specialists generate resources in a unique way.");
  });
});

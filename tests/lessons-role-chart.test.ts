import { describe, expect, it } from "vitest";
import { estimateRole } from "../scripts/lib/estimate-role.mjs";
import { buildRoleRules, ruleLines } from "../scripts/lib/role-rules.mjs";
import { JOB_PLACE, roleChart } from "@/lib/lessons/role-chart";
import { unknownUnit, type UnitView } from "@/lib/sets/catalog";
import { jobRules, parseRole, ROLE_JOBS } from "@/lib/sets/roles";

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
    expect([...rows("caster")].every((r) => r >= 2)).toBe(true);
    expect(JOB_PLACE.specialist.spaces).toEqual([]);
  });
});

describe("estimateRole", () => {
  const entry = (stats: Record<string, number>, desc = "") => ({ stats: { range: 1, attackSpeed: 0.75, mana: 60, ...stats }, ability: { desc } });

  it("calls slow front units tanks and quicker ones fighters", () => {
    expect(estimateRole(entry({ attackSpeed: 0.6 }, "Shield for %i:scaleAP% and stun."))).toBe("APTank");
    expect(estimateRole(entry({ attackSpeed: 0.7, range: 2 }, "Slam for %i:scaleAD%."))).toBe("ADTank");
    expect(estimateRole(entry({ attackSpeed: 0.8 }, "Dash for %i:scaleAD% and %i:scaleAP%."))).toBe("ADFighter");
    expect(estimateRole(entry({ attackSpeed: 0.85 }, "Spin for %i:scaleAP%."))).toBe("APFighter");
  });

  it("splits ranged units into marksmen and casters", () => {
    expect(estimateRole(entry({ range: 4 }, "Your next attacks deal %i:scaleAD% bonus damage."))).toBe("ADMarksman");
    expect(estimateRole(entry({ range: 4 }, "Fire a bolt for %i:scaleAD%."))).toBe("ADCaster");
    expect(estimateRole(entry({ range: 6 }, "Gain Attack Speed and deal %i:scaleAP%."))).toBe("APCaster");
  });

  it("treats an ability with no markers as attack", () => {
    expect(estimateRole(entry({ range: 4 }, "Gain Attack Speed."))).toBe("ADMarksman");
  });

  it("gives nothing without mana, range or stats", () => {
    expect(estimateRole(entry({ mana: 0 }))).toBeNull();
    expect(estimateRole({ ability: { desc: "x" } })).toBeNull();
    expect(estimateRole(null)).toBeNull();
  });
});

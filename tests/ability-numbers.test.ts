import { describe, expect, it } from "vitest";
import { baseName, fallbackValues, resolveAbility, roundValue, starValues } from "../scripts/lib/ability-numbers.mjs";
import { curveAt, metaTftRoles, metaTftUnits, rawRoleFromSite, siteAbilityValues, siteStarAttackDamage } from "../scripts/lib/site-facts.mjs";
import { unitStats } from "../scripts/lib/unit-stats.mjs";

/** A variable as the files list it: value[1..3] are the 1, 2 and 3 star numbers. */
const v = (name: string, one: number, two = one, three = two) => ({ name, value: [0, one, two, three, 0, 0, 0] });

describe("starValues", () => {
  it("reads the 1, 2 and 3 star values, one value when they are equal", () => {
    expect(starValues({ Damage: [0, 100, 150, 225] }, "Damage")).toEqual([100, 150, 225]);
    expect(starValues({ Duration: [2, 2, 2, 2] }, "duration")).toEqual([2]);
  });

  it("applies a multiplier from the placeholder", () => {
    expect(starValues({ Share: [0, 0.15, 0.2, 0.25] }, "Share*100")).toEqual([15, 20, 25]);
  });

  it("reads a computed name as its base variable", () => {
    expect(baseName("ModifiedDamage")).toBe("Damage");
    expect(baseName("TotalDamage")).toBe("Damage");
    expect(baseName("DamageTotal")).toBe("Damage");
    expect(baseName("Damage")).toBeNull();
    expect(starValues({ Damage: [0, 100, 150, 225] }, "ModifiedDamage")).toEqual([100, 150, 225]);
  });

  it("gives nothing it cannot read with certainty", () => {
    expect(starValues({}, "MagicDamageCalc1")).toBeNull();
    expect(starValues({ Damage: [0, 0, 0, 0] }, "Damage")).toBeNull();
    expect(starValues({ Damage: [0, 100] }, "Damage")).toBeNull();
    expect(starValues({ Damage: [0, 100, 150, 225] }, "Damage*x")).toBeNull();
    expect(starValues({}, "TFTUnitProperty.:Counter")).toBeNull();
  });

  it("rounds for reading", () => {
    expect(roundValue(123.456)).toBe(123);
    expect(roundValue(0.3333)).toBe(0.33);
    expect(roundValue(2.5)).toBe(2.5);
  });
});

describe("resolveAbility", () => {
  it("fills each number for every star level and keeps its scaling tag", () => {
    const ability = {
      name: " Zap ",
      desc: "Deal <magicDamage>@Damage@ (%i:scaleAP%)</magicDamage> magic damage and heal @Heal@%i:scaleHealth% Health.<br><br>Passive: Gain @Bonus*100@% Attack Speed.",
      variables: [v("Damage", 100, 150, 225), v("Heal", 50), v("Bonus", 0.1, 0.15, 0.2)],
    };
    expect(resolveAbility(ability)).toEqual({
      name: "Zap",
      lines: [
        ["Deal ", { n: [100, 150, 225], scale: ["AP"] }, " magic damage and heal ", { n: [50], scale: ["Health"] }, " Health."],
        ["Passive: Gain ", { n: [10, 15, 20], pct: true }, " Attack Speed."],
      ],
      placeholders: 3,
      resolved: 3,
      fromFallback: 0,
    });
  });

  it("asks the fallback only for numbers the files lack, so the files always win", () => {
    const asked: string[] = [];
    const fallback = (name: string): { values: number[] } | null => {
      asked.push(name);
      return name === "MagicDamageCalc1" ? { values: [140, 175, 220] } : name === "Damage" ? { values: [1, 1, 1] } : null;
    };
    const result = resolveAbility(
      { name: "Bash", desc: "Deal @MagicDamageCalc1@ %i:scaleAP% magic damage, then @Damage@ more over @Unknown@ seconds.", variables: [v("Damage", 30, 45, 70)] },
      fallback,
    );
    expect(asked).toEqual(["MagicDamageCalc1", "Unknown"]);
    expect(result?.lines).toEqual([["Deal ", { n: [140, 175, 220], scale: ["AP"] }, " magic damage, then ", { n: [30, 45, 70] }, " more over a short time."]]);
    expect(result).toMatchObject({ placeholders: 3, resolved: 2, fromFallback: 1 });
  });

  it("drops a number it cannot fill and keeps the sentence readable", () => {
    const result = resolveAbility({
      name: "Bash",
      desc: "Deal @MagicDamageCalc1@ %i:scaleAP% magic damage for @StunDuration@ seconds, then @Damage@ more.",
      variables: [v("Damage", 30, 45, 70)],
    });
    expect(result?.lines).toEqual([["Deal magic damage for a short time, then ", { n: [30, 45, 70] }, " more."]]);
    expect(result).toMatchObject({ placeholders: 3, resolved: 1 });
  });

  it("returns null without a named ability", () => {
    expect(resolveAbility(null)).toBeNull();
    expect(resolveAbility({ name: "", desc: "x" })).toBeNull();
  });

  // Real descriptions (CommunityDragon, 2026-11-12) as regression cases.
  it("reads a current-set ability whose computed numbers the files lack", () => {
    const result = resolveAbility({
      name: "Dance of Life",
      desc: "Restore @HealthCalc1@ %i:scaleHealth%%i:scaleAP% Health over @Duration@ seconds. The next attack is replaced with a bash that deals @MagicDamageCalc1@ %i:scaleHealth%%i:scaleAP% magic damage.",
      variables: [v("Duration", 2), { name: "Heal", value: [60, 350, 400, 475, 100, 110, 120] }],
    });
    expect(result?.lines).toEqual([
      ["Restore Health over ", { n: [2] }, " seconds. The next attack is replaced with a bash that deals magic damage."],
    ]);
    expect(result).toMatchObject({ placeholders: 3, resolved: 1 });
  });

  it("reads a current-set ability with no variables as plain text with every number dropped", () => {
    const result = resolveAbility({
      name: "Moonfall",
      desc: "Rain @NumMoonshards@ moonshards split among the @NumEnemies@ nearest enemies, dealing @MagicDamageCalc1@ %i:scaleAP% magic damage each.\\n\\nIf the moon is full, instead crash it onto the board, dealing @MagicDamageCalc2@ %i:scaleAP% magic damage split among all enemies.",
      variables: [],
    });
    expect(result?.lines).toEqual([
      ["Rain moonshards split among the nearest enemies, dealing magic damage each."],
      ["If the moon is full, instead crash it onto the board, dealing magic damage split among all enemies."],
    ]);
    expect(result).toMatchObject({ placeholders: 4, resolved: 0 });
  });

  it("reads an older-set ability whose files carry the variables", () => {
    const result = resolveAbility({
      name: "Fish Frenzy",
      desc: "Passive: For every @PercentMissingHealth@% missing Health, gain <TFTBonus>@ModifiedAS@% (%i:scaleAP%)</TFTBonus> Attack Speed<br><br>Active: Deal <physicalDamage>@ModifiedDamage@&nbsp;(%i:scaleAD%)</physicalDamage> physical damage to the target, increased by <TFTBonus>@PercentBonusDamage*100@%</TFTBonus> if they're a tank.",
      variables: [
        { name: "PercentMissingHealth", value: [1, 1, 1, 1, 1, 1, 1] },
        { name: "ADDamage", value: [3.3, 120, 180, 285, 485, 3.3, 3.3] },
        { name: "PercentBonusDamage", value: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5] },
        { name: "AS", value: [2, 2, 2, 2.5, 2.5, 2, 2] },
      ],
    });
    expect(result?.lines).toEqual([
      ["Passive: For every ", { n: [1], pct: true }, " missing Health, gain ", { n: [2, 2, 2.5], pct: true, scale: ["AP"] }, " Attack Speed"],
      ["Active: Deal physical damage to the target, increased by ", { n: [50], pct: true }, " if they're a tank."],
    ]);
  });
});

describe("fallbackValues", () => {
  it("formats the site's numbers the way the game does", () => {
    expect(fallbackValues({ values: [9, 9, 9] }, 1)).toEqual({ n: [9] });
    expect(fallbackValues({ values: [0.2, 0.25, 0.3], format: "percent" }, 1)).toEqual({ n: [20, 25, 30], pct: true });
    expect(fallbackValues({ values: [1.2, 1.3, 1.5], format: "percentMinusOne" }, 1)).toEqual({ n: [20, 30, 50], pct: true });
    expect(fallbackValues({ values: [0.2, 0.2, 0.2] }, 100)).toEqual({ n: [20] });
  });

  it("reads nothing it cannot format with certainty", () => {
    expect(fallbackValues({ values: [1, 2, 3], format: "p" }, 1)).toBeNull();
    expect(fallbackValues({ values: [0.2, 0.2, 0.2], format: "percent" }, 100)).toBeNull();
    expect(fallbackValues({ values: [1, 2] }, 1)).toBeNull();
    expect(fallbackValues(null, 1)).toBeNull();
  });
});

describe("site facts", () => {
  // Made-up unit in the lookup's shape.
  const unit = {
    apiName: "Site_A",
    assetNames: ["Ours_A"],
    role: "DA_Role_MagicTank",
    ability: {
      desc: 'Heal <TFTAttribute attributeID="TFTCalculationAttributes.HealCalc"/> over <TFTCurveTable row="Duration"/> s, gaining <TFTCurveTable row="Bonus" format="percent"/>.',
      attributeCalcs: {
        "TFTCalculationAttributes.DamageCalc": {
          terms: [
            { op: "add", type: "scaled", scaling: "AttackDamage", coefficient: [100, 150, 250, 400] },
            { op: "add", type: "scaled", scaling: "AbilityPower", coefficient: [10, 15, 25, 40] },
          ],
          values: [110, 165, 275, 440],
          resolved: true,
        },
        "TFTCalculationAttributes.HealCalc": {
          terms: [
            { op: "add", type: "scaled", scaling: "AbilityPower", coefficient: [300, 350, 550, 595] },
            { op: "add", type: "scaled", scaling: "HealthMax", coefficient: [0.07, 0.07, 0.07, 0.07] },
          ],
          values: [349, 399, 599, 644],
          resolved: true,
        },
        "TFTCalculationAttributes.OpenCalc": { terms: [{ op: "add", type: "flat", coefficient: [1, 2, 3, 4] }], values: [1, 2, 3, 4], resolved: false },
      },
    },
    curveTable: { Duration: [[0, 2], [12, 2]], Bonus: [[1, 0.1], [2, 0.15], [3, 0.2]], AutoAttackDamage: [[1, 50], [2, 75], [3, 112.5], [4, 168.75]] },
  };

  it("reads a curve row at each star level", () => {
    expect(curveAt([[0, 300], [1, 300], [2, 350], [3, 550]], 2)).toBe(350);
    expect(curveAt([[0, 2], [12, 2]], 3)).toBe(2);
    expect(curveAt([[2, 5]], 1)).toBeNull();
    expect(curveAt(undefined, 1)).toBeNull();
  });

  it("gives ability numbers built from flat amounts, ability power and attack damage, and curve rows with their format", () => {
    const values = siteAbilityValues(unit);
    expect(values("DamageCalc")).toEqual({ values: [110, 165, 275] });
    expect(values("Duration")).toEqual({ values: [2, 2, 2] });
    expect(values("Bonus")).toEqual({ values: [0.1, 0.15, 0.2], format: "percent" });
  });

  it("leaves out numbers that depend on star-level stats or that the site has not resolved", () => {
    const values = siteAbilityValues(unit);
    expect(values("HealCalc")).toBeNull();
    expect(values("OpenCalc")).toBeNull();
    expect(values("Missing")).toBeNull();
  });

  it("reads attack damage per star level", () => {
    expect(siteStarAttackDamage(unit)).toEqual([50, 75, 112.5]);
    expect(siteStarAttackDamage({})).toBeNull();
  });

  it("finds our unit by asset name", () => {
    expect(metaTftUnits({ units: [unit] }, ["Ours_A", "Other"]).get("Ours_A")).toBe(unit);
  });
});

describe("unitStats", () => {
  it("keeps the shown stats, rounded, and null for any missing", () => {
    expect(
      unitStats({ hp: 700, damage: 55, armor: 40, magicResist: 40, attackSpeed: 0.6499999761581421, range: 1, initialMana: 30, mana: 90, critChance: 0.25 }),
    ).toEqual({ health: 700, attackDamage: 55, armor: 40, magicResist: 40, attackSpeed: 0.65, range: 1, startMana: 30, maxMana: 90 });
    expect(unitStats({ hp: 500, damage: null })).toMatchObject({ health: 500, attackDamage: null, range: null });
    expect(unitStats(undefined)).toBeNull();
    expect(unitStats({})).toBeNull();
  });
});

describe("site roles", () => {
  it("rewrites a site role in the game files' form", () => {
    expect(rawRoleFromSite("DA_Role_MagicTank")).toBe("APTank");
    expect(rawRoleFromSite("DA_Role_AttackSpecialist_Ammo")).toBe("ADSpecialistAmmo");
    expect(rawRoleFromSite("DA_Role_HybridFighter")).toBe("HFighter");
    expect(rawRoleFromSite("Tank")).toBeNull();
    expect(rawRoleFromSite(null)).toBeNull();
  });

  it("matches units by ID, character name or asset name and drops clashing claims", () => {
    const lookup = {
      units: [
        { apiName: "Site_A", characterName: "Site_A", assetNames: ["Ours_A", "Ours_A_Form"], role: "DA_Role_MagicCaster" },
        { apiName: "Ours_B", role: "DA_Role_AttackTank" },
        { apiName: "Site_C1", assetNames: ["Ours_C"], role: "DA_Role_AttackTank" },
        { apiName: "Site_C2", assetNames: ["Ours_C"], role: "DA_Role_MagicCaster" },
        { apiName: "Ours_D", role: null },
      ],
    };
    const roles = metaTftRoles(lookup, ["Ours_A", "Ours_A_Form", "Ours_B", "Ours_C", "Ours_D", "Other"]);
    expect(Object.fromEntries(roles)).toEqual({ Ours_A: "APCaster", Ours_A_Form: "APCaster", Ours_B: "ADTank" });
    expect(metaTftRoles({}, ["Ours_A"]).size).toBe(0);
  });
});

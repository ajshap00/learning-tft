import { describe, expect, it } from "vitest";
import { abilityText, cleanText, fnv1a, itemText, traitText, variableValue } from "../scripts/lib/tft-text.mjs";

describe("fnv1a and variableValue", () => {
  it("hashes names the way the game files do", () => {
    expect(fnv1a("BonusDamagePercentBase")).toBe("{a9a813e7}");
    expect(fnv1a("EnemyHealthThreshold")).toBe("{bef0ca90}");
  });

  it("finds a value by name, by any letter case, or by hash", () => {
    const variables = { Omnivamp: 0.1, "{a9a813e7}": 0.25 };
    expect(variableValue(variables, "omnivamp")).toBe(0.1);
    expect(variableValue(variables, "BonusDamagePercentBase")).toBe(0.25);
    expect(variableValue(variables, "Missing")).toBeUndefined();
  });
});

describe("cleanText", () => {
  it("fills known numbers, scaling the ones marked *100", () => {
    expect(cleanText("Gain @Omnivamp*100@% Omnivamp.", { Omnivamp: 0.1 })).toBe("Gain 10% Omnivamp.");
  });

  it("strips markup and icons", () => {
    expect(cleanText("<Bright>Fast</Bright> %i:scaleAP% hit.<br>Second line.")).toBe("Fast hit.\nSecond line.");
  });

  it("writes around numbers the file does not carry", () => {
    expect(cleanText("Deal @Dmg@ %i:scaleAP% magic damage over @Time@ seconds.")).toBe(
      "Deal magic damage over a short time.",
    );
    expect(cleanText("Gain @Shield@ shield for @Dur@ seconds and hit enemies within @R@ Hexes.")).toBe(
      "Gain shield for a short time and hit enemies nearby.",
    );
    expect(cleanText("Swipe @N@ times. The next @A@ attacks gain @S@ Attack Speed.")).toBe(
      "Swipe several times. The next few attacks gain Attack Speed.",
    );
  });

  it("copes with an icon between a number and its word", () => {
    expect(cleanText("Summon beaks for @T@ %i:scaleAP% seconds.")).toBe("Summon beaks for a short time.");
  });

  it("drops lead-in words left hanging by a missing number", () => {
    expect(cleanText("Enemies are Reaved for @X@.\\r\\nRaid: heal for @H@ %i:scaleAP%, increased to up to @H2@ based on missing Health.")).toBe(
      "Enemies are Reaved.\nRaid: Heal, increased based on missing Health.",
    );
    expect(cleanText("Deal damage, reduced by @R@ for each enemy hit (minimum @M@).")).toBe(
      "Deal damage, reduced for each enemy hit.",
    );
    expect(cleanText("Heal for @H@ before striking, healing for @P@ of the damage dealt.")).toBe(
      "Heal before striking, healing for some of the damage dealt.",
    );
  });

  it("writes around sums, ordinals, sizes and thresholds", () => {
    expect(cleanText("Restore @A@ %i:scaleAP% + @B@ missing Health. Deal @C@ damage + @D@ %i:scaleAD% for each attack.")).toBe(
      "Restore missing Health. Deal damage plus more for each attack.",
    );
    expect(cleanText("Every @N@rd wave is larger. Spawn a @S@ Hex zone. Below @T@ max Health, rest.")).toBe(
      "Every so often a wave is larger. Spawn a zone. Below a Health threshold, rest.",
    );
  });

  it("removes counters and other-mode hooks", () => {
    expect(cleanText("Gain power. (Power: @S@ / @M@)\nCurrent bonus: @B@\nStrike.{Augment.Variant.X.AbilityTooltip}")).toBe(
      "Gain power.\nStrike.",
    );
  });
});

describe("abilityText", () => {
  it("keeps the name and a readable description", () => {
    expect(abilityText({ name: "Pale Barrier ", desc: "Gain @ShieldCalc1@ shield for @ShieldDuration@ seconds.", variables: [] })).toEqual({
      name: "Pale Barrier",
      text: "Gain shield for a short time.",
    });
    expect(abilityText({ name: "", desc: "x" })).toBeNull();
    expect(abilityText(undefined)).toBeNull();
  });
});

describe("traitText", () => {
  it("splits the summary from one step per breakpoint, with each step's own numbers", () => {
    const trait = {
      desc: "Ravagers gain @Omnivamp*100@% Omnivamp.<br><row>(@MinUnits@) @BonusDamagePercentBase*100@% Bonus Damage</row><br><row>(@MinUnits@) @BonusDamagePercentBase*100@% Bonus Damage</row>",
      effects: [
        { minUnits: 2, variables: { Omnivamp: 0.1, "{a9a813e7}": 0.12 } },
        { minUnits: 4, variables: { Omnivamp: 0.1, "{a9a813e7}": 0.25 } },
      ],
    };
    expect(traitText(trait)).toEqual({
      summary: "Ravagers gain 10% Omnivamp.",
      steps: [
        { units: 2, text: "12% Bonus Damage" },
        { units: 4, text: "25% Bonus Damage" },
      ],
    });
  });

  it("handles a trait with no rows", () => {
    expect(traitText({ desc: "Choose a bounty.", effects: [{ minUnits: 1, variables: {} }] })).toEqual({
      summary: "Choose a bounty.",
      steps: [],
    });
  });
});

describe("itemText", () => {
  it("fills an item's numbers from its effects, scaling the ones marked *100", () => {
    expect(itemText({ desc: "%i:scaleAP% +@AP@ Ability Power", effects: { AP: 10 } })).toBe("+10 Ability Power");
    expect(itemText({ desc: "%i:scaleAD% +@AD*100@% Attack Damage", effects: { AD: 0.10000000149011612 } })).toBe(
      "+10% Attack Damage",
    );
  });

  it("keeps each line of what the item does", () => {
    expect(
      itemText({
        desc: "The holder gains the Team trait.<br>Gain @Ratio*100@% of Armor as Attack Damage.",
        effects: { Ratio: 0.15000000596046448 },
      }),
    ).toBe("The holder gains the Team trait.\nGain 15% of Armor as Attack Damage.");
  });

  it("turns bullets into lines and keeps rule lines when the item says what it does", () => {
    expect(itemText({ desc: "Gain 2 effects:<li>@A@ Armor.<li>@B@ Health.", effects: { A: 20, B: 150 } })).toBe(
      "Gain 2 effects:\n20 Armor.\n150 Health.",
    );
    expect(
      itemText({
        desc: "Deal <TFTKeyword>Burn</TFTKeyword>.<br><br><tftitemrules><tftbold>Burn</tftbold>: Deals true damage</tftitemrules><br>@TFTUnitProperty.:TFT_X@<br>{{TFT_Keyword_Y}}",
        effects: {},
      }),
    ).toBe("Deal Burn.\nBurn: Deals true damage");
  });

  it("gives null for flavour alone, for a hole the game fills in, or for no text", () => {
    expect(itemText({ desc: "<tftitemrules>...why else would it be here?</tftitemrules>", effects: {} })).toBeNull();
    expect(itemText({ desc: "On cast, enter {{TFT_Keyword_Z}} for @T@ seconds.", effects: { T: 2 } })).toBeNull();
    expect(itemText({ desc: null, effects: {} })).toBeNull();
    expect(itemText(undefined)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { abilityText, cleanText, fnv1a, itemText, statIconWords, traitText, variableValue } from "../scripts/lib/tft-text.mjs";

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

  it("names the stat an icon stood for after a number, with commas between listed stats", () => {
    const trait = {
      desc: "Hunters gain Attack Damage.<br><row>(@MinUnits@) @AD*100@% %i:scaleAD%</row><br><row>(@MinUnits@) @H*100@% %i:scaleHealth% @AS*100@% %i:scaleAS%, and more.<br>+@Armor@ %i:scaleArmor%%i:scaleMR% +@AS*100@% %i:scaleAS% Attack Speed</row>",
      effects: [
        { minUnits: 2, variables: { AD: 0.2 } },
        { minUnits: 4, variables: { H: 0.4, AS: 0.35, Armor: 5 } },
      ],
    };
    expect(traitText(trait).steps).toEqual([
      { units: 2, text: "20% Attack Damage" },
      { units: 4, text: "40% Health, 35% Attack Speed, and more. +5 Armor and Magic Resist, +35% Attack Speed" },
    ]);
    // An icon before its number (item stat lines) or one with no word is left for the usual tidy-up.
    expect(statIconWords("%i:scaleAP% +@AP@ Ability Power")).toBe("%i:scaleAP% +@AP@ Ability Power");
    expect(statIconWords("@X@ %i:scaleUnknown%")).toBe("@X@ %i:scaleUnknown%");
  });

  it("drops a connector left hanging by icons the file lacks, and reads shouted ones as plain words", () => {
    const trait = {
      desc: "Gain Ability Power or Attack Damage.<br><row>(@MinUnits@) @G*100@%  OR</row>",
      effects: [{ minUnits: 2, variables: { G: 0.25 } }],
    };
    expect(traitText(trait).steps).toEqual([{ units: 2, text: "25%" }]);
    expect(cleanText("Gain Armor OR Magic Resist.")).toBe("Gain Armor or Magic Resist.");
  });

  it("drops live counters written as zeros and ends a line before a sub-step", () => {
    const trait = {
      desc: "<row>(@MinUnits@) Gain bonuses:<br>1 : More shield.<br>3 : @AS*100@% %i:scaleAS%<br>5 : True damage.<br><br>Takedowns: 0 / 0<br>Seeds: 0 / @Need@<br>Gold Earned: 0<br><br>Current Biome:</row>",
      effects: [{ minUnits: 3, variables: { AS: 0.15, Need: 5 } }],
    };
    expect(traitText(trait).steps).toEqual([
      { units: 3, text: "Gain bonuses: 1: More shield. 3: 15% Attack Speed. 5: True damage." },
    ]);
    // A lone line ending in a colon introduces the steps and stays.
    expect(cleanText("Champions gain:")).toBe("Champions gain:");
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

  it("writes around a counter the game fills in during play", () => {
    expect(itemText({ desc: "Gain @A@% Attack Speed.<br>Current Bonus: @TFTUnitProperty.item:X@% @TFTUnitProperty.item:Y@", effects: { A: 6 } })).toBe(
      "Gain 6% Attack Speed.",
    );
    expect(itemText({ desc: "Gain a reward.<br>(Total: @TFTUnitProperty.item:T@% AD)<br>Reward: @TFTUnitProperty.:R@", effects: {} })).toBe(
      "Gain a reward.",
    );
  });

  it("gives null for flavour alone, for a hole the game fills in, or for no text", () => {
    expect(itemText({ desc: "<tftitemrules>...why else would it be here?</tftitemrules>", effects: {} })).toBeNull();
    expect(itemText({ desc: "On cast, enter {{TFT_Keyword_Z}} for @T@ seconds.", effects: { T: 2 } })).toBeNull();
    expect(itemText({ desc: null, effects: {} })).toBeNull();
    expect(itemText(undefined)).toBeNull();
  });
});

// The real saved set: no game-text leftovers in trait or augment text.
describe("saved trait and augment text for the current set", () => {
  const details = JSON.parse(readFileSync("data/sets/18/set-details.json", "utf8")) as {
    traits: Record<string, { summary: string; steps: { units: number; text: string }[] }>;
    augments: Record<string, { text?: string }>;
  };
  const LEFTOVER = /@|%i:|\{\{|<[a-z/]|\b(?:OR|AND)\b|(?:^|\s)(?:or|and)$|:\s*0(?:\s*\/\s*\d+)?(?:\s|$)|(?:^|\s)%|(?:^|[.!?] )[A-Z][\w' ]{0,30}:$|\(\s*\)/m;

  it("has no placeholder, icon code, shouted or hanging connector, or zero counter in any trait", () => {
    const bad = Object.entries(details.traits).flatMap(([id, t]) =>
      [t.summary, ...t.steps.map((s) => s.text)].filter((text) => text && LEFTOVER.test(text)).map((text) => `${id}: ${text}`),
    );
    expect(bad).toEqual([]);
  });

  it("names the stat in trait steps the game wrote with an icon", () => {
    const step = (id: string, units: number) => details.traits[id]?.steps.find((s) => s.units === units)?.text;
    expect(step("DA_18_Hunter", 2)).toMatch(/^\d+% Attack Damage$/);
    expect(step("DA_18_Adaptor", 2)).toMatch(/^\d+%$/);
  });

  it("has no empty counter or hanging label in any augment", () => {
    const bad = Object.entries(details.augments)
      .filter(([, a]) => a.text && /(?:^|\s)%|:$|\(\s*\)|\(\w[\w ]*:\s*\)/m.test(a.text))
      .map(([id, a]) => `${id}: ${a.text}`);
    expect(bad).toEqual([]);
  });
});

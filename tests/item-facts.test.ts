import { describe, expect, it } from "vitest";
import {
  gameTermCase,
  itemCategory,
  itemEffectText,
  itemNumber,
  keywordLines,
  siteNumberFor,
  statsFromEffects,
  statsFromSite,
} from "../scripts/lib/item-facts.mjs";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, statText, type ItemView } from "@/lib/sets/catalog";

// Made-up items in the shapes CommunityDragon and MetaTFT use.
const tags = (...t: string[]) => ({ itemTags: t.map((x) => `Item.Equippable.${x}`) });

describe("itemCategory", () => {
  it("reads the kind from the site's item tags", () => {
    expect(itemCategory(tags("Item.Component"), null)).toBe("part");
    expect(itemCategory(tags("Item.Component.SpatOrPan", "Item.Component"), null)).toBe("special-part");
    expect(itemCategory(tags("Item.Emblem", "Item.Craftable"), null)).toBe("emblem");
    expect(itemCategory(tags("Item.Radiant", "Category.Attack"), null)).toBe("radiant");
    expect(itemCategory(tags("Item.Artifact"), null)).toBe("artifact");
    expect(itemCategory(tags("Item.Craftable", "Item.Tacticians"), null)).toBe("tactician");
    expect(itemCategory(tags("Item.Craftable", "Category.Attack"), null)).toBe("finished");
  });

  it("falls back to the game files without the site", () => {
    expect(itemCategory(undefined, { tags: ["component"] })).toBe("part");
    expect(itemCategory(undefined, { composition: ["A", "B"] })).toBe("finished");
    expect(itemCategory(undefined, {})).toBe("other");
  });
});

describe("stats", () => {
  it("reads the game files' stat keys in shown units", () => {
    expect(statsFromEffects({ AD: 0.35, CritChance: 35, AutoDamageReduction: 0.05 })).toEqual([
      { key: "AD", value: 35 },
      { key: "CritChance", value: 35 },
    ]);
  });

  it("reads the site's stat rows: shares, multipliers and plain numbers", () => {
    const site = {
      curveTable: {
        AttackDamage: [[1, 0.25]],
        Base_AP: [[1, 0.3]],
        AttackSpeed: [[1, 1.25]],
        ArmorMR: [[1, 25]],
        HP: [[1, 150]],
        MaxHealthDamageRatio: [[1, 0.025]],
      },
    };
    expect(statsFromSite(site)).toEqual([
      { key: "AD", value: 25 },
      { key: "AP", value: 30 },
      { key: "AS", value: 25 },
      { key: "Armor", value: 25 },
      { key: "MagicResist", value: 25 },
      { key: "Health", value: 150 },
    ]);
  });

  it("writes a stat for the card", () => {
    expect(statText({ key: "AD", value: 35 })).toBe("+35% attack damage");
    expect(statText({ key: "Health", value: 150 })).toBe("+150 health");
    expect(statText({ key: "Mystery", value: 1 })).toBeNull();
  });
});

describe("numbers for an item's text", () => {
  const site = { curveTable: { AttackSpeedPerStack: [[1, 1.08]], Health: [[1, 500]], HPPercent: [[1, 0.2]] } };

  it("scales the set item's row like the standard value, within four times it", () => {
    expect(siteNumberFor(site, "AttackSpeedPerStack", 7)).toBeCloseTo(8);
    expect(siteNumberFor(site, "Health", 200)).toBe(500);
    expect(siteNumberFor(site, "HPPercent", 0.25)).toBeCloseTo(0.2);
    expect(siteNumberFor(site, "Health", 1)).toBeNull();
    expect(siteNumberFor(site, "Missing", 5)).toBeNull();
    expect(siteNumberFor(site, "Health", undefined)).toBeNull();
  });

  it("prefers the item's own number, then the site's, then the standard item's", () => {
    expect(itemNumber("Health", { ownEffects: { Health: 300 }, siteItem: site, standardEffects: { Health: 200 } })).toEqual({ value: 300, from: "game" });
    expect(itemNumber("Health", { siteItem: site, standardEffects: { Health: 200 } })).toEqual({ value: 500, from: "site" });
    expect(itemNumber("Duration", { siteItem: site, standardEffects: { Duration: 5 } })).toEqual({ value: 5, from: "standard" });
    expect(itemNumber("Duration", {})).toBeNull();
  });
});

describe("itemEffectText", () => {
  const strings = {
    tft_keyword_burn: "<rules>Burn: Deal 1% of the target's max Health as true damage every second</rules>",
    "{0d91}": "<rules>Precision: Ability damage can critically strike.</rules>",
  };
  const values = (map: Record<string, number>) => (name: string) => map[name];

  it("fills the numbers and adds keyword lines, by key or by keyword name", () => {
    const result = itemEffectText(
      "Gain <TFTKeyword>Precision</TFTKeyword> and @Burn@% <TFTKeyword>Burn</TFTKeyword>.<br><br>{{TFT_Keyword_Precision}}<br>{{TFT_Keyword_Burn}}",
      values({ Burn: 1 }),
      strings,
    );
    expect(result.text).toBe(
      "Gain Precision and 1% Burn.\nPrecision: Ability damage can critically strike.\nBurn: Deal 1% of the target's max Health as true damage every second",
    );
    expect(result).toMatchObject({ placeholders: 1, gaps: 0, unique: false });
  });

  it("drops counters, flavour, notes and stat lines, and reads the unique note", () => {
    const result = itemEffectText(
      "%i:scaleAD% +@AD*100@% Attack Damage<br><br>Heal for @Heal*100@% of damage.<br><br><TFTTrackerLabel>Healed:</TFTTrackerLabel> <TFTHighlight>@TFTUnitProperty.item:Tracker@</TFTHighlight><br>@TFTUnitProperty.:Augment_Hook@<br><tftitemrules>\"A quiet blade...\"</tftitemrules><br><tftitemrules>[Unique - only 1 per champion]</tftitemrules>",
      values({ AD: 0.1, Heal: 0.2 }),
    );
    expect(result).toMatchObject({ text: "Heal for 20% of damage.", gaps: 0, unique: true });
  });

  it("counts a number worked out in play as missing and writes around it", () => {
    const result = itemEffectText("Attacks deal @TFTUnitProperty.item:Damage@ bonus magic damage.", values({}));
    expect(result).toMatchObject({ text: "Attacks deal bonus magic damage.", gaps: 1 });
  });

  it("writes game terms as the game does", () => {
    expect(gameTermCase("Gain 6% max health and 20 armour.")).toBe("Gain 6% max Health and 20 Armor.");
  });

  it("finds keyword definitions only when they are unambiguous", () => {
    const lines = keywordLines({ a: "<rules>Slow: Reduce Attack Speed</rules>", b: "<rules>Slow: Something else</rules>", c: strings.tft_keyword_burn });
    expect(lines.has("slow")).toBe(false);
    expect(lines.get("burn")).toBe(strings.tft_keyword_burn);
  });
});

// The real saved set: every item the site shows reads complete.
describe("saved item text for the current set", () => {
  const lookup = getSetLookup(currentSetNumber());
  const catalog = lookup ? getCatalog(lookup) : null;
  const shown: ItemView[] = catalog ? [...catalog.components, ...catalog.recipes, ...catalog.radiants, ...catalog.artifacts] : [];

  it("has items of every kind the cheat sheet shows", () => {
    expect(catalog?.components.length).toBeGreaterThanOrEqual(8);
    expect(catalog?.radiants.length).toBeGreaterThan(0);
    expect(catalog?.artifacts.length).toBeGreaterThan(0);
  });

  it("leaves no placeholder, icon code or markup in any text", () => {
    const bad = shown.filter((item) => /@|\{\{|%i:|<[a-z/]/i.test(item.description ?? ""));
    expect(bad.map((i) => i.name)).toEqual([]);
  });

  it("gives every item enough to read for its kind", () => {
    const thin = shown.filter((item) => {
      const text = item.description ?? "";
      const stats = item.statLine?.length ?? 0;
      switch (item.category) {
        case "part":
          return stats === 0;
        case "special-part":
          return !item.combinesInto?.length;
        case "emblem":
          return !item.trait || stats === 0;
        default:
          return text.length < 20 && stats === 0;
      }
    });
    expect(thin.map((i) => `${i.name} (${i.category})`)).toEqual([]);
  });

  it("names the trait of every emblem in the set, craftable or not", () => {
    const emblems = lookup?.setItems("emblem") ?? [];
    expect(emblems.length).toBeGreaterThan(0);
    expect(emblems.filter((e) => !e.trait || !lookup?.trait(e.trait)).map((e) => e.name)).toEqual([]);
    expect(shown.filter((item) => item.category === "emblem" && !item.trait).map((e) => e.name)).toEqual([]);
  });

  it("links every radiant item to the item it upgrades", () => {
    expect(catalog?.radiants.filter((r) => !r.radiantOf).map((r) => r.name)).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import {
  gameTermCase,
  itemCategory,
  itemEffectText,
  itemNumber,
  keywordLines,
  markLiterals,
  matchStandardToSite,
  nameWords,
  scaledLike,
  statsFromEffects,
  statsFromSite,
} from "../scripts/lib/item-facts.mjs";
import { currentSetNumber, getSetLookup, loadSetFile } from "@/lib/sets";
import { getCatalog, KNOWN_STAT_KEYS, statText, type ItemView } from "@/lib/sets/catalog";
import { MAX_UNIT_ITEMS, type ItemEffectsFile, type UnitItemsFile } from "@/lib/sets/lookup";
import { standardSpelling } from "../scripts/lib/borrow-item-text.mjs";
import { STAT_ICONS } from "@/components/game/ItemStats";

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
  it("splits names into meaningful words, with synonyms", () => {
    expect([...nameWords("HPPercentageToProcAt")]).toEqual(["health", "percent", "proc"]);
    expect([...nameWords("BuffDamageAmp")]).toEqual(["buff", "damageamp"]);
    expect([...nameWords("DABuff")]).toEqual(["damageamp", "buff"]);
  });

  it("scales a set row like the standard number: as is, share, percentage or multiplier, within four times", () => {
    expect(scaledLike(0.4, 60)).toBe(40);
    expect(scaledLike(1.08, 7)).toBe(8);
    expect(scaledLike(0.95, 0.05)).toBeCloseTo(0.05);
    expect(scaledLike(500, 200)).toBe(500);
    expect(scaledLike(500, 1)).toBeNull();
    expect(scaledLike(5, undefined)).toBeNull();
  });

  it("matches each standard number to the set item's row by shared words, and leaves out the unsure", () => {
    const standard = { HealthThreshold: 60, ShieldHealthPercent: 25, ShieldDuration: 5, StackingAD: 0.02, StackingSP: 2, Mystery: 9, Pick: 15 };
    const site = {
      curveTable: {
        HPThresholdToProcAt: [[1, 0.4]],
        ShieldMaxHealthRatio: [[1, 0.3]],
        Duration: [[1, 5]],
        ADAPPerStack: [[1, 0.02]],
        PickOne: [[1, 10]],
        PickTwo: [[1, 12]],
      },
    };
    const matches = matchStandardToSite(standard, site);
    expect(Object.fromEntries([...matches].map(([k, v]) => [k, v.value]))).toEqual({
      HealthThreshold: 40,
      ShieldHealthPercent: 30,
      ShieldDuration: 5,
      StackingAD: 0.02,
      StackingSP: 2,
    });
  });

  it("takes the item's own number, else the matched set row, and never the standard item's", () => {
    const siteMatches = new Map([["Health", { row: "HP", raw: 500, value: 500 }]]);
    expect(itemNumber("Health", { ownEffects: { Health: 300 }, siteMatches })).toEqual({ value: 300, from: "game" });
    expect(itemNumber("health", { siteMatches })).toEqual({ value: 500, from: "site", row: "HP", raw: 500 });
    expect(itemNumber("Duration", { siteMatches })).toBeNull();
  });

  it("turns plain digits into the standard number they are, or a missing number", () => {
    expect(markLiterals("Every 3rd attack hits 4 enemies within 1-hex if MR is 0. [Unique - only 1 per champion]", { NumTargets: 4, Damage: 30 })).toBe(
      "Every @__literal0@rd attack hits @NumTargets@ enemies within @__literal1@ hex if MR is 0. [Unique - only 1 per champion]",
    );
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

  it("gives no text when grey rules lines (flavour) are all the item says", () => {
    const flavour = "<tftitemrules>Perfect peace and calm for the holder.</tftitemrules><br><br>@TFTUnitProperty.:Hook@";
    expect(itemEffectText(flavour, values({})).text).toBeNull();
    expect(itemEffectText(`%i:scaleAD% +@AD*100@% Attack Damage<br>${flavour}`, values({ AD: 0.5 })).text).toBeNull();
    expect(itemEffectText("<tftitemrules>Tons of EVERYTHING!</tftitemrules>", values({})).text).toBeNull();
    expect(itemEffectText("Gain Armor OR Magic Resist.", values({})).text).toBe("Gain Armor or Magic Resist.");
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

  it("leaves no shouted connector in any text", () => {
    const shouted = shown.filter((item) => /\b(?:OR|AND)\b/.test(item.description ?? ""));
    expect(shouted.map((i) => i.name)).toEqual([]);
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

// Borrowed words must carry the set item's own numbers, never the standard item's.
describe("numbers in borrowed item text for the current set", () => {
  type SavedItem = { text?: string; textFrom?: string; inSet?: boolean; keywordText?: string[]; textNumbers?: { name: string; row: string; raw: number; shown: string }[] };
  const details = loadSetFile<{ items: Record<string, SavedItem> }>("set-details.json");
  const borrowed = Object.entries(details.items).filter(([, i]) => i.textFrom && i.inSet && i.text);

  it("shows only numbers matched to the set item's own rows (keyword definition lines aside)", () => {
    const stray: string[] = [];
    for (const [id, item] of borrowed) {
      const shown = new Set((item.textNumbers ?? []).map((n) => n.shown));
      const lines = (item.text ?? "").split("\n").filter((line) => !(item.keywordText ?? []).includes(line));
      for (const token of lines.join(" ").match(/\d+(?:\.\d+)?/g) ?? []) {
        if (token !== "0" && !shown.has(token)) stray.push(`${id}: ${token}`);
      }
    }
    expect(stray).toEqual([]);
  });

  it("writes each matched number as the set row's value", () => {
    const wrong: string[] = [];
    const round = (v: number) => Math.round(v * 100) / 100;
    for (const [id, item] of borrowed) {
      for (const n of item.textNumbers ?? []) {
        const forms = [n.raw, n.raw * 100, n.raw / 100, (n.raw - 1) * 100, (1 - n.raw) * 100, n.raw - 1, 1 - n.raw];
        const ok = forms.some((f) => [1, 100, 0.01].some((k) => round(f * k) === Number(n.shown)));
        if (!ok) wrong.push(`${id}.${n.name}: shows ${n.shown}, row ${n.row} is ${n.raw}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe("item stat icons", () => {
  it("has a glyph for every stat kind the saved items give", () => {
    const details = loadSetFile<{ items: Record<string, { statValues?: { key: string }[] }> }>("set-details.json");
    const kinds = new Set(Object.values(details.items).flatMap((i) => (i.statValues ?? []).map((s) => s.key)));
    const FALLBACK_TO_WORDS: string[] = [];
    expect([...kinds].filter((k) => !STAT_ICONS[k] && !FALLBACK_TO_WORDS.includes(k))).toEqual([]);
    expect(KNOWN_STAT_KEYS.filter((k) => !STAT_ICONS[k])).toEqual([]);
  });
});

// data/sets/<set>/unit-items.json, saved by `npm run fetch-meta-boards`.
describe("recommended items and best holders for the current set", () => {
  const lookup = getSetLookup(currentSetNumber())!;
  const file = loadSetFile<UnitItemsFile>("unit-items.json");
  const setUnit = (id: string) => Boolean(lookup.unit(id)?.traits.length);

  it("lists only items of the set, whole items, without repeats, at most five", () => {
    for (const [unitId, ids] of Object.entries(file.units ?? {})) {
      expect(setUnit(unitId), unitId).toBe(true);
      expect(ids.length).toBeLessThanOrEqual(MAX_UNIT_ITEMS);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) {
        const item = lookup.item(id);
        expect(item, `${unitId}: ${id}`).toBeDefined();
        expect(["finished", "emblem", "tactician", "radiant", "artifact"]).toContain(item?.category);
      }
      expect(lookup.recommendedItems(unitId)).toEqual(ids);
    }
  });

  it("lists only fieldable units of the set as holders, without repeats, at most five, and none for parts", () => {
    for (const [itemId, { units }] of Object.entries(file.itemUsers ?? {})) {
      expect(lookup.item(itemId)?.isComponent, itemId).toBe(false);
      expect(units.length).toBeLessThanOrEqual(MAX_UNIT_ITEMS);
      expect(new Set(units).size).toBe(units.length);
      expect(units.filter((u) => !setUnit(u))).toEqual([]);
      const shown = lookup.itemUsers(itemId);
      expect(shown.length).toBeLessThanOrEqual(MAX_UNIT_ITEMS);
      expect(new Set(shown).size).toBe(shown.length);
      expect(shown.filter((u) => !setUnit(u))).toEqual([]);
    }
  });

  it("gives most units a list and the card its items", () => {
    const catalog = getCatalog(lookup);
    const withList = catalog.units.filter((u) => (u.recommendedItems?.length ?? 0) > 0);
    expect(withList.length).toBeGreaterThan(catalog.units.length * 0.8);
  });
});

describe("standardSpelling", () => {
  const standards = [{ name: "Tactician's Crown" }, { name: "Tear of the Goddess" }, { name: "Twin" }, { name: "twin" }];
  it("takes the standard item's spelling of the same name", () => {
    expect(standardSpelling("Tacticians Crown", standards)).toBe("Tactician's Crown");
    expect(standardSpelling("Tear Of The Goddess", standards)).toBeNull();
    expect(standardSpelling("Tear of the Goddess", standards)).toBeNull();
    expect(standardSpelling("Twin", standards)).toBeNull();
    expect(standardSpelling("Unknown", standards)).toBeNull();
  });
});

// data/sets/<set>/item-effects.json: the pan and spatula items' effects, entered by hand.
describe("pan and spatula items for the current set", () => {
  const lookup = getSetLookup(currentSetNumber())!;
  const effects = loadSetFile<ItemEffectsFile>("item-effects.json");
  const catalog = getCatalog(lookup);
  const view = (id: string) => catalog.recipes.find((i) => i.id === id);
  const special = lookup.specialParts();

  it("records each item's recipe as the set data has it", () => {
    for (const [id, entry] of Object.entries(effects.items ?? {})) {
      expect([...(lookup.item(id)?.recipe ?? [])].sort(), id).toEqual([...(entry.recipe ?? [])].sort());
    }
  });

  it("shows every hand-entered effect with all its numbers", () => {
    for (const [id, entry] of Object.entries(effects.items ?? {})) {
      const item = view(id);
      const shown = [item?.effect, item?.description].filter(Boolean).join("\n");
      expect(shown, id).toContain((entry.effect ?? entry.text ?? "").split("\n")[0]);
      for (const n of Object.values(entry.numbers ?? {})) expect(shown, `${id} ${n.value}`).toContain(String(n.value));
    }
  });

  it("gives an extra effect only to the pan emblems and the spatula emblem the facts name", () => {
    const withEffect = catalog.recipes.filter((i) => i.category === "emblem" && i.effect).map((i) => i.id).sort();
    const listed = Object.entries(effects.items ?? {}).filter(([, e]) => e.effect).map(([id]) => id).sort();
    expect(withEffect).toEqual(listed);
    const plainSpatula = catalog.recipes.filter(
      (i) => i.category === "emblem" && i.recipe?.some((p) => p.id === special.spatula) && !effects.items?.[i.id],
    );
    expect(plainSpatula.length).toBeGreaterThan(0);
    expect(plainSpatula.filter((i) => i.effect || i.description).map((i) => i.name)).toEqual([]);
  });

  it("spells the team size items the standard way", () => {
    const names = catalog.recipes.filter((i) => i.category === "tactician").map((i) => i.name);
    expect(names.length).toBe(3);
    expect(names.every((n) => n.startsWith("Tactician's "))).toBe(true);
  });
});

describe("Best on agrees with recommended items for the current set", () => {
  const lookup = getSetLookup(currentSetNumber())!;
  const file = loadSetFile<UnitItemsFile>("unit-items.json");
  it("lists every unit that recommends an item, unless five units rank it higher or as high", () => {
    const misses: string[] = [];
    // A unit with build profiles ranks an item by its build lists (lib/sets/builds): its best rank in either, or none.
    const rankOf = (unitId: string, itemId: string) => {
      if (!lookup.unit(unitId)?.builds) return (file.units?.[unitId] ?? []).indexOf(itemId);
      const ranks = (["AD", "AP"] as const).map((k) => lookup.buildItems(unitId, k).indexOf(itemId)).filter((r) => r >= 0);
      return ranks.length > 0 ? Math.min(...ranks) : -1;
    };
    for (const unitId of Object.keys(file.units ?? {})) {
      const ids = lookup.unit(unitId)?.builds ? [...new Set([...lookup.buildItems(unitId, "AD"), ...lookup.buildItems(unitId, "AP")])] : (file.units?.[unitId] ?? []);
      ids.forEach((itemId) => {
        const rank = rankOf(unitId, itemId);
        const users = lookup.itemUsers(itemId);
        if (users.includes(unitId)) return;
        const keptRanks = users.map((u) => rankOf(u, itemId));
        if (users.length < MAX_UNIT_ITEMS || keptRanks.some((r) => r < 0 || r > rank)) misses.push(`${itemId} misses ${unitId}`);
      });
    }
    expect(misses).toEqual([]);
  });
});
